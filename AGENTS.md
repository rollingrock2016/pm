# The Project Management web app

## Business Requirements

This project is building a Project Management App. Key features:
- A user can sign up and sign in, and admins can manage users
- A user can have several Kanban boards, each representing a project, and share them with editors and viewers
- Cards have a priority, due date, assignee, labels, checklist, and comments, and can be searched and filtered
- Each board has an activity log
- The Kanban board has fixed columns that can be renamed
- The cards on the Kanban board can be moved with drag and drop, and edited
- There is an AI chat feature in a sidebar; the AI is able to create / edit / move one or more cards

## Limitations

A new database starts with an admin, 'user', whose password is 'password'.

This runs locally (in a docker container), and only this machine can reach it.

## Technical Decisions

- NextJS frontend
- Python FastAPI backend, including serving the static NextJS site at /
- Everything packaged into a Docker container
- Use "uv" as the package manager for python in the Docker container
- Use OpenRouter for the AI calls. An OPENROUTER_API_KEY is in .env in the project root
- Read the AI model from OPENROUTER_MODEL in .env, so it can be changed without code edits. It is currently `nvidia/nemotron-3.5-super-vl:free`
- Use SQLLite local database for the database, creating a new db if it doesn't exist
- Start and Stop server scripts for Mac, PC, Linux in scripts/

## Status

The MVP and the features beyond it are complete: every part of docs/PLAN.md is done. docs/ARCHITECTURE.md explains how it works, and docs/code_review.md lists the open improvements.

## Color Scheme

- Accent Yellow: `#ecad0a` - accent lines, highlights
- Blue Primary: `#209dd7` - links, key sections
- Purple Secondary: `#753991` - submit buttons, important actions
- Dark Navy: `#032147` - main headings
- Gray Text: `#888888` - supporting text, labels

## Coding standards

1. Use latest versions of libraries and idiomatic approaches as of today
2. Keep it simple - NEVER over-engineer, ALWAYS simplify, NO unnecessary defensive programming. No extra features - focus on simplicity.
3. Be concise. Keep README minimal. IMPORTANT: no emojis ever
4. When hitting issues, always identify root cause before trying a fix. Do not guess. Prove with evidence, then fix the root cause.

## Working documentation

All documents for planning and executing this project will be in the docs/ directory.
Please review the docs/PLAN.md document before proceeding.

Maintain docs/ARCHITECTURE.md. After each phase, update it to explain the end-to-end flow, the data model, the roles and approval rules, and why each decision was made.
