import unittest
from unittest.mock import patch, AsyncMock
from contextlib import ExitStack
import httpx
import main
from request_context_diagnostic import ContextBuffer

class RequestContextDiagnosticTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.buffer = ContextBuffer()
        self.patch = patch.object(main, "_context_diagnostic_buffer", self.buffer)
        self.patch.start()
        self.addCleanup(self.patch.stop)
        self.addCleanup(self.buffer.clear)

    async def test_real_partition_pipeline_and_no_change_to_outbound(self):
        raw = [{"role":"system","content":"SYSTEM_MARKER"},
               {"role":"user","content":"DROPPED_MARKER"},
               {"role":"assistant","content":"OLD_ASSISTANT"},
               {"role":"assistant","content":"WORLDBOOK_MARKER"},
               {"role":"user","content":[{"type":"text","text":"CURRENT_MARKER"},
                 {"type":"image_url","image_url":{"url":"data:image/png;base64,TEST"}}]}]
        original = __import__("copy").deepcopy(raw)
        state = {"summary_parts":[], "a_start_round":0}
        upstream = []
        class FakeClient:
            async def __aenter__(self): return self
            async def __aexit__(self,*a): pass
            async def post(self,url,headers,json):
                upstream.append(__import__("copy").deepcopy(json["messages"]))
                return httpx.Response(200,json={"choices":[{"message":{"content":"OK"}}]})
        with ExitStack() as stack:
            for name, value in {
                "API_KEY":"synthetic", "GATEWAY_SECRET":"synthetic",
                "CLIENT_SYSTEM_CAPTURE":True, "CLIENT_SYSTEM_PASSTHROUGH":True,
                "CACHE_PARTITION_ENABLED":True,"CACHE_PARTITION_X":8,
                "MEMORY_ENABLED":False,"EXPERIENCE_RECALL_ENABLED":False,
                "FORCE_STREAM":False,"REASONING_EFFORT":"",
                "get_system_prompt":AsyncMock(return_value="GATEWAY_PROMPT"),
                "get_session_cache_state":AsyncMock(return_value=state),
                "get_conversation_messages":AsyncMock(return_value=[
                    {"role":"user","content":"DROPPED_MARKER","metadata":None,"created_at":None},
                    {"role":"assistant","content":"OLD_ASSISTANT","metadata":None,"created_at":None},
                ]),
                "get_recent_conversation_messages":AsyncMock(return_value=[
                    {"role":"user","content":"DROPPED_MARKER","metadata":None,"created_at":None},
                    {"role":"assistant","content":"OLD_ASSISTANT","metadata":None,"created_at":None},
                ]),
                "build_time_injection":lambda:"TIME",
                "_httpx_client_for_url":lambda *a:FakeClient(),
                "_record_operational_success_safe":AsyncMock(),
            }.items(): stack.enter_context(patch.object(main,name,value))
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url="http://test") as client:
                response = await client.post("/v1/chat/completions",headers={"X-Gateway-Key":"synthetic"},
                    json={"messages":raw,"model":"openai/test","stream":False})
                self.assertEqual(response.status_code,200)
                with patch.object(main,"CLIENT_SYSTEM_CAPTURE",False):
                    second = await client.post("/v1/chat/completions",headers={"X-Gateway-Key":"synthetic"},
                        json={"messages":raw,"model":"openai/test","stream":False})
                self.assertEqual(second.status_code,200)
        self.assertEqual(len(self.buffer.list()),1)
        snap = self.buffer.get(self.buffer.list()[0]["id"])
        import json
        self.assertEqual(json.loads(snap.parts["raw"]),original)
        decisions=json.loads(snap.parts["filter"])["decisions"]
        self.assertEqual([d["retained"] for d in decisions],[True,False,False,True,True])
        self.assertEqual(json.loads(snap.parts["final"]),upstream[0])
        self.assertEqual(upstream[0],upstream[1])
        self.assertIn("SYSTEM_MARKER",str(upstream[0]))
        self.assertEqual(str(upstream[0]).count("DROPPED_MARKER"),1)
        self.assertEqual(str(upstream[0]).count("OLD_ASSISTANT"),1)
        self.assertIn("WORLDBOOK_MARKER",str(upstream[0]))
        self.assertIn("data:image/png;base64,TEST",str(upstream[0]))
        constructed = json.loads(snap.parts["constructed"])
        self.assertIn("cache_control",str(constructed))
        worldbook_index = next(i for i,m in enumerate(constructed) if "WORLDBOOK_MARKER" in str(m))
        current_index = next(i for i,m in enumerate(constructed) if "CURRENT_MARKER" in str(m))
        breakpoint_indices = [i for i,m in enumerate(constructed) if "cache_control" in str(m)]
        self.assertTrue(breakpoint_indices)
        self.assertLess(max(breakpoint_indices), worldbook_index)
        self.assertLess(worldbook_index, current_index)
        self.assertNotIn("cache_control",str(upstream[0]))

    async def test_client_history_dedup_preserves_assistant_and_user_injections(self):
        db = [
            {"role":"user","content":"old user"},
            {"role":"assistant","content":"old assistant"},
        ]
        current = {"role":"user","content":"current"}
        raw = [
            {"role":"user","content":"old user"},
            {"role":"assistant","content":"old assistant"},
            {"role":"assistant","content":"assistant worldbook"},
            {"role":"user","content":"user worldbook"},
            current,
        ]
        retained, matched = main._dedupe_client_history_messages(raw, db, (current,))
        self.assertEqual(matched, {0, 1})
        self.assertEqual(
            [(m["role"], m["content"]) for m in retained],
            [
                ("assistant","assistant worldbook"),
                ("user","user worldbook"),
                ("user","current"),
            ],
        )

    async def test_repeated_current_user_is_never_deduped(self):
        current = {"role":"user","content":"same text"}
        raw = [
            {"role":"user","content":"same text"},
            {"role":"assistant","content":"old answer"},
            current,
        ]
        db = [
            {"role":"user","content":"same text"},
            {"role":"assistant","content":"old answer"},
            {"role":"user","content":"same text"},
        ]
        retained, matched = main._dedupe_client_history_messages(raw, db, (current,))
        self.assertIn(current, retained)
        self.assertIn(0, matched)
        self.assertIn(1, matched)

    async def test_client_context_splice_keeps_worldbook_outside_cached_history(self):
        cached = [
            {"role":"system","content":[{"type":"text","text":"SYSTEM","cache_control":{"type":"ephemeral"}}]},
            {"role":"user","content":"old user"},
            {"role":"assistant","content":[{"type":"text","text":"old assistant","cache_control":{"type":"ephemeral"}}]},
            {"role":"user","content":"current + dynamic memory"},
        ]
        current = {"role":"user","content":"current"}
        context = [
            {"role":"assistant","content":"constant worldbook"},
            {"role":"user","content":"keyword worldbook"},
        ]
        result = main._insert_client_context_before_live_tail(
            cached, context, current_client_user=current
        )
        self.assertEqual(
            [(m["role"], str(m["content"])) for m in result[-3:]],
            [
                ("assistant","constant worldbook"),
                ("user","keyword worldbook"),
                ("user","current + dynamic memory"),
            ],
        )
        breakpoint_indices = [i for i,m in enumerate(result) if "cache_control" in str(m)]
        worldbook_index = next(i for i,m in enumerate(result) if "constant worldbook" in str(m))
        self.assertLess(max(breakpoint_indices), worldbook_index)

    async def test_client_context_splice_precedes_active_tool_tail(self):
        cached = [
            {"role":"system","content":"SYSTEM"},
            {"role":"user","content":"question"},
            {"role":"assistant","content":"older answer"},
            {"role":"assistant","content":None,"tool_calls":[{"id":"call_live","type":"function","function":{"name":"x","arguments":"{}"}}]},
            {"role":"tool","tool_call_id":"call_live","content":"result"},
        ]
        trailing_assistant = {
            "role":"assistant","content":None,
            "tool_calls":[{"id":"call_live","type":"function","function":{"name":"x","arguments":"{}"}}],
        }
        trailing_tools = [{"role":"tool","tool_call_id":"call_live","content":"result"}]
        result = main._insert_client_context_before_live_tail(
            cached,
            [{"role":"assistant","content":"tool worldbook"}],
            trailing_client_assistant=trailing_assistant,
            trailing_client_tools=trailing_tools,
        )
        wb_index = next(i for i,m in enumerate(result) if "tool worldbook" in str(m))
        tool_ast_index = next(i for i,m in enumerate(result) if "call_live" in str(m))
        self.assertLess(wb_index, tool_ast_index)

    async def test_dashboard_auth_and_no_store(self):
        snap=self.buffer.begin([{"role":"user","content":"PRIVATE_TEST"}])
        self.buffer.publish(snap,"test","basic",[])
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url="http://test") as c:
            path="/api/client-request-diagnostics"
            detail=path+"/"+snap.id+"/raw"
            with patch.object(main,"GATEWAY_SECRET","synthetic"):
                for headers in ({},{"X-Gateway-Key":"synthetic"},{"Authorization":"Bearer synthetic"}):
                    for url in (path,detail):
                        self.assertEqual((await c.get(url,headers=headers)).status_code,401)
                    self.assertEqual((await c.delete(path,headers=headers)).status_code,401)
            with patch.object(main,"_authenticate_dashboard_access",new=AsyncMock(return_value={"ok":True})):
                listing=await c.get(path)
                self.assertNotIn("PRIVATE_TEST",listing.text)
                response=await c.get(detail)
                self.assertEqual(response.status_code,200)
                self.assertIn("no-store",response.headers["cache-control"])
                self.assertEqual(response.json()["value"][0]["content"],"PRIVATE_TEST")
                self.assertEqual((await c.delete(path)).status_code,200)
                self.assertEqual((await c.get(detail)).status_code,404)

    async def test_immutable_bounded_and_clear(self):
        msg=[{"role":"user","content":"before"}]
        snap=self.buffer.begin(msg)
        msg[0]["content"]="after"
        self.buffer.publish(snap,"test","basic",msg)
        self.assertIn(b"before",snap.parts["raw"])
        with patch("request_context_diagnostic.MAX_RECORDS",2):
            for i in range(3):
                self.buffer.publish(self.buffer.begin(msg),"test","basic",msg)
            self.assertEqual(len(self.buffer.list()),2)
        unfinished=self.buffer.begin(msg)
        self.buffer.clear()
        self.buffer.publish(unfinished,"test","basic",msg)
        self.assertEqual(self.buffer.list(),[])
        with patch("request_context_diagnostic.MAX_STAGE_BYTES",5):
            large=self.buffer.begin(msg)
            self.assertNotIn("raw",large.parts)
            self.assertIn("raw",large.omitted)

    async def test_partition_stream_with_summary_and_skipped_auxiliary(self):
        state={"summary_parts":["SUMMARY_MARKER"],"a_start_round":12,
               "summary_checkpoint_user_id":10}
        raw=[{"role":"system","content":"SYSTEM_STREAM_MARKER"},
             {"role":"user","content":"DB_USER"},
             {"role":"assistant","content":"DB_ASSISTANT"},
             {"role":"assistant","content":"STREAM_WORLDBOOK_MARKER"},
             {"role":"user","content":"CURRENT_STREAM_MARKER"}]
        rows=[{"id":11,"role":"user","content":"DB_USER","created_at":None},
              {"id":12,"role":"assistant","content":"DB_ASSISTANT","created_at":None}]
        sent=[]
        async def fake_stream(headers,body,*args,**kwargs):
            sent.append(__import__("copy").deepcopy(body["messages"]))
            yield "data: [DONE]\n\n"
        with ExitStack() as stack:
            for name,value in {
                "API_KEY":"synthetic","GATEWAY_SECRET":"synthetic",
                "CLIENT_SYSTEM_CAPTURE":True,"CLIENT_SYSTEM_PASSTHROUGH":True,
                "CACHE_PARTITION_ENABLED":True,"CACHE_PARTITION_X":8,
                "CACHE_PARTITION_TRIGGER":"rounds",
                "MEMORY_ENABLED":False,"EXPERIENCE_RECALL_ENABLED":False,
                "FORCE_STREAM":False,"REASONING_EFFORT":"",
                "get_system_prompt":AsyncMock(return_value="GATEWAY_PROMPT"),
                "get_session_cache_state":AsyncMock(return_value=state),
                "get_partition_conversation_messages":AsyncMock(return_value=rows),
                "get_recent_conversation_messages":AsyncMock(return_value=rows),
                "build_time_injection":lambda:"TIME",
                "stream_and_capture":fake_stream,
            }.items(): stack.enter_context(patch.object(main,name,value))
            async with httpx.AsyncClient(transport=httpx.ASGITransport(app=main.app),base_url="http://test") as client:
                response=await client.post("/v1/chat/completions",headers={"X-Gateway-Key":"synthetic"},
                    json={"messages":raw,"model":"openai/test","stream":True})
                self.assertEqual(response.status_code,200)
                self.assertIn("[DONE]",response.text)
                auxiliary=await client.post("/v1/chat/completions",
                    headers={"X-Gateway-Key":"synthetic","X-Skip-Conversation-Log":"true"},
                    json={"messages":raw,"model":"openai/test","stream":True})
                self.assertEqual(auxiliary.status_code,200)
        self.assertEqual(len(self.buffer.list()),1)
        snap=self.buffer.get(self.buffer.list()[0]["id"])
        import json
        self.assertEqual(snap.mode,"partitioned")
        self.assertEqual(json.loads(snap.parts["final"]),sent[0])
        self.assertEqual(sent[0],sent[1])
        self.assertIn("SUMMARY_MARKER",str(sent[0]))
        self.assertIn("DB_USER",str(sent[0]))
        self.assertEqual(str(sent[0]).count("DB_USER"),1)
        self.assertEqual(str(sent[0]).count("DB_ASSISTANT"),1)
        self.assertIn("STREAM_WORLDBOOK_MARKER",str(sent[0]))
        constructed = json.loads(snap.parts["constructed"])
        wb_index = next(i for i,m in enumerate(constructed) if "STREAM_WORLDBOOK_MARKER" in str(m))
        current_index = next(i for i,m in enumerate(constructed) if "CURRENT_STREAM_MARKER" in str(m))
        breakpoint_indices = [i for i,m in enumerate(constructed) if "cache_control" in str(m)]
        self.assertTrue(breakpoint_indices)
        self.assertLess(max(breakpoint_indices), wb_index)
        self.assertLess(wb_index, current_index)
        self.assertEqual(state["summary_parts"],["SUMMARY_MARKER"])
        self.assertEqual(state["summary_checkpoint_user_id"],10)
