"""Summary date indexes, shared topic cards and unified todos.

Independent from semantic memories/experience cards. No automatic old-summary
rewrite and no guessed source message ids.
"""
from __future__ import annotations
import hashlib, json, re, uuid
from datetime import date, datetime, timedelta, timezone
from typing import Any
import database as db

DATE_HEADING_RE = re.compile(
    r"(?m)^(?:#{1,6}\s*|【\s*)(?P<start>20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}日?)"
    r"(?:\s*(?:至|到|[-~～—])\s*(?P<end>(?:20\d{2}[-/.年])?\d{1,2}[-/.月]\d{1,2}日?))?"
    r"\s*(?:】)?\s*(?P<title>[^\n]*)$"
)

def _json(v, fallback):
    if isinstance(v, type(fallback)): return v
    try: p=json.loads(v) if v not in (None,"") else fallback
    except (TypeError,ValueError): return fallback
    return p if isinstance(p,type(fallback)) else fallback

def _ids(v):
    if not isinstance(v,(list,tuple)): return []
    return list(dict.fromkeys(int(x) for x in v if isinstance(x,int) and not isinstance(x,bool) and x>0))

def _strings(v, limit=100):
    out=[]
    for x in v if isinstance(v,list) else []:
        t=str(x or "").strip()
        if t and t not in out: out.append(t[:500])
        if len(out)>=limit: break
    return out

def _date(v, year=None):
    if isinstance(v,date) and not isinstance(v,datetime): return v
    if not v: return None
    t=str(v).strip().replace("年","-").replace("月","-").replace("日","").replace("/", "-").replace(".", "-")
    p=[x for x in t.split("-") if x]
    if len(p)==2 and year: p.insert(0,str(year))
    try: return date(*map(int,p)) if len(p)==3 else None
    except ValueError: return None

def _timestamp(v):
    if isinstance(v,datetime): return v
    if not v: return None
    try:return datetime.fromisoformat(str(v).replace("Z","+00:00"))
    except ValueError:return None

def _earliest(*values):
    items=[_timestamp(value) for value in values if _timestamp(value) is not None]
    return min(items) if items else None

def _latest(*values):
    items=[_timestamp(value) for value in values if _timestamp(value) is not None]
    return max(items) if items else None

def parse_explicit_dated_summary_sections(parts):
    out=[]
    for part_i, raw in enumerate(parts or []):
        if not isinstance(raw,str): continue
        ms=list(DATE_HEADING_RE.finditer(raw))
        for i,m in enumerate(ms):
            start=_date(m.group("start"))
            if not start: continue
            end=_date(m.group("end"),start.year) if m.group("end") else start
            end=end or start
            body=raw[m.end():(ms[i+1].start() if i+1<len(ms) else len(raw))].strip()
            if not body: continue
            heading=m.group(0).strip()
            title=str(m.groupdict().get("title") or "").strip().lstrip("｜|·・:：-— ")
            if not title:
                title=("当日摘要" if start==end else "跨日摘要")
            out.append({"part_index":part_i,"heading":heading,"date_start":start.isoformat(),
                        "date_end":end.isoformat(),"title":title[:160],
                        "content":body,"source_message_ids":[]})
    return out

def diary_source_hash(session_id,item):
    raw="\n".join(str(x or "") for x in (session_id,item.get("date_start"),item.get("date_end"),
                                           item.get("heading") or item.get("title"),item.get("content")))
    return hashlib.sha256(raw.encode()).hexdigest()

async def init_continuity_tables():
    pool=await db.get_pool()
    async with pool.acquire() as c:
        await c.execute("""CREATE TABLE IF NOT EXISTS diary_entries(
          id BIGSERIAL PRIMARY KEY, stable_id TEXT NOT NULL UNIQUE,
          source_session_id TEXT NOT NULL DEFAULT '', date_start DATE NOT NULL, date_end DATE NOT NULL,
          title TEXT NOT NULL DEFAULT '', content TEXT NOT NULL, source_message_ids BIGINT[] NOT NULL DEFAULT '{}',
          source_kind TEXT NOT NULL DEFAULT 'manual', source_hash TEXT UNIQUE, generator_model TEXT NOT NULL DEFAULT '',
          tags JSONB NOT NULL DEFAULT '[]'::jsonb, version INTEGER NOT NULL DEFAULT 1,
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','archived','deleted')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await c.execute("""CREATE INDEX IF NOT EXISTS idx_diary_dates ON diary_entries(date_start DESC,date_end DESC) WHERE status='active'""")
        await c.execute("""CREATE TABLE IF NOT EXISTS diary_entry_versions(
          id BIGSERIAL PRIMARY KEY, diary_entry_id BIGINT NOT NULL REFERENCES diary_entries(id) ON DELETE CASCADE,
          version INTEGER NOT NULL, snapshot JSONB NOT NULL, reason TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(diary_entry_id,version))""")
        await c.execute("""CREATE TABLE IF NOT EXISTS topic_cards(
          id BIGSERIAL PRIMARY KEY, topic_id TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
          background TEXT NOT NULL DEFAULT '', current_state TEXT NOT NULL DEFAULT '',
          key_progress JSONB NOT NULL DEFAULT '[]'::jsonb, pending_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
          next_steps JSONB NOT NULL DEFAULT '[]'::jsonb, source_message_ids BIGINT[] NOT NULL DEFAULT '{}',
          diary_entry_ids BIGINT[] NOT NULL DEFAULT '{}',
          status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','sleeping','completed','archived')),
          version INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await c.execute("""CREATE INDEX IF NOT EXISTS idx_topic_status ON topic_cards(status,updated_at DESC)""")
        await c.execute("""CREATE TABLE IF NOT EXISTS topic_card_versions(
          id BIGSERIAL PRIMARY KEY, topic_card_id BIGINT NOT NULL REFERENCES topic_cards(id) ON DELETE CASCADE,
          version INTEGER NOT NULL, snapshot JSONB NOT NULL, reason TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(topic_card_id,version))""")
        await c.execute("""CREATE TABLE IF NOT EXISTS todo_items(
          id BIGSERIAL PRIMARY KEY, stable_id TEXT NOT NULL UNIQUE, topic_id TEXT, title TEXT NOT NULL,
          details TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending'
          CHECK(status IN('pending','completed','cancelled','changed','needs_confirmation')),
          due_at TIMESTAMPTZ, source_message_ids BIGINT[] NOT NULL DEFAULT '{}',
          diary_entry_ids BIGINT[] NOT NULL DEFAULT '{}', version INTEGER NOT NULL DEFAULT 1,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")
        await c.execute("""CREATE INDEX IF NOT EXISTS idx_todo_status ON todo_items(status,updated_at DESC)""")
        await c.execute("""CREATE TABLE IF NOT EXISTS todo_item_versions(
          id BIGSERIAL PRIMARY KEY, todo_item_id BIGINT NOT NULL REFERENCES todo_items(id) ON DELETE CASCADE,
          version INTEGER NOT NULL, snapshot JSONB NOT NULL, reason TEXT NOT NULL DEFAULT '',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(todo_item_id,version))""")
        await c.execute("""CREATE TABLE IF NOT EXISTS continuity_jobs(
          job_key TEXT PRIMARY KEY, checkpoint TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'idle',
          last_error TEXT NOT NULL DEFAULT '', updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())""")

def _times(item):
    for k in ("created_at","updated_at","due_at","generated_at","deleted_at",
              "source_start_at","source_end_at"):
        if item.get(k): item[k]=item[k].isoformat()
    return item

def _diary(row):
    x=dict(row)
    for k in ("date_start","date_end"):
        x[k]=x[k].isoformat() if x.get(k) else None
    x["tags"]=_json(x.get("tags"),[])
    return _times(x)

async def list_diary_entries(start=None,end=None,limit=200,status="active"):
    pool=await db.get_pool(); limit=max(1,min(int(limit),1000))
    clauses=["status=$1"]; params=[status]
    if start:
        params.append(_date(start)); clauses.append("date_end >= $"+str(len(params)))
    if end:
        params.append(_date(end)); clauses.append("date_start <= $"+str(len(params)))
    params.append(limit); ph="$"+str(len(params))
    sql="SELECT * FROM diary_entries WHERE "+" AND ".join(clauses)+" ORDER BY date_start DESC,id DESC LIMIT "+ph
    async with pool.acquire() as c: return [_diary(r) for r in await c.fetch(sql,*params)]

async def create_diary_entry(data):
    start=_date(data.get("date_start")); end=_date(data.get("date_end")) or start
    content=str(data.get("content") or "").strip()
    if not start or not content: raise ValueError("date_start_and_content_required")
    if end<start: raise ValueError("date_range_invalid")
    source_ids=_ids(data.get("source_message_ids")); session_id=str(data.get("source_session_id") or "")
    messages=[]
    if source_ids:
        from rora_product import verified_messages
        messages=await verified_messages(session_id,source_ids)
    source_status="verified" if messages else str(data.get("source_status") or "source_unknown")
    pool=await db.get_pool()
    async with pool.acquire() as c:
        r=await c.fetchrow("""INSERT INTO diary_entries(stable_id,source_session_id,date_start,date_end,title,content,
          source_message_ids,source_kind,source_hash,generator_model,tags,source_start_at,source_end_at,
          creation_source,generated_at,include_in_memory,source_status)
          VALUES($1,$2,$3,$4,$5,$6,$7::bigint[],$8,$9,$10,$11::jsonb,$12,$13,$14,
          CASE WHEN $14 LIKE 'ai_%' THEN NOW() ELSE NULL END,$15,$16) RETURNING *""",
          str(data.get("stable_id") or uuid.uuid4()),session_id,start,end,
          str(data.get("title") or "")[:160],content,source_ids,
          str(data.get("source_kind") or "manual")[:40],data.get("source_hash"),
          str(data.get("generator_model") or "")[:160],json.dumps(_strings(data.get("tags")),ensure_ascii=False),
          _timestamp(messages[0]["created_at"]) if messages else _timestamp(data.get("source_start_at")),
          _timestamp(messages[-1]["created_at"]) if messages else _timestamp(data.get("source_end_at")),
          str(data.get("creation_source") or data.get("source_kind") or "manual")[:40],
          bool(data.get("include_in_memory",True)),source_status)
        return _diary(r)

async def import_explicit_summary_sections(session_id,parts,generator_model=""):
    sections=parse_explicit_dated_summary_sections(parts); inserted=skipped=0
    pool=await db.get_pool()
    async with pool.acquire() as c:
      async with c.transaction():
        for item in sections:
          h=diary_source_hash(session_id,item)
          res=await c.execute("""INSERT INTO diary_entries(stable_id,source_session_id,date_start,date_end,title,content,
            source_message_ids,source_kind,source_hash,generator_model,tags)
            VALUES($1,$2,$3,$4,$5,$6,'{}'::bigint[],'summary_import',$7,$8,'[]'::jsonb)
            ON CONFLICT(source_hash) DO NOTHING""",str(uuid.uuid4()),session_id,_date(item["date_start"]),
            _date(item["date_end"]),item["title"],item["content"],h,generator_model)
          n=int(res.split()[-1]) if res else 0
          inserted+=n; skipped+=0 if n else 1
    return {"sections":len(sections),"inserted":inserted,"skipped":skipped}

async def _snapshot(c,table,row_id,versions,fk,reason):
    r=await c.fetchrow("SELECT * FROM "+table+" WHERE id=$1 FOR UPDATE",row_id)
    if not r: return None
    snap=dict(r)
    for k,v in list(snap.items()):
        if isinstance(v,(datetime,date)): snap[k]=v.isoformat()
    await c.execute("INSERT INTO "+versions+"("+fk+",version,snapshot,reason) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT DO NOTHING",
                    row_id,int(snap.get("version") or 1),json.dumps(snap,ensure_ascii=False,default=str),reason[:300])
    return dict(r)

async def update_diary_entry(entry_id,data,reason="manual_edit"):
    pool=await db.get_pool()
    async with pool.acquire() as c:
      async with c.transaction():
        old=await _snapshot(c,"diary_entries",entry_id,"diary_entry_versions","diary_entry_id",reason)
        if not old:return None
        start=_date(data.get("date_start")) or old["date_start"]; end=_date(data.get("date_end")) or old["date_end"]
        if end<start: raise ValueError("date_range_invalid")
        r=await c.fetchrow("""UPDATE diary_entries SET date_start=$2,date_end=$3,title=$4,content=$5,
          tags=$6::jsonb,status=$7,include_in_memory=$8,
          deleted_at=CASE WHEN $7='deleted' THEN COALESCE(deleted_at,NOW()) ELSE NULL END,
          version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",
          entry_id,start,end,str(data.get("title",old["title"]))[:160],str(data.get("content",old["content"])).strip(),
          json.dumps(_strings(data.get("tags",_json(old["tags"],[]))),ensure_ascii=False),str(data.get("status",old["status"])),
          bool(data.get("include_in_memory",old.get("include_in_memory",True))))
        return _diary(r)

def _topic(row):
    x=dict(row)
    for k in ("key_progress","pending_questions","next_steps","key_facts","ai_inferences"):
        x[k]=_json(x.get(k),[])
    return _times(x)

async def list_topic_cards(status=None,limit=200):
    pool=await db.get_pool();limit=max(1,min(int(limit),1000))
    async with pool.acquire() as c:
        rows=await c.fetch("SELECT * FROM topic_cards"+(" WHERE status=$1" if status else " WHERE status!='deleted'")+
            " ORDER BY updated_at DESC LIMIT $"+("2" if status else "1"),*(([status,limit]) if status else [limit]))
        return [_topic(r) for r in rows]

async def upsert_topic_card(data,reason="manual_update"):
    title=str(data.get("title") or "").strip()
    if not title:raise ValueError("title_required")
    topic_id=str(data.get("topic_id") or uuid.uuid4());pool=await db.get_pool()
    source_ids=_ids(data.get("source_message_ids"));session_id=str(data.get("source_session_id") or "")
    async with pool.acquire() as c:
      existing_session=await c.fetchval("SELECT source_session_id FROM topic_cards WHERE topic_id=$1",topic_id)
    if session_id and existing_session and session_id!=str(existing_session):
      raise ValueError("topic_source_session_conflict")
    messages=[]
    if source_ids:
      from rora_product import verified_messages
      messages=await verified_messages(session_id,source_ids)
    async with pool.acquire() as c:
      async with c.transaction():
        old=await c.fetchrow("SELECT * FROM topic_cards WHERE topic_id=$1 FOR UPDATE",topic_id)
        if old:
          old_session=str(old.get("source_session_id") or "")
          if session_id and old_session and session_id!=old_session: raise ValueError("topic_source_session_conflict")
          merged_source_ids=_ids(list(old["source_message_ids"] or [])+source_ids) if source_ids else _ids(old["source_message_ids"])
          merged_diary_ids=_ids(list(old["diary_entry_ids"] or [])+_ids(data.get("diary_entry_ids"))) if "diary_entry_ids" in data else _ids(old["diary_entry_ids"])
          await _snapshot(c,"topic_cards",old["id"],"topic_card_versions","topic_card_id",reason)
          r=await c.fetchrow("""UPDATE topic_cards SET title=$2,background=$3,current_state=$4,key_progress=$5::jsonb,
            pending_questions=$6::jsonb,next_steps=$7::jsonb,source_message_ids=$8::bigint[],diary_entry_ids=$9::bigint[],
            status=$10,source_session_id=$11,source_start_at=$12,source_end_at=$13,
            key_facts=$14::jsonb,rora_understanding=$15,ai_inferences=$16::jsonb,generator_model=$17,
            creation_source=$18,source_status=$19,
            deleted_at=CASE WHEN $10='deleted' THEN COALESCE(deleted_at,NOW()) ELSE NULL END,
            version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",old["id"],title,
            str(data.get("background",old["background"])),str(data.get("current_state",old["current_state"])),
            json.dumps(_strings(data.get("key_progress",_json(old["key_progress"],[]))),ensure_ascii=False),
            json.dumps(_strings(data.get("pending_questions",_json(old["pending_questions"],[]))),ensure_ascii=False),
            json.dumps(_strings(data.get("next_steps",_json(old["next_steps"],[]))),ensure_ascii=False),
            merged_source_ids,merged_diary_ids,
            str(data.get("status",old["status"])),session_id or old.get("source_session_id",""),
            _earliest(old.get("source_start_at"),messages[0]["created_at"] if messages else None),
            _latest(old.get("source_end_at"),messages[-1]["created_at"] if messages else None),
            json.dumps(_strings(data.get("key_facts",_json(old.get("key_facts"),[]))),ensure_ascii=False),
            str(data.get("rora_understanding",old.get("rora_understanding") or "")),
            json.dumps(_strings(data.get("ai_inferences",_json(old.get("ai_inferences"),[]))),ensure_ascii=False),
            str(data.get("generator_model",old.get("generator_model") or ""))[:160],
            str(data.get("creation_source",old.get("creation_source") or "manual"))[:40],
            "verified" if messages else str(data.get("source_status",old.get("source_status") or "source_unknown")))
        else:
          r=await c.fetchrow("""INSERT INTO topic_cards(topic_id,title,background,current_state,key_progress,pending_questions,
            next_steps,source_message_ids,diary_entry_ids,status,source_session_id,source_start_at,source_end_at,
            key_facts,rora_understanding,ai_inferences,generator_model,creation_source,source_status)
            VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7::jsonb,$8::bigint[],$9::bigint[],$10,$11,$12,$13,
            $14::jsonb,$15,$16::jsonb,$17,$18,$19) RETURNING *""",
            topic_id,title,str(data.get("background") or ""),str(data.get("current_state") or ""),
            json.dumps(_strings(data.get("key_progress")),ensure_ascii=False),json.dumps(_strings(data.get("pending_questions")),ensure_ascii=False),
            json.dumps(_strings(data.get("next_steps")),ensure_ascii=False),source_ids,
            _ids(data.get("diary_entry_ids")),str(data.get("status") or "active"),session_id,
            _timestamp(messages[0]["created_at"]) if messages else _timestamp(data.get("source_start_at")),
            _timestamp(messages[-1]["created_at"]) if messages else _timestamp(data.get("source_end_at")),
            json.dumps(_strings(data.get("key_facts")),ensure_ascii=False),str(data.get("rora_understanding") or ""),
            json.dumps(_strings(data.get("ai_inferences")),ensure_ascii=False),str(data.get("generator_model") or "")[:160],
            str(data.get("creation_source") or "manual")[:40],"verified" if messages else str(data.get("source_status") or "source_unknown"))
        return _topic(r)

def _todo(row): return _times(dict(row))

async def list_todos(status=None,limit=300):
    pool=await db.get_pool();limit=max(1,min(int(limit),1000))
    async with pool.acquire() as c:
        rows=await c.fetch("SELECT * FROM todo_items"+(" WHERE status=$1 AND deleted_at IS NULL" if status else " WHERE deleted_at IS NULL")+
            " ORDER BY updated_at DESC LIMIT $"+("2" if status else "1"),*(([status,limit]) if status else [limit]))
        return [_todo(r) for r in rows]

async def upsert_todo(data,reason="manual_update"):
    title=str(data.get("title") or "").strip()
    if not title:raise ValueError("title_required")
    sid=str(data.get("stable_id") or uuid.uuid4());pool=await db.get_pool()
    source_ids=_ids(data.get("source_message_ids"));session_id=str(data.get("source_session_id") or "")
    async with pool.acquire() as c:
      existing_session=await c.fetchval("SELECT source_session_id FROM todo_items WHERE stable_id=$1",sid)
    if session_id and existing_session and session_id!=str(existing_session):
      raise ValueError("todo_source_session_conflict")
    messages=[]
    if source_ids:
      from rora_product import verified_messages
      messages=await verified_messages(session_id,source_ids)
    async with pool.acquire() as c:
      async with c.transaction():
        old=await c.fetchrow("SELECT * FROM todo_items WHERE stable_id=$1 FOR UPDATE",sid)
        due=data.get("due_at")
        if isinstance(due,str) and due.strip():due=datetime.fromisoformat(due.replace("Z","+00:00"))
        elif due in ("",None):due=old["due_at"] if old else None
        if old:
          old_session=str(old.get("source_session_id") or "")
          if session_id and old_session and session_id!=old_session: raise ValueError("todo_source_session_conflict")
          merged_source_ids=_ids(list(old["source_message_ids"] or [])+source_ids) if source_ids else _ids(old["source_message_ids"])
          merged_diary_ids=_ids(list(old["diary_entry_ids"] or [])+_ids(data.get("diary_entry_ids"))) if "diary_entry_ids" in data else _ids(old["diary_entry_ids"])
          await _snapshot(c,"todo_items",old["id"],"todo_item_versions","todo_item_id",reason)
          r=await c.fetchrow("""UPDATE todo_items SET topic_id=$2,title=$3,details=$4,status=$5,due_at=$6,
            source_message_ids=$7::bigint[],diary_entry_ids=$8::bigint[],source_session_id=$9,
            source_start_at=$10,source_end_at=$11,generator_model=$12,creation_source=$13,source_status=$14,
            deleted_at=CASE WHEN $15 THEN COALESCE(deleted_at,NOW()) ELSE NULL END,
            version=version+1,updated_at=NOW()
            WHERE id=$1 RETURNING *""",old["id"],data.get("topic_id",old["topic_id"]),title,
            str(data.get("details",old["details"])),str(data.get("status",old["status"])),due,
            merged_source_ids,merged_diary_ids,
            session_id or old.get("source_session_id",""),_earliest(old.get("source_start_at"),messages[0]["created_at"] if messages else None),
            _latest(old.get("source_end_at"),messages[-1]["created_at"] if messages else None),
            str(data.get("generator_model",old.get("generator_model") or ""))[:160],
            str(data.get("creation_source",old.get("creation_source") or "manual"))[:40],
            "verified" if messages else str(data.get("source_status",old.get("source_status") or "source_unknown")),
            bool(data.get("deleted",False)))
        else:
          r=await c.fetchrow("""INSERT INTO todo_items(stable_id,topic_id,title,details,status,due_at,source_message_ids,diary_entry_ids,
            source_session_id,source_start_at,source_end_at,generator_model,creation_source,source_status)
            VALUES($1,$2,$3,$4,$5,$6,$7::bigint[],$8::bigint[],$9,$10,$11,$12,$13,$14) RETURNING *""",
            sid,data.get("topic_id"),title,str(data.get("details") or ""),str(data.get("status") or "pending"),due,
            source_ids,_ids(data.get("diary_entry_ids")),session_id,
            _timestamp(messages[0]["created_at"]) if messages else _timestamp(data.get("source_start_at")),
            _timestamp(messages[-1]["created_at"]) if messages else _timestamp(data.get("source_end_at")),
            str(data.get("generator_model") or "")[:160],str(data.get("creation_source") or "manual")[:40],
            "verified" if messages else str(data.get("source_status") or "source_unknown"))
        return _todo(r)

async def list_versions(kind: str, item_id: int, limit: int = 50):
    mapping={
      "diary":("diary_entry_versions","diary_entry_id"),
      "topic":("topic_card_versions","topic_card_id"),
      "todo":("todo_item_versions","todo_item_id"),
    }
    if kind not in mapping: raise ValueError("invalid_kind")
    table,fk=mapping[kind];pool=await db.get_pool();limit=max(1,min(int(limit),200))
    async with pool.acquire() as c:
      rows=await c.fetch("SELECT version,snapshot,reason,created_at FROM "+table+" WHERE "+fk+"=$1 ORDER BY version DESC LIMIT $2",item_id,limit)
      out=[]
      for r in rows:
        x=dict(r);x["snapshot"]=_json(x.get("snapshot"),{});x["created_at"]=x["created_at"].isoformat() if x.get("created_at") else None;out.append(x)
      return out

async def restore_version(kind: str, item_id: int, version: int):
    mapping={
      "diary":("diary_entry_versions","diary_entry_id","diary_entries"),
      "topic":("topic_card_versions","topic_card_id","topic_cards"),
      "todo":("todo_item_versions","todo_item_id","todo_items"),
    }
    if kind not in mapping: raise ValueError("invalid_kind")
    versions,fk,table=mapping[kind];pool=await db.get_pool()
    async with pool.acquire() as c:
      async with c.transaction():
        vr=await c.fetchrow("SELECT snapshot FROM "+versions+" WHERE "+fk+"=$1 AND version=$2",item_id,version)
        if not vr:return None
        snap=_json(vr["snapshot"],{})
        if kind=="diary":
          old=await _snapshot(c,table,item_id,versions,fk,"restore_version")
          if not old:return None
          r=await c.fetchrow("""UPDATE diary_entries SET date_start=$2,date_end=$3,title=$4,content=$5,
            tags=$6::jsonb,status=$7,include_in_memory=$8,
            deleted_at=CASE WHEN $7='deleted' THEN COALESCE(deleted_at,NOW()) ELSE NULL END,
            version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",
            item_id,_date(snap.get("date_start")),_date(snap.get("date_end")),str(snap.get("title") or "")[:160],
            str(snap.get("content") or ""),json.dumps(_strings(_json(snap.get("tags"),[])),ensure_ascii=False),
            str(snap.get("status") or "active"),bool(snap.get("include_in_memory",True)))
          return _diary(r)
        if kind=="topic":
          old=await _snapshot(c,table,item_id,versions,fk,"restore_version")
          if not old:return None
          r=await c.fetchrow("""UPDATE topic_cards SET title=$2,background=$3,current_state=$4,key_progress=$5::jsonb,
            pending_questions=$6::jsonb,next_steps=$7::jsonb,source_message_ids=$8::bigint[],diary_entry_ids=$9::bigint[],
            status=$10,key_facts=$11::jsonb,rora_understanding=$12,ai_inferences=$13::jsonb,
            deleted_at=CASE WHEN $10='deleted' THEN COALESCE(deleted_at,NOW()) ELSE NULL END,
            version=version+1,updated_at=NOW() WHERE id=$1 RETURNING *""",item_id,str(snap.get("title") or ""),
            str(snap.get("background") or ""),str(snap.get("current_state") or ""),
            json.dumps(_strings(_json(snap.get("key_progress"),[])),ensure_ascii=False),
            json.dumps(_strings(_json(snap.get("pending_questions"),[])),ensure_ascii=False),
            json.dumps(_strings(_json(snap.get("next_steps"),[])),ensure_ascii=False),_ids(snap.get("source_message_ids")),
            _ids(snap.get("diary_entry_ids")),str(snap.get("status") or "active"),
            json.dumps(_strings(_json(snap.get("key_facts"),[])),ensure_ascii=False),
            str(snap.get("rora_understanding") or ""),
            json.dumps(_strings(_json(snap.get("ai_inferences"),[])),ensure_ascii=False))
          return _topic(r)
        old=await _snapshot(c,table,item_id,versions,fk,"restore_version")
        if not old:return None
        due=snap.get("due_at")
        if isinstance(due,str) and due:due=datetime.fromisoformat(due.replace("Z","+00:00"))
        r=await c.fetchrow("""UPDATE todo_items SET topic_id=$2,title=$3,details=$4,status=$5,due_at=$6,
          source_message_ids=$7::bigint[],diary_entry_ids=$8::bigint[],version=version+1,updated_at=NOW()
          ,deleted_at=CASE WHEN $9 THEN COALESCE(deleted_at,NOW()) ELSE NULL END
          WHERE id=$1 RETURNING *""",item_id,snap.get("topic_id"),str(snap.get("title") or ""),
          str(snap.get("details") or ""),str(snap.get("status") or "pending"),due,_ids(snap.get("source_message_ids")),
          _ids(snap.get("diary_entry_ids")),bool(snap.get("deleted_at")))
        return _todo(r)

async def build_continuity_context_diagnostics(recent_days=2,max_chars=3500,include_topics=True,include_todos=True,
                                               summary_selection=None):
    recent_days=max(0,min(int(recent_days),30));max_chars=max(0,min(int(max_chars),20000))
    today=datetime.now(timezone(timedelta(hours=8))).date()
    start=today-timedelta(days=max(0,recent_days-1)) if recent_days else None
    topics=await list_topic_cards("active",30) if include_topics else []
    todos=((await list_todos("pending",60))+(await list_todos("needs_confirmation",30))) if include_todos else []
    candidates=[]
    for x in topics:
      candidates.append(("topic",x.get("id"),"- "+x["title"]+"："+(x["current_state"] or x["background"])+
        ("；下一步："+"、".join(x["next_steps"]) if x["next_steps"] else ""),None))
    for x in todos:
      candidates.append(("todo",x.get("id"),"- ["+x["status"]+"] "+x["title"]+("："+x["details"] if x["details"] else ""),None))
    head="<连续记忆上下文>\n以下背景低于用户本轮原话；有冲突时以本轮原话为准。\n"
    tail="\n</连续记忆上下文>"
    used=len(head)+len(tail); selected=[]; omitted=[]
    for kind,item_id,line,date_label in candidates:
      extra=len(line)+1
      if max_chars and used+extra<=max_chars:
        selected.append((kind,item_id,line,date_label));used+=extra
      else:
        omitted.append({"kind":kind,"id":item_id,"reason":"character_budget" if max_chars else "context_disabled"})
    grouped=[]
    labels=(("topic","持续主题当前状态"),("todo","待办与待确认"))
    for kind,label in labels:
      lines=[x[2] for x in selected if x[0]==kind]
      if lines:grouped.append("<"+label+">\n"+"\n".join(lines)+"\n</"+label+">")
    text=head+"\n\n".join(grouped)+tail if grouped else ""
    summary_selection=summary_selection or {}
    dates=[]
    for _,_,_,value in selected:
      if value and value not in dates:dates.append(value)
    for item in summary_selection.get("selected",[]):
      value=item.get("date") if isinstance(item,dict) else None
      if value and value not in dates:dates.append(value)
    summary_chars=sum(len(str(part)) for part in summary_selection.get("parts",[]))
    summary_selected=list(summary_selection.get("selected",[]))
    omitted.extend(summary_selection.get("omitted",[]))
    omitted.append({"kind":"diary","reason":"not_injected_by_product_design"})
    total_chars=len(text)+summary_chars
    return {
      "text":text,"chars":len(text),"summary_chars":summary_chars,"total_context_chars":total_chars,
      "estimated_tokens":(total_chars+3)//4,
      "beijing_today":today.isoformat(),"window_start":start.isoformat() if start else None,
      "window_end":today.isoformat(),"requested_days":recent_days,"included_dates":dates,
      "selected":summary_selected+[{"kind":x[0],"id":x[1],"chars":len(x[2])} for x in selected],
      "summary_selection":summary_selection,
      "omitted":omitted,"candidate_counts":{"diary":0,"topic":len(topics),"todo":len(todos),
        "legacy_summary_prefix":int(summary_selection.get("legacy_prefix_count",0)),
        "daily_summary":int(summary_selection.get("finalized_daily_summary_count",0)),
        "summary_chunk":int(summary_selection.get("active_summary_chunk_count",0))},
    }


async def build_continuity_context(recent_days=2,max_chars=3500,include_topics=True,include_todos=True,
                                   summary_selection=None):
    result=await build_continuity_context_diagnostics(recent_days,max_chars,include_topics,include_todos,summary_selection)
    return result["text"]
