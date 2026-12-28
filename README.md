# Kanban Studio

A project management app: Kanban boards you can share, with an AI assistant that can create, edit and move cards.

You need Docker, and a free [OpenRouter](https://openrouter.ai) API key for the AI chat.

1. Copy `.env.example` to `.env`, and add your key.
2. Start the app with `scripts\start.ps1` on Windows, or `bash scripts/start.sh` on Mac and Linux.
3. Open http://localhost:8000 and log in with `user` and `password`, or create an account. `user` is an admin, so change its password if others can use this computer.

To stop it, run `scripts\stop.ps1` or `bash scripts/stop.sh`. Your boards are kept.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it works, and how to run the tests.
