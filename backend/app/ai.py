import os

import httpx2

URL = "https://openrouter.ai/api/v1/chat/completions"
TIMEOUT_SECONDS = 120


class AIError(Exception):
    """The AI call failed. The message is safe to show to the user."""


def complete(messages: list[dict], response_format: dict | None = None) -> str:
    """Send a conversation to the AI and return the text of its reply."""
    body = {
        "model": os.environ["OPENROUTER_MODEL"],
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
            headers={"Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}"},
            json=body,
            timeout=TIMEOUT_SECONDS,
        )
        response.raise_for_status()
        content = response.json()["choices"][0]["message"]["content"]
    except httpx2.HTTPStatusError as error:
        if error.response.status_code == 429:
            raise AIError("The AI is busy. Please try again shortly.") from error
        raise AIError("The AI service returned an error.") from error
    except httpx2.TimeoutException as error:
        raise AIError("The AI took too long to reply.") from error
    except httpx2.HTTPError as error:
        raise AIError("Could not reach the AI service.") from error
    # OpenRouter can report a provider's error in a 200 response.
    except (ValueError, KeyError, IndexError, TypeError) as error:
        raise AIError("The AI service returned an unexpected reply.") from error

    if not content:
        raise AIError("The AI returned an empty reply.")
    return content
