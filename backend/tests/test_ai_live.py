import pytest

from app import ai

pytestmark = pytest.mark.live


def ask(client, message, history=()):
    response = client.post(
        "/api/chat", json={"message": message, "history": list(history)}
    )
    assert response.status_code == 200, response.text
    return response.json()


def test_two_plus_two():
    question = "What is 2+2? Reply with just the number."
    assert "4" in ai.complete([{"role": "user", "content": question}])


def test_question(logged_in):
    answer = ask(logged_in, "How many cards are in the Review column?")
    assert answer["board"] is None
    assert "1" in answer["reply"] or "one" in answer["reply"].lower()


def test_create(logged_in):
    board = ask(logged_in, "Add a card called Buy milk to Done")["board"]
    new_id = board["columns"][4]["cardIds"][-1]
    assert board["cards"][new_id]["title"] == "Buy milk"


def test_edit(logged_in):
    before = logged_in.get("/api/board").json()
    board = ask(logged_in, "Rename the card 'Gather customer signals' to 'Listen'")[
        "board"
    ]
    before["cards"]["card-2"]["title"] = "Listen"
    assert board == before


def test_move_using_the_history(logged_in):
    history = [
        {"role": "user", "content": "Which card is about marketing?"},
        {"role": "assistant", "content": "That's 'Ship marketing page', in Done."},
    ]
    board = ask(logged_in, "Move it to Review", history)["board"]
    assert "card-7" in board["columns"][3]["cardIds"]


def test_delete_is_refused(logged_in):
    assert ask(logged_in, "Delete the card 'Design card layout'")["board"] is None
