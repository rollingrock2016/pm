import os

import httpx2

URL = "https://openrouter.ai/api/v1/chat/completions"
TIMEOUT_SECONDS = 120


class AIError(Exception):
    """The AI call failed. The message is safe to show to the user.

    The detail is for the server's log. It must never contain the API key.
    """

    def __init__(self, message: str, detail: str = ""):
        super().__init__(message)
        self.detail = detail


def complete(messages: list[dict], response_format: dict | None = None) -> str:
    """Send a conversation to the AI and return the text of its reply."""
    key = os.environ.get("OPENROUTER_API_KEY")
    model = os.environ.get("OPENROUTER_MODEL")
    if not key or not model:
        raise AIError(
            "The AI is not set up. Check the settings in .env.",
            "OPENROUTER_API_KEY and OPENROUTER_MODEL must both be set",
        )

    body = {
        "model": model,
        "messages": messages,
        # Only use hosts that support everything in the request.
        "provider": {"require_parameters": True},
    }
    if response_format:
        body["response_format"] = response_format
    # The same model can be far less reliable on some hosts than on others.
    if provider := os.environ.get("OPENROUTER_PROVIDER"):
        body["provider"]["only"] = [provider]

    try:
        response = httpx2.post(
            URL,
            headers={"Authorization": f"Bearer {key}"},
            json=body,
            timeout=TIMEOUT_SECONDS,
        )
        response.raise_for_status()
    except httpx2.HTTPStatusError as error:
        detail = f"{error.response.status_code} {error.response.text}"
        if error.response.status_code == 429:
            raise AIError("The AI is busy. Please try again shortly.", detail) from error
        raise AIError("The AI service returned an error.", detail) from error
    # Only the type is logged, as the text can include the API key.
    except httpx2.TimeoutException as error:
        raise AIError("The AI took too long to reply.", type(error).__name__) from error
    # A key with a character such as a curly quote raises a UnicodeEncodeError.
    except (httpx2.HTTPError, UnicodeEncodeError) as error:
        raise AIError("Could not reach the AI service.", type(error).__name__) from error

    try:
        content = response.json()["choices"][0]["message"]["content"]
    # OpenRouter can report a provider's error in a 200 response.
    except (ValueError, KeyError, IndexError, TypeError) as error:
        raise AIError(
            "The AI service returned an unexpected reply.", response.text
        ) from error

    if not content:
        raise AIError("The AI returned an empty reply.", response.text)
    return content
