"""Stateless read-only MCP dispatcher for Rora Gateway."""
import json

TOOLS=[
 {"name":"search_memories","description":"Search active semantic memories without touching last_accessed.","inputSchema":{"type":"object","properties":{"query":{"type":"string","minLength":1,"maxLength":500},"limit":{"type":"integer","minimum":1,"maximum":5}},"required":["query"],"additionalProperties":False}},
 {"name":"memory_lineage","description":"Read merge/source lineage for one memory.","inputSchema":{"type":"object","properties":{"memory_id":{"type":"integer","minimum":1}},"required":["memory_id"],"additionalProperties":False}},
 {"name":"search_original_messages","description":"Search original conversation messages. Returns a small exact source range.","inputSchema":{"type":"object","properties":{"query":{"type":"string","minLength":1,"maxLength":500},"session_id":{"type":"string","maxLength":200},"limit":{"type":"integer","minimum":1,"maximum":20}},"required":["query"],"additionalProperties":False}},
 {"name":"read_diary","description":"Read calendar diary entries by date range.","inputSchema":{"type":"object","properties":{"start":{"type":"string","maxLength":10},"end":{"type":"string","maxLength":10},"limit":{"type":"integer","minimum":1,"maximum":50}},"additionalProperties":False}},
 {"name":"list_topic_cards","description":"List current topic cards, usually active ones.","inputSchema":{"type":"object","properties":{"status":{"type":"string","enum":["active","sleeping","completed","archived"]},"limit":{"type":"integer","minimum":1,"maximum":50}},"additionalProperties":False}},
 {"name":"read_topic_card","description":"Read one topic card by stable topic_id.","inputSchema":{"type":"object","properties":{"topic_id":{"type":"string","minLength":1,"maxLength":200}},"required":["topic_id"],"additionalProperties":False}},
 {"name":"read_experience","description":"Read one approved/reviewed experience card and its verified source messages when available.","inputSchema":{"type":"object","properties":{"card_id":{"type":"integer","minimum":1}},"required":["card_id"],"additionalProperties":False}},
 {"name":"read_summary_source","description":"Read current summary parts and its verified checkpoint metadata.","inputSchema":{"type":"object","properties":{},"additionalProperties":False}},
 {"name":"read_document","description":"Read one long-term document, letter, setting or archived text by doc_id.","inputSchema":{"type":"object","properties":{"doc_id":{"type":"string","minLength":1,"maxLength":200}},"required":["doc_id"],"additionalProperties":False}},
]

def make_reply(request_id,*,result=None,error=None):
    r={"jsonrpc":"2.0","id":request_id};r["error" if error is not None else "result"]=error if error is not None else result;return r
def err(code,message):return {"code":code,"message":message}
def _tool_result(payload):
    return {"content":[{"type":"text","text":json.dumps(payload,ensure_ascii=False,default=str)}],"isError":False}

async def dispatch(request,*,search,lineage,original_search=None,diary=None,topics=None,topic=None,experience=None,summary=None,document=None):
    if not isinstance(request,dict) or request.get("jsonrpc")!="2.0":return make_reply(None,error=err(-32600,"Invalid Request"))
    rid=request.get("id");method=request.get("method")
    if method=="notifications/initialized" and rid is None:return None
    if rid is None or type(rid) not in (int,str):return make_reply(None,error=err(-32600,"Invalid Request"))
    if method=="initialize":return make_reply(rid,result={"protocolVersion":"2025-06-18","capabilities":{"tools":{"listChanged":False}},"serverInfo":{"name":"rora-gateway-readonly","version":"2.0"}})
    if method=="ping":return make_reply(rid,result={})
    if method=="tools/list":return make_reply(rid,result={"tools":TOOLS})
    if method!="tools/call":return make_reply(rid,error=err(-32601,"Method not found"))
    p=request.get("params")
    if not isinstance(p,dict):return make_reply(rid,error=err(-32602,"Invalid params"))
    name,args=p.get("name"),p.get("arguments",{})
    if not isinstance(args,dict):return make_reply(rid,error=err(-32602,"Invalid arguments"))

    if name=="search_memories":
        q=args.get("query");limit=args.get("limit",3)
        if not isinstance(q,str) or not 1<=len(q.strip())<=500 or type(limit) is not int or not 1<=limit<=5:return make_reply(rid,error=err(-32602,"Invalid search arguments"))
        rows=await search(q.strip(),limit=limit,touch_accessed=False,log_diagnostics=False)
        payload={"memories":[{"id":x["id"],"content":str(x["content"] or "")[:900],"importance":x["importance"]} for x in list(rows or [])[:limit]]}
    elif name=="memory_lineage":
        mid=args.get("memory_id")
        if type(mid) is not int or mid<=0:return make_reply(rid,error=err(-32602,"Invalid memory ID"))
        payload=await lineage(mid)
    elif name=="search_original_messages":
        if original_search is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        q=args.get("query");limit=args.get("limit",10);sid=args.get("session_id","")
        if not isinstance(q,str) or not 1<=len(q.strip())<=500 or type(limit) is not int or not 1<=limit<=20:return make_reply(rid,error=err(-32602,"Invalid search arguments"))
        payload={"messages":await original_search(q.strip(),str(sid or ""),limit)}
    elif name=="read_diary":
        if diary is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        limit=args.get("limit",20)
        if type(limit) is not int or not 1<=limit<=50:return make_reply(rid,error=err(-32602,"Invalid limit"))
        payload={"entries":await diary(args.get("start") or None,args.get("end") or None,limit)}
    elif name=="list_topic_cards":
        if topics is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        limit=args.get("limit",20);status=args.get("status","active")
        if type(limit) is not int or not 1<=limit<=50:return make_reply(rid,error=err(-32602,"Invalid limit"))
        payload={"topics":await topics(status,limit)}
    elif name=="read_topic_card":
        if topic is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        tid=args.get("topic_id")
        if not isinstance(tid,str) or not 1<=len(tid)<=200:return make_reply(rid,error=err(-32602,"Invalid topic ID"))
        payload=await topic(tid)
    elif name=="read_experience":
        if experience is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        cid=args.get("card_id")
        if type(cid) is not int or cid<=0:return make_reply(rid,error=err(-32602,"Invalid card ID"))
        payload=await experience(cid)
    elif name=="read_summary_source":
        if summary is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        payload=await summary()
    elif name=="read_document":
        if document is None:return make_reply(rid,error=err(-32601,"Tool unavailable"))
        did=args.get("doc_id")
        if not isinstance(did,str) or not 1<=len(did)<=200:return make_reply(rid,error=err(-32602,"Invalid document ID"))
        payload=await document(did)
    else:return make_reply(rid,error=err(-32602,"Unknown tool"))
    return make_reply(rid,result=_tool_result(payload))
