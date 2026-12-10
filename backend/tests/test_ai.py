import json

import httpx2
import pytest

from app import ai

MESSAGES = [{"role": "user", "content": "Hello"}]


def success(content="Hi"):
    return httpx2.Response(200, json={"choices": [{"message": {"content": content}}]})


@pytest.fixture
def openrouter(monkeypatch):
    """Replace OpenRouter with a fake. Set `result` to a response or an error."""
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.setenv("OPENROUTER_MODEL", "test-model")
    monkeypatch.delenv("OPENROUTER_PROVIDER", raising=False)

    class Fake:
        result = success()
        request = None

        def handle(self, request):
            self.request = request
            if isinstance(self.result, Exception):
                raise self.result
            return self.result

    fake = Fake()
    client = httpx2.Client(transport=httpx2.MockTransport(fake.handle))
    monkeypatch.setattr(ai.httpx2, "post", client.post)
    return fake


def test_sends_the_request_and_returns_the_reply(openrouter):
    assert ai.complete(MESSAGES) == "Hi"
    assert openrouter.request.url == "https://openrouter.ai/api/v1/chat/completions"
    assert openrouter.request.headers["Authorization"] == "Bearer test-key"
    assert json.loads(openrouter.request.content) == {
        "model": "test-model",
        "messages": MESSAGES,
        "provider": {"require_parameters": True},
    }


def test_sends_the_response_format(openrouter):
    ai.complete(MESSAGES, {"type": "json_object"})
    body = json.loads(openrouter.request.content)
    assert body["response_format"] == {"type": "json_object"}


def test_can_be_limited_to_one_provider(openrouter, monkeypatch):
    monkeypatch.setenv("OPENROUTER_PROVIDER", "meta")
    ai.complete(MESSAGES)
    body = json.loads(openrouter.request.content)
    assert body["provider"] == {"require_parameters": True, "only": ["meta"]}


@pytest.mark.parametrize(
    ("result", "message"),
    [
        (httpx2.Response(429), "busy"),
        (httpx2.Response(401), "returned an error"),
        (httpx2.Response(500), "returned an error"),
        (httpx2.ReadTimeout("slow"), "too long"),
        (httpx2.ConnectError("offline"), "Could not reach"),
        (httpx2.Response(200, json={"error": {"code": 502}}), "unexpected"),
        (httpx2.Response(200, json={"choices": []}), "unexpected"),
        (httpx2.Response(200, text="not json"), "unexpected"),
        (success(None), "empty"),
        (success(""), "empty"),
    ],
)
def test_failures_raise_a_readable_error(openrouter, result, message):
    openrouter.result = result
    with pytest.raises(ai.AIError, match=message) as error:
        ai.complete(MESSAGES)
    assert "test-key" not in str(error.value)
