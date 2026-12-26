"""One-shot BYOK chat requests to fixed providers. Never persist a draft or credential."""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import AsyncGenerator
from typing import Literal

import httpx
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.services.ai_stream import MAX_OUTPUT, collect, event, with_heartbeat

router = APIRouter()
ENDPOINTS = {
    "openai": "https://api.openai.com/v1/chat/completions",
    "deepseek": "https://api.deepseek.com/chat/completions",
    "qwen": "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",
}
PROVIDER_ERRORS = {
    400: "模型拒绝了请求，请检查模型名或缩小发送范围。",
    401: "密钥未通过验证，请确认服务和 API Key 是否匹配。",
    402: "模型账户余额不足，请检查服务商控制台。",
    403: "此密钥没有模型访问权限，请检查授权与服务区域。",
    404: "服务未找到该模型，请核对模型 ID。",
    413: "发送的内容太长，请选择较短的片段。",
    422: "当前模型不接受此请求，请检查模型或缩小发送范围。",
    429: "模型请求受限，请检查配额或稍后再试。",
}
NO_CACHE = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff"}


class ReviewRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    provider: Literal["openai", "deepseek", "qwen"]
    qwen_workspace: str | None = Field(
        default=None,
        pattern=r"^llm-[a-z0-9](?:[a-z0-9-]{0,57}[a-z0-9])?\.(cn-beijing|ap-southeast-1|us-east-1|eu-central-1)$",
    )
    model: str = Field(min_length=1, max_length=160, pattern=r"^[A-Za-z0-9][A-Za-z0-9._:/-]*$")
    system: str = Field(min_length=1, max_length=12000, repr=False)
    content: str = Field(min_length=1, max_length=80000, repr=False)


def _error(status: int, message: str) -> JSONResponse:
    return JSONResponse({"error": {"message": message}}, status_code=status, headers=NO_CACHE)


def _result(data: bytearray) -> JSONResponse:
    invalid = "模型未返回完整的修改建议。请缩小范围或切换模型。"
    try:
        payload = json.loads(data)
        choice = payload["choices"][0]
        text = choice["message"]["content"]
        if choice.get("finish_reason") not in {None, "stop"} or not isinstance(text, str) or not text.strip():
            return _error(502, invalid)
        model = payload.get("model")
        tokens = (payload.get("usage") or {}).get("total_tokens")
        return JSONResponse(
            {
                "content": text,
                "model": model if isinstance(model, str) and len(model) <= 160 else None,
                "tokens": tokens if type(tokens) is int and tokens >= 0 else None,
            },
            headers=NO_CACHE,
        )
    except (ValueError, KeyError, IndexError, TypeError, AttributeError, RecursionError):
        return _error(502, invalid)


async def _buffered(response: httpx.Response) -> JSONResponse:
    data = bytearray()
    async for chunk in response.aiter_bytes():
        if len(data) + len(chunk) > MAX_OUTPUT:
            return _error(502, "模型返回过长，请缩小发送范围。")
        data.extend(chunk)
    return _result(data)


async def _upstream(url: str, auth: str, body: dict[str, object]) -> AsyncGenerator[bytes, None]:
    # The response owns the connection lifetime. Client disconnects cancel the
    # generator and close the provider stream. No retry, redirect or replay.
    try:
        async with (
            asyncio.timeout(180),
            httpx.AsyncClient(
                timeout=httpx.Timeout(175, connect=12), trust_env=False, follow_redirects=False
            ) as client,
            client.stream("POST", url, headers={"Authorization": auth}, json=body) as response,
        ):
            if response.status_code != 200:
                status = response.status_code if response.status_code in PROVIDER_ERRORS else 502
                yield event(error={"status": status})
            elif "application/json" in response.headers.get("content-type", "").lower():
                # A provider can ignore stream=true. Consume that same response.
                result = await _buffered(response)
                if result.status_code == 200:
                    yield event(result=json.loads(bytes(result.body)))
                else:
                    yield event(error={"status": 502})
            else:
                async for frame in collect(response):
                    yield frame
    except (TimeoutError, httpx.TimeoutException):
        yield event(error={"status": 504})
    except (httpx.HTTPError, ValueError, TypeError, RecursionError):
        yield event(error={"status": 502})


@router.post("/api/ai/review")
async def review(request: Request) -> Response:
    # Avoid reflecting Pydantic's rejected "input" or upstream error bodies.
    auth = request.headers.get("authorization", "")
    if not re.fullmatch(r"Bearer [!-~]{1,4096}", auth):
        return _error(401, "请先填写自己的 API Key。")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > 400_000:
            return _error(413, PROVIDER_ERRORS[413])
        raw.extend(chunk)
    try:
        task = ReviewRequest.model_validate_json(raw)
    except ValidationError:
        return _error(422, "请检查模型服务、模型 ID 和发送范围。")
    if not task.content.strip() or not task.system.strip():
        return _error(422, "请先选择非空的正文和校对技能。")

    url = ENDPOINTS[task.provider]
    if task.qwen_workspace is not None:
        if task.provider != "qwen":
            return _error(422, "仅通义千问支持百炼业务空间。")
        url = f"https://{task.qwen_workspace}.maas.aliyuncs.com/compatible-mode/v1/chat/completions"

    stream = request.headers.get("accept", "").strip().lower() == "text/event-stream"
    body: dict[str, object] = {
        "model": task.model,
        "messages": [
            {"role": "system", "content": task.system},
            {"role": "user", "content": task.content},
        ],
        "stream": stream,
    }
    if stream:
        return StreamingResponse(
            with_heartbeat(_upstream(url, auth, body)),
            media_type="text/event-stream",
            headers={**NO_CACHE, "X-Accel-Buffering": "no"},
        )
    try:
        async with (
            asyncio.timeout(100),
            httpx.AsyncClient(
                timeout=httpx.Timeout(90, connect=12), trust_env=False, follow_redirects=False
            ) as client,
            client.stream("POST", url, headers={"Authorization": auth}, json=body) as response,
        ):
            if response.status_code != 200:
                if response.status_code in PROVIDER_ERRORS:
                    return _error(response.status_code, PROVIDER_ERRORS[response.status_code])
                return _error(502, "模型服务暂时无法响应，请稍后再试。")
            return await _buffered(response)
    except (TimeoutError, httpx.TimeoutException):
        return _error(504, "等待模型超时，请缩小发送范围或稍后再试。")
    except httpx.HTTPError:
        return _error(502, "无法连接模型服务，请检查网络后重试。")
