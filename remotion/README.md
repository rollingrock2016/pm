# Tutorial video

An explainer video of how Kanban Studio works, made with Remotion. The storyboard is [docs/TUTORIAL_SCRIPT.md](../docs/TUTORIAL_SCRIPT.md).

| Command | What it does |
| --- | --- |
| `npm ci` | Install, then `npx playwright install chromium` once |
| `npm run capture` | Record the live clips into `public/clips/` and the API calls into `public/network-trace.json`. Needs Docker and `../.env`. Add clip ids, such as `07-ai-chat 08-persist-logout`, to record only those |
| `npm run voice` | Speak each scene's narration from `src/narration.json` into `public/voice/`, with Microsoft Edge's neural voices. Needs uv and internet access. Add scene ids to redo only those |
| `npm run dev` | Preview in Remotion Studio |
| `npm run lint` | ESLint and type check |
| `npx remotion render Tutorial` | Render to `out/Tutorial.mp4` |

The Remotion skills for AI agents are not in Git. To restore them, run `npx skills install --copy -a claude-code` in the project root.

The capture runs the app in a throwaway container on port 8002, so the real board is never touched. It uses the real AI, and fails if the AI does not make the expected changes; run that clip again if so.

After changing a narration, run `npm run voice <id>`. If the change moves a phrase that an animation is timed to, adjust that animation's time in `src/scenes/`.

The voice service sometimes closes the connection when requests come quickly. The script spaces requests out and retries after a pause.

Remotion needs a company license for some organisations. See the [license terms](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).
