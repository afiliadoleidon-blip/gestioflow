"""Gemini 3 Flash via emergentintegrations (Emergent LLM key)."""

import json
import os
import re

from emergentintegrations.llm.chat import LlmChat, StreamDone, TextDelta, UserMessage
from fastapi import HTTPException

from lib.common import new_id

MODEL = ("gemini", "gemini-3-flash-preview")


async def ask_gemini(system: str, prompt: str) -> str:
    key = os.environ.get("EMERGENT_LLM_KEY")
    if not key:
        raise HTTPException(503, "El asistente IA no está configurado")
    chat = LlmChat(api_key=key, session_id=new_id(), system_message=system).with_model(*MODEL)
    parts: list[str] = []
    try:
        async for ev in chat.stream_message(UserMessage(text=prompt)):
            if isinstance(ev, TextDelta):
                parts.append(ev.content)
            elif isinstance(ev, StreamDone):
                break
    except Exception as e:  # provider/network failure
        raise HTTPException(502, f"El asistente IA no respondió: {str(e)[:120]}")
    text = "".join(parts).strip()
    if not text:
        raise HTTPException(502, "El asistente IA devolvió una respuesta vacía")
    return text


def extract_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    if not m:
        raise HTTPException(502, "No se pudo interpretar la respuesta de la IA")
    try:
        return json.loads(m.group(0))
    except json.JSONDecodeError:
        raise HTTPException(502, "No se pudo interpretar la respuesta de la IA")
