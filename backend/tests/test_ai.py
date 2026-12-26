import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.services.ai_stream import with_heartbeat

PATH = "/api/ai/review"
INPUT = {"provider": "openai", "model": "test-v1", "system": "rules here", "content": "only selected text"}
AUTH = {"Authorization": "Bearer test-placeholder-only"}
STREAM = {**AUTH, "Accept": "text/event-stream"}


def test_heartbeat_is_not_progress_and_disconnect_closes_silent_provider():
    closed = []

    async def silent():
        try:
            await asyncio.Event().wait()
            yield b"never"
        finally:
            closed.append(True)

    async def run():
        stream = with_heartbeat(silent(), interval=0.01)
        assert await anext(stream) == b'data: {"phase":"waiting"}\n\n'
        assert await anext(stream) == b": keep-alive\n\n"
        await stream.aclose()

    asyncio.run(run())
    assert closed == [True]


def test_disconnect_closes_provider_even_when_progress_queue_is_full():
    cleanup = []

    async def busy():
        try:
            for _ in range(50):
                yield b"progress"
        finally:
            cleanup.append(True)

    async def run():
        stream = with_heartbeat(busy())
        await anext(stream)
        assert await anext(stream) == b"progress"
        await asyncio.sleep(0)
        await stream.aclose()

    asyncio.run(run())
    assert cleanup == [True]


def events(result):
    assert result.status_code == 200
    assert result.headers["content-type"].startswith("text/event-stream")
    assert result.headers["x-accel-buffering"] == "no"
    assert result.headers["cache-control"] == "no-store"
    output = [line[6:] for line in result.text.splitlines() if line.startswith("data: ")]
    assert output[-1] == "[DONE]"
    return [json.loads(line) for line in output[:-1]]


def packet(delta, finish=None):
    frame = {"model": "actual", "choices": [{"index": 0, "delta": delta, "finish_reason": finish}]}
    return ("data: " + json.dumps(frame, ensure_ascii=False) + "\r\n\r\n").encode()


class Fragments(httpx.AsyncByteStream):
    def __init__(self, data):
        self.data = data
        self.closed = False

    async def __aiter__(self):
        for i in range(0, len(self.data), 7):
            yield self.data[i : i + 7]

    async def aclose(self):
        self.closed = True


@pytest.mark.parametrize("provider", ["openai", "qwen", "deepseek"])
def test_stream_keeps_thoughts_private_and_emits_verified_result(relay, provider):
    client, requests, responses = relay
    chunks = Fragments(
        b": keep-alive\r\n\r\n"
        + packet({"role": "assistant", "content": ""})
        + packet({"reasoning_content": "internal details"})
        + packet({"reasoning_content": "another private part"})
        + packet({"content": "结论"})
        + packet({"content": "成立"}, "stop")
        + b'data: {"choices":[], "usage":{"total_tokens":72}}\n\ndata: [DONE]\n\n'
    )
    responses.append(httpx.Response(200, stream=chunks, headers={"content-type": "text/event-stream"}))
    result = client.post(PATH, headers=STREAM, json={**INPUT, "provider": provider})
    log = events(result)
    assert chunks.closed
    assert json.loads(requests[0].content)["stream"] is True
    assert len(requests) == 1
    assert log[0] == {"phase": "waiting"}
    assert log.count({"phase": "thinking"}) == 1
    assert {"received": 2} in log
    assert log[-1]["result"] == {"content": "结论成立", "model": "actual", "tokens": 72}
    assert "internal" not in result.text and "private" not in result.text
    assert "结论" not in str(log[:-1])


def test_stream_fallback_if_provider_returns_plain_json_without_retry(relay):
    client, requests, responses = relay
    responses.append(httpx.Response(200, json={"choices": [{"message": {"content": "done"}}]}))
    assert events(client.post(PATH, headers=STREAM, json=INPUT))[-1]["result"]["content"] == "done"
    assert len(requests) == 1


@pytest.mark.parametrize(
    ("provider_response", "status"),
    [
        (httpx.Response(401, text="private data"), 401),
        (httpx.Response(429, text="private data"), 429),
        (httpx.Response(302, headers={"Location": "https://example.org"}), 502),
        (httpx.Response(200, content=packet({"content": "private data"})), 502),
        (httpx.Response(200, content=packet({"content": "private data"}, "length")), 502),
        (httpx.Response(200, content=b'data: {"error":{"message":"private data"}}\n\n'), 502),
        (httpx.Response(200, content=b"data: [DONE]\n\n"), 502),
        (httpx.Response(200, content=b"data: private data\n\n"), 502),
        (httpx.Response(200, content=packet({"content": "x" * 1_048_577}, "stop")), 502),
        (httpx.Response(200, content=b"x" * 8_388_609), 502),
        (httpx.ReadTimeout("private data"), 504),
    ],
)
def test_stream_error_sanitized_never_returns_partial_review(relay, provider_response, status):
    client, requests, responses = relay
    responses.append(provider_response)
    result = client.post(PATH, headers=STREAM, json=INPUT)
    log = events(result)
    assert log[-1] == {"error": {"status": status}}
    assert all("result" not in item for item in log)
    assert "private" not in result.text and "test-placeholder" not in result.text
    assert len(requests) == 1


def test_stream_does_not_bypass_auth_or_schema(relay):
    client, requests, _ = relay
    assert client.post(PATH, headers={"Accept": "text/event-stream"}, json=INPUT).status_code == 401
    assert client.post(PATH, headers=STREAM, json={**INPUT, "url": "https://example.org"}).status_code == 422
    assert not requests


@pytest.fixture
def relay(tmp_path, monkeypatch):
    requests = []
    responses = []

    async def handle(self, request):
        requests.append(request)
        response = responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response

    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", handle)
    with TestClient(create_app(Settings(data_dir=tmp_path, database_url="sqlite://"))) as client:
        yield client, requests, responses
    assert not list(tmp_path.rglob("*.*"))


@pytest.mark.parametrize(
    ("provider", "url"),
    [
        ("deepseek", "https://api.deepseek.com/chat/completions"),
        ("openai", "https://api.openai.com/v1/chat/completions"),
        ("qwen", "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions"),
    ],
)
def test_fixed_endpoints_and_minimal_payload(relay, provider, url):
    client, requests, responses = relay
    responses.append(
        httpx.Response(
            200,
            json={
                "choices": [{"message": {"content": "review", "reasoning_content": "private scratch"}}],
                "model": "actual-model",
                "usage": {"total_tokens": 37},
                "internal": "test-placeholder-only",
            },
        )
    )
    result = client.post(PATH, headers=AUTH, json={**INPUT, "provider": provider})
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    assert result.json() == {"content": "review", "model": "actual-model", "tokens": 37}
    assert len(requests) == 1
    request = requests[0]
    assert str(request.url) == url
    assert request.headers["authorization"] == AUTH["Authorization"]
    body = json.loads(request.content)
    assert body["model"] == INPUT["model"]
    assert body["messages"] == [
        {"role": "system", "content": INPUT["system"]},
        {"role": "user", "content": INPUT["content"]},
    ]
    assert "test-placeholder-only" not in str(body)
    assert not body["stream"]
    assert "tools" not in body


@pytest.mark.parametrize(
    "override",
    [
        {"provider": "custom"},
        {"provider": "ollama"},
        {"url": "https://example.org"},
        {"model": ""},
        {"model": "x\nother"},
        {"content": ""},
        {"system": " "},
        {"content": "字" * 90000},
        {"content": {"bad": True}},
        {"stream": True},
    ],
)
def test_no_arbitrary_relay_or_validation_echo(relay, override):
    client, requests, _ = relay
    result = client.post(PATH, headers=AUTH, json={**INPUT, **override})
    assert result.status_code in {413, 422}
    assert INPUT["content"] not in result.text and "test-placeholder-only" not in result.text
    assert not requests


def test_auth_required_and_body_size_limited_before_sending(relay):
    client, requests, _ = relay
    assert client.post(PATH, json=INPUT).status_code == 401
    assert client.post(PATH, json=INPUT, headers={"Authorization": "Bearer "}).status_code == 401
    assert client.post(PATH, headers=AUTH, content=b"{" + b"a" * 600000).status_code == 413
    assert client.post(PATH, headers=AUTH, content=b"{").status_code == 422
    assert not requests


@pytest.mark.parametrize("region", ["cn-beijing", "ap-southeast-1", "us-east-1", "eu-central-1"])
def test_qwen_workspace_only_constructs_official_addresses(relay, region):
    client, requests, responses = relay
    responses.append(httpx.Response(200, json={"choices": [{"message": {"content": "ok"}}]}))
    space = "llm-example123." + region
    result = client.post(PATH, headers=AUTH, json={**INPUT, "provider": "qwen", "qwen_workspace": space})
    assert result.status_code == 200
    assert str(requests[0].url) == f"https://{space}.maas.aliyuncs.com/compatible-mode/v1/chat/completions"


@pytest.mark.parametrize(
    ("provider", "space"),
    [
        ("openai", "llm-test.cn-beijing"),
        ("deepseek", "llm-test.cn-beijing"),
        ("qwen", "llm-x.cn-beijing.example.com"),
        ("qwen", "a/b.cn-beijing"),
        ("qwen", "trial.cn-beijing"),
        ("qwen", "llm-test@127.0.0.1.cn-beijing"),
        ("qwen", "llm-x.unlisted"),
    ],
)
def test_non_workspace_addresses_are_rejected_without_request(relay, provider, space):
    client, requests, _ = relay
    result = client.post(PATH, headers=AUTH, json={**INPUT, "provider": provider, "qwen_workspace": space})
    assert result.status_code == 422
    assert not requests
    assert space not in result.text


@pytest.mark.parametrize(
    ("upstream", "expected"),
    [
        (httpx.Response(307, headers={"Location": "https://example.com/"}), 502),
        (httpx.Response(401, text="test-placeholder-only"), 401),
        (httpx.Response(402), 402),
        (httpx.Response(429), 429),
        (httpx.Response(404), 404),
        (httpx.Response(500, text="only selected text"), 502),
        (httpx.ConnectTimeout("sensitive"), 504),
        (httpx.Response(200, text="bad json"), 502),
        (httpx.Response(200, json={"choices": []}), 502),
        (
            httpx.Response(200, json={"choices": [{"message": {"content": "x"}, "finish_reason": "length"}]}),
            502,
        ),
        (httpx.Response(200, content=b"s" * 1100000), 502),
    ],
)
def test_no_retries_redirects_or_upstream_body_in_errors(relay, upstream, expected):
    client, requests, responses = relay
    responses.append(upstream)
    result = client.post(PATH, headers=AUTH, json=INPUT)
    assert result.status_code == expected
    assert result.headers["cache-control"] == "no-store"
    assert len(requests) == 1
    assert "test-placeholder-only" not in result.text and INPUT["content"] not in result.text
