import pytest

from app import ai


@pytest.mark.live
def test_two_plus_two():
    question = "What is 2+2? Reply with just the number."
    assert "4" in ai.complete([{"role": "user", "content": question}])
