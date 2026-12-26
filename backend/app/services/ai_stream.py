"""Bounded SSE decoding. Forward progress counts, never private reasoning or unvalidated fragments."""

from __future__ import annotations

import asyncio
import json
import time
from collections.abc import AsyncGenerator, AsyncIterator
from contextlib import aclosing
from typing import Any

import httpx

MAX_OUTPUT = 1_048_576
MAX_TRANSPORT = 8 * MAX_OUTPUT  # Each small delta can have a much larger JSON/SSE envelope.
DONE = b"data: [DONE]\n\n"


def event(**data: object) -> bytes:
    return ("data: " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n\n").encode()


async def with_heartbeat(
    upstream: AsyncGenerator[bytes, None], interval: float = 15
) -> AsyncGenerator[bytes, None]:
    """Acknowledge validated input before the provider opens its response.

    Silent inference can outlast an intermediary's idle timeout. SSE comments
    keep the connection open without suggesting the model has made progress.
    Keep the entire upstream timeout/context in a single cancellable task.
    """
    yield event(phase="waiting")
    frames: asyncio.Queue[bytes] = asyncio.Queue(maxsize=4)

    async def produce() -> None:
        async with aclosing(upstream):
            async for frame in upstream:
                await frames.put(frame)
        await frames.put(DONE)

    producer = asyncio.create_task(produce())
    try:
        while True:
            try:
                async with asyncio.timeout(interval):
                    frame = await frames.get()
            except TimeoutError:
                if not frames.empty():
                    continue
                if producer.done():
                    await producer
                    break
                yield b": keep-alive\n\n"
                continue
            yield frame
            if frame == DONE:
                break
    finally:
        producer.cancel()
        await asyncio.gather(producer, return_exceptions=True)


async def _events(response: httpx.Response) -> AsyncIterator[bytes]:
    pending = bytearray()
    fields: list[bytes] = []
    total = 0
    async for chunk in response.aiter_bytes():
        total += len(chunk)
        if total > MAX_TRANSPORT:
            raise ValueError
        # Split on bytes, not decoded fragments. A chunk can end mid-character or mid-CRLF.
        parts = chunk.split(b"\n")
        pending.extend(parts[0])
        if len(parts) == 1:
            continue
        parts[0] = bytes(pending)
        pending = bytearray(parts[-1])
        for part in parts[:-1]:
            line = part.removesuffix(b"\r")
            if line.startswith(b"data:"):
                fields.append(line[5:].removeprefix(b" "))
            elif not line and fields:
                yield b"\n".join(fields)
                fields.clear()
    if pending or fields:
        raise ValueError


async def collect(response: httpx.Response) -> AsyncIterator[bytes]:
    parts: list[str] = []
    model, tokens = None, None
    thinking = finished = done = False
    size = count = 0
    last = 0.0
    async for data in _events(response):
        if data.strip() == b"[DONE]":
            done = True
            break
        packet: Any = json.loads(data)
        if not isinstance(packet, dict) or packet.get("error"):
            raise ValueError
        name = packet.get("model")
        if isinstance(name, str) and len(name) <= 160:
            model = name
        usage = packet.get("usage")
        if isinstance(usage, dict) and type(total := usage.get("total_tokens")) is int and total >= 0:
            tokens = total
        choices = packet.get("choices")
        if not isinstance(choices, list):
            raise ValueError
        if not choices:
            continue  # Optional final usage packet.
        choice = choices[0]
        if not isinstance(choice, dict) or choice.get("index", 0) != 0 or finished:
            raise ValueError
        reason = choice.get("finish_reason")
        if reason not in (None, "stop"):
            raise ValueError
        delta = choice.get("delta") or {}
        if not isinstance(delta, dict) or delta.get("tool_calls") or delta.get("refusal"):
            raise ValueError
        if not thinking and not parts and (delta.get("reasoning_content") or delta.get("reasoning")):
            thinking = True
            yield event(phase="thinking")
        fragment = delta.get("content")
        if fragment is not None and not isinstance(fragment, str):
            raise ValueError
        if fragment:
            size += len(fragment.encode())
            if size > MAX_OUTPUT:
                raise ValueError
            count += len(fragment)
            parts.append(fragment)
            now = time.monotonic()
            if len(parts) == 1 or now - last >= 0.12:
                last = now
                yield event(received=count)
        finished = reason == "stop"

    body = "".join(parts)
    if not (finished or done) or not body.strip():
        raise ValueError
    yield event(result={"content": body, "model": model, "tokens": tokens})
