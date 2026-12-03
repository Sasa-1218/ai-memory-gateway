import unittest
from unittest.mock import AsyncMock
from mcp_readonly import dispatch

EXPECTED={"search_memories","memory_lineage","search_original_messages","read_diary",
          "list_topic_cards","read_topic_card","read_experience","read_summary_source","read_document"}

class ReadOnlyMCPTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.search=AsyncMock(return_value=[{"id":1,"content":"你好","importance":7}])
        self.lineage=AsyncMock(return_value={"exists":True,"source_memory_ids":[2]})
        self.original=AsyncMock(return_value=[{"id":10,"role":"user","content":"原话"}])
        self.diary=AsyncMock(return_value=[{"id":1,"content":"日记"}])
        self.topics=AsyncMock(return_value=[{"topic_id":"t1","title":"主题"}])
        self.topic=AsyncMock(return_value={"topic_id":"t1","title":"主题"})
        self.experience=AsyncMock(return_value={"exists":True,"card":{"id":2}})
        self.summary=AsyncMock(return_value={"summary_parts":["摘要"]})
        self.document=AsyncMock(return_value={"doc_id":"d1","title":"资料"})

    async def send(self,method,params=None):
        return await dispatch({"jsonrpc":"2.0","id":1,"method":method,"params":params},
          search=self.search,lineage=self.lineage,original_search=self.original,diary=self.diary,
          topics=self.topics,topic=self.topic,experience=self.experience,summary=self.summary,document=self.document)

    async def test_initialize(self):
        r=await self.send("initialize");self.assertIn("tools",r["result"]["capabilities"])

    async def test_list_tools_read_only(self):
        r=await self.send("tools/list");self.assertEqual({t["name"] for t in r["result"]["tools"]},EXPECTED)

    async def test_search_does_not_touch_usage(self):
        r=await self.send("tools/call",{"name":"search_memories","arguments":{"query":"问候"}})
        self.assertIn("你好",r["result"]["content"][0]["text"]);self.assertFalse(self.search.await_args.kwargs["touch_accessed"])

    async def test_lineage(self):
        r=await self.send("tools/call",{"name":"memory_lineage","arguments":{"memory_id":3}})
        self.assertIn("source_memory_ids",r["result"]["content"][0]["text"])

    async def test_extended_read_tools(self):
        calls=[
          ("search_original_messages",{"query":"原话"},"原话"),
          ("read_diary",{},"日记"),
          ("list_topic_cards",{},"主题"),
          ("read_topic_card",{"topic_id":"t1"},"主题"),
          ("read_experience",{"card_id":2},"card"),
          ("read_summary_source",{},"摘要"),
          ("read_document",{"doc_id":"d1"},"资料"),
        ]
        for name,args,needle in calls:
            r=await self.send("tools/call",{"name":name,"arguments":args})
            self.assertIn(needle,r["result"]["content"][0]["text"])

    async def test_invalid_tools_do_not_search(self):
        r=await self.send("tools/call",{"name":"forget_all","arguments":{}})
        self.assertEqual(r["error"]["code"],-32602);self.search.assert_not_awaited()

    async def test_invalid_query_bounded(self):
        r=await self.send("tools/call",{"name":"search_memories","arguments":{"query":"a"*501}})
        self.assertEqual(r["error"]["code"],-32602)

    async def test_notification(self):
        r=await dispatch({"jsonrpc":"2.0","method":"notifications/initialized"},search=self.search,lineage=self.lineage)
        self.assertIsNone(r)

if __name__=="__main__":unittest.main()
