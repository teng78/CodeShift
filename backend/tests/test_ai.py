import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

PATH = "/api/ai/review"
INPUT = {"provider": "openai", "model": "test-v1", "system": "rules here", "content": "only selected text"}
AUTH = {"Authorization": "Bearer test-placeholder-only"}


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
