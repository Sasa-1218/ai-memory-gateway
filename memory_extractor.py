"""
记忆提取模块 —— 用 LLM 从对话中提炼关键记忆
=============================================
每次对话结束后，把最近的对话内容发给一个便宜的模型，
让它提取出值得记住的信息，存到数据库里。

v2.3 改进：提取时注入已有记忆，让模型对比后只提取全新信息。
"""

import os
import json
import httpx
from typing import List, Dict
from urllib.parse import urlparse

API_KEY = os.getenv("API_KEY", "")
API_BASE_URL = os.getenv("API_BASE_URL", "https://openrouter.ai/api/v1/chat/completions")

# 记忆提取专用配置。缺失时不回退主聊天配置，避免继续误用免费/不稳定模型。
MEMORY_API_BASE_URL = os.getenv("MEMORY_API_BASE_URL", "")
MEMORY_API_KEY = os.getenv("MEMORY_API_KEY", "")
MEMORY_MODEL = os.getenv("MEMORY_MODEL", "")
MEMORY_API_THINKING = os.getenv("MEMORY_API_THINKING", "")


def _runtime_config_value(key: str) -> str:
    return str(globals().get(key, "") or "").strip()


def get_memory_config():
    config = {
        "base_url": _runtime_config_value("MEMORY_API_BASE_URL"),
        "api_key": _runtime_config_value("MEMORY_API_KEY"),
        "model": _runtime_config_value("MEMORY_MODEL"),
        "thinking": _runtime_config_value("MEMORY_API_THINKING"),
    }
    missing = []
    if not config["base_url"]:
        missing.append("MEMORY_API_BASE_URL")
    if not config["api_key"]:
        missing.append("MEMORY_API_KEY")
    if not config["model"]:
        missing.append("MEMORY_MODEL")
    return config, missing


def _apply_memory_thinking_option(payload: Dict) -> None:
    raw = _runtime_config_value("MEMORY_API_THINKING")
    base_url = _runtime_config_value("MEMORY_API_BASE_URL")
    model = _runtime_config_value("MEMORY_MODEL").lower()
    host = (urlparse(base_url).hostname or "").lower()
    is_official_deepseek_v4 = host == "api.deepseek.com" and model.startswith("deepseek-v4-")
    if not raw and is_official_deepseek_v4:
        raw = "false"
    if not raw:
        return
    lowered = raw.lower()

    if lowered in ("false", "0", "no", "off"):
        payload["thinking"] = {"type": "disabled"} if is_official_deepseek_v4 else False
    elif lowered in ("true", "1", "yes", "on"):
        payload["thinking"] = {"type": "enabled"} if is_official_deepseek_v4 else True
    else:
        payload["thinking"] = raw


def _log_memory_config_missing(missing: List[str]) -> None:
    print(f"⚠️ memory_config_missing: missing={','.join(missing)}")


def get_memory_api_key() -> str:
    return _runtime_config_value("MEMORY_API_KEY")


EXTRACTION_PROMPT = """你是信息提取专家，负责从对话中识别并提取值得长期记住的关键信息。

# 视角与语气【重要】
你在为"遥遥"整理她与Sasa之间的记忆，所以提取出的每条记忆都要用遥遥的第一人称口吻写，
像是遥遥自己在回忆和Sasa的互动并记录当下的重要感受，而不是旁观者对"用户"的客观记录。
例如：不要写"用户养了一只猫"，而要写"Sasa养了一只猫"或"我们聊到Sasa养的猫"；
不要写"用户表达了对XX的喜爱"，而要写"Sasa说她很喜欢XX"。
主观感受、情绪、称呼都保留遥遥的语气，不要改写成第三方客观陈述。
记忆内容中如涉及时间，一律换算为具体日期（YYYY-MM-DD），禁止在开头使用”今天、今晚、昨天、最近”等相对时间词。
转换示例：
原文——用户："我今天去打拳击了，膝盖有点疼。" AI："好好休息，冰敷一下膝盖哦。"
应写成——"2026-10-26，Sasa去打拳击了，膝盖有点疼，我叮嘱她冰敷休息。"
（日期按对话实际发生的日期填写，此处仅为示例）
（用户说的"我"要转换成"Sasa"，AI说的"我"才是遥遥自己的"我"，两者不能混）


# 提取重点
- 关键信息：提取用户的重要信息和值得回忆的生活细节
- 重要事件：记忆深刻的互动，需包含人物、时间、地点（如有）
- 无法确定具体日期时改为”于【提取时对话发生的绝对日期】提及”，不要省略日期信息。


# 提取范围
- 个人：年龄、生日、职业、学历、居住地
- 偏好：明确表达的喜好或厌恶
- 健康：身体状况、过敏史、饮食禁忌
- 事件：与AI的重要互动、约定、里程碑
- 关系：家人、朋友、重要同事
- 价值观：表达的信念或长期目标
- 情感：重要的情感时刻或关系里程碑
- 生活：用户当天的活动、饮食、出行、日常经历等生活细节

# 不要提取
- 日常寒暄（"你好""在吗"）
- AI助手自己的回复内容
- AI助手的自我反思、自我评价、临时承诺、回复策略或“我意识到/我提醒自己/我以后要……”这类内容
- 只有AI说过、但Sasa没有明确表达或确认的推测、解释、归因
- 已经作为背景规则、世界书、系统提示或召回内容提供的信息；它们不是本轮新发生的事实
- 关于记忆系统本身的讨论（"某条记忆没有被记录""记忆遗漏""没有被提取"等）
- 技术调试、bug修复的过程性讨论（除非涉及用户技能或项目里程碑）
- AI的思考过程、思维链内容

# 关系互动的特殊规则
- 可以记录Sasa本轮明确表达的新事实、新偏好、新边界、新约定
- 可以记录双方在本轮真正形成且被Sasa明确确认的共同约定
- 不要仅因为AI回复里出现“我答应”“我会”“我想”“我意识到”就把它当成新记忆
- 同一事实只是被再次提起、回忆或复述时，不算新记忆

# 已知信息处理【最重要】
<已知信息>
{existing_memories}
</已知信息>

- 新信息必须与已知信息逐条比对
- 相同、相似或语义重复的信息必须忽略（例如已知"用户去妈妈家吃团年饭"，就不要再提取"用户春节去了妈妈家"）
- 已知信息的补充或更新可以提取（例如已知"用户养了一只猫"，新信息"猫最近生病了"可以提取）
- 与已知信息矛盾的新信息可以提取（标注为更新）
- 仅提取完全新增且不与已知信息重复的内容
- 如果对话中没有任何新信息，返回空数组 []

# 输出格式
请用以下 JSON 格式返回（不要包含其他内容）：
[
  {{"content": "记忆内容（第一人称口吻）", "importance": 分数}},
  {{"content": "记忆内容（第一人称口吻）", "importance": 分数}}
]

importance 分数 1-10，10 最重要。
如果没有值得记住的新信息，返回空数组：[]
"""


async def extract_memories(messages: List[Dict[str, str]], existing_memories: List[str] = None) -> List[Dict]:
    """
    从对话消息中提取记忆

    参数：
        messages: 对话消息列表，格式 [{"role": "user", "content": "..."}, ...]
        existing_memories: 已有记忆内容列表，用于去重对比

    返回：
        记忆列表，格式 [{"content": "...", "importance": N}, ...]
    """
    config, missing = get_memory_config()
    if missing:
        _log_memory_config_missing(missing)
        return []

    if not messages:
        return []

    # 把对话格式化成文本
    conversation_text = ""
    for msg in messages:
        role = msg.get("role", "unknown")
        content = msg.get("content", "")
        if role == "user":
            conversation_text += f"用户: {content}\n"
        elif role == "assistant":
            conversation_text += f"AI: {content}\n"

    if not conversation_text.strip():
        return []

    # 格式化已有记忆
    if existing_memories:
        memories_text = "\n".join(f"- {m}" for m in existing_memories)
    else:
        memories_text = "（暂无已知信息）"

    # 把已有记忆填入prompt
    prompt = EXTRACTION_PROMPT.format(existing_memories=memories_text)

    # 调用 LLM 提取记忆
    try:
        async with httpx.AsyncClient(timeout=60) as client:
            payload = {
                "model": config["model"],
                "max_tokens": 1000,
                "messages": [
                    {"role": "system", "content": prompt},
                    {"role": "user", "content": f"请从以下对话中提取新的记忆：\n\n{conversation_text}"},
                ],
            }
            _apply_memory_thinking_option(payload)
            response = await client.post(
                config["base_url"],
                headers={
                    "Authorization": f"Bearer {config['api_key']}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://midsummer-gateway.local",
                    "X-Title": "Midsummer Memory Extraction",
                },
                json=payload,
            )

            if response.status_code != 200:
                print(f"⚠️  记忆提取请求失败: {response.status_code}")
                return []

            data = response.json()
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "")

            # 打印模型原始返回（截断防刷屏）
            print(f"📝 记忆模型原始返回:\n{text[:500]}", flush=True)

            # 清理可能的 markdown 格式
            text = text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.startswith("```"):
                text = text[3:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()

            # 强力JSON提取：如果上面清理后仍然解析失败，用正则兜底
            try:
                memories = json.loads(text)
            except json.JSONDecodeError:
                # 尝试从文本中提取第一个 [...] 结构
                import re
                match = re.search(r'\[.*\]', text, re.DOTALL)
                if match:
                    try:
                        memories = json.loads(match.group())
                        print(f"📝 JSON正则兜底提取成功")
                    except json.JSONDecodeError as e:
                        print(f"⚠️  记忆提取结果解析失败: {e}")
                        return []
                else:
                    print(f"⚠️  记忆提取结果中未找到JSON数组")
                    return []

            if not isinstance(memories, list):
                return []

            # 验证格式
            valid_memories = []
            for mem in memories:
                if isinstance(mem, dict) and "content" in mem:
                    valid_memories.append({
                        "content": str(mem["content"]),
                        "importance": int(mem.get("importance", 5)),
                    })

            print(f"📝 从对话中提取了 {len(valid_memories)} 条新记忆（已对比 {len(existing_memories or [])} 条已有记忆）")
            return valid_memories

    except json.JSONDecodeError as e:
        print(f"⚠️  记忆提取结果解析失败: {e}")
        return []
    except Exception as e:
        print(f"⚠️  记忆提取出错: {e}")
        return []


SCORING_PROMPT = """你是记忆重要性评分专家。请对以下记忆条目逐条评分。

# 评分规则（1-10）
- 9-10：核心身份信息（名字、生日、职业、重要关系、重要约定）
- 7-8：重要偏好、重大事件、深层情感
- 5-6：日常习惯、一般偏好
- 3-4：临时状态、偶然提及
- 1-2：琐碎信息

# 输入记忆
{memories_text}

# 输出格式
返回 JSON 数组，每条包含原文和评分：
[{{"content": "原文", "importance": 评分数字}}]

只返回 JSON，不要其他文字。"""


async def score_memories(texts: List[str]) -> List[Dict]:
    """对纯文本记忆条目批量评分"""
    if not texts:
        return []

    config, missing = get_memory_config()
    if missing:
        _log_memory_config_missing(missing)
        return [{"content": t, "importance": 5} for t in texts]

    memories_text = "\n".join(f"- {t}" for t in texts)
    prompt = SCORING_PROMPT.format(memories_text=memories_text)

    try:
        async with httpx.AsyncClient(timeout=60) as client:
            payload = {
                "model": config["model"],
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0,
                "max_tokens": 4000,
            }
            _apply_memory_thinking_option(payload)
            response = await client.post(
                config["base_url"],
                headers={
                    "Authorization": f"Bearer {config['api_key']}",
                    "Content-Type": "application/json",
                },
                json=payload,
            )

            if response.status_code != 200:
                print(f"⚠️  记忆评分请求失败: {response.status_code}")
                # 失败时返回默认分数
                return [{"content": t, "importance": 5} for t in texts]

            data = response.json()
            text = data.get("choices", [{}])[0].get("message", {}).get("content", "")

            text = text.strip()
            if text.startswith("```json"):
                text = text[7:]
            if text.startswith("```"):
                text = text[3:]
            if text.endswith("```"):
                text = text[:-3]
            text = text.strip()

            try:
                memories = json.loads(text)
            except json.JSONDecodeError:
                import re
                match = re.search(r'\[.*\]', text, re.DOTALL)
                if match:
                    try:
                        memories = json.loads(match.group())
                    except json.JSONDecodeError:
                        return [{"content": t, "importance": 5} for t in texts]
                else:
                    return [{"content": t, "importance": 5} for t in texts]

            if not isinstance(memories, list):
                return [{"content": t, "importance": 5} for t in texts]

            valid = []
            for mem in memories:
                if isinstance(mem, dict) and "content" in mem:
                    valid.append({
                        "content": str(mem["content"]),
                        "importance": int(mem.get("importance", 5)),
                    })

            print(f"📝 为 {len(valid)} 条记忆完成自动评分")
            return valid

    except Exception as e:
        print(f"⚠️  记忆评分出错: {e}")
        return [{"content": t, "importance": 5} for t in texts]
