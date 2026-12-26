# Kanban Studio

A project management app: a Kanban board with an AI assistant that can create, edit and move cards.

You need Docker, and a free [OpenRouter](https://openrouter.ai) API key for the AI chat.

1. Copy `.env.example` to `.env`, and add your key.
2. Start the app with `scripts\start.ps1` on Windows, or `bash scripts/start.sh` on Mac and Linux.
3. Open http://localhost:8000 and log in with `user` and `password`.

To stop it, run `scripts\stop.ps1` or `bash scripts/stop.sh`. Your board is kept.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it works, and how to run the tests.
