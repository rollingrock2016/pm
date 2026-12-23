// Chapter 3: the live walkthroughs. Start times and callouts come from the
// markers recorded in network-trace.json, so they stay in sync after a recapture.
import { LiveScene, type Callout } from "../components/Live";
import { marker, request, requestEnd, type ClipId } from "../trace";
import type { Entry } from "../timeline";

const KICKER = "3 - In the app";

type LiveSpec = {
  id: string;
  name: string;
  clipId: ClipId;
  title: string;
  from: number;
  // Where to stop playing. Defaults to the end of the clip.
  to?: number;
  callouts?: Callout[];
};

const SPECS = (): LiveSpec[] => [
  {
    id: "sign-in",
    name: "Signing in",
    clipId: "01-sign-in",
    title: "Signing in",
    from: 0,
    callouts: [
      { at: request("01-sign-in", "POST", "/api/login") + 0.3, text: "Wrong password: 401, and no cookie" },
      {
        at: request("01-sign-in", "POST", "/api/login", 1) + 0.3,
        text: "Right password: a session cookie, then GET /api/board",
      },
    ],
  },
  {
    id: "add-card",
    name: "Adding a card",
    clipId: "02-add-card",
    title: "Adding a card",
    from: marker("02-add-card", "ready") - 0.5,
    callouts: [
      { at: request("02-add-card", "PUT", "/api/board") + 0.3, text: "One route for every change: the whole board is sent" },
    ],
  },
  {
    id: "edit-card",
    name: "Editing a card",
    clipId: "03-edit-card",
    title: "Editing a card",
    from: marker("03-edit-card", "ready") - 0.5,
    callouts: [
      {
        at: marker("03-edit-card", "Click Edit") + 0.5,
        seconds: 5,
        text: "While editing, the card can't be dragged, so text can be selected",
      },
    ],
  },
  {
    id: "drag-card",
    name: "Dragging a card",
    clipId: "04-drag-card",
    title: "Dragging between columns",
    from: marker("04-drag-card", "ready") - 0.5,
    callouts: [
      {
        at: request("04-drag-card", "PUT", "/api/board") + 0.3,
        seconds: 6,
        text: "dnd-kit handles the drag. The server only sees two changed lists",
      },
    ],
  },
  {
    id: "rename-column",
    name: "Renaming a column",
    clipId: "05-rename-column",
    title: "Renaming a column",
    from: marker("05-rename-column", "ready") - 0.5,
    callouts: [
      { at: marker("05-rename-column", "Typed, not saved"), seconds: 1.5, text: "Typing: no request per keystroke" },
      { at: request("05-rename-column", "PUT", "/api/board") + 0.3, seconds: 6, text: "Titles can change. Ids cannot" },
    ],
  },
  {
    id: "delete-card",
    name: "Deleting a card",
    clipId: "06-delete-card",
    title: "Deleting a card",
    from: marker("06-delete-card", "ready") - 0.5,
    callouts: [
      { at: request("06-delete-card", "PUT", "/api/board") + 0.3, seconds: 5, text: "Only the user can delete. Remember this for the AI" },
    ],
  },
  {
    id: "ai-chat",
    name: "Chatting with the AI",
    clipId: "07-ai-chat",
    title: "Changing the board by chat",
    from: marker("07-ai-chat", "ready") - 0.5,
    to: marker("07-ai-chat", "guardrail"),
    callouts: [
      {
        at: request("07-ai-chat", "POST", "/api/chat"),
        seconds: 2.5,
        text: "Board locked while the AI replies",
      },
      {
        at: requestEnd("07-ai-chat", "POST", "/api/chat") + 0.2,
        seconds: 5,
        text: "The OpenRouter call ran on the server, so the browser never sees it",
      },
    ],
  },
  {
    id: "ai-limits",
    name: "The AI's limits",
    clipId: "07-ai-chat",
    title: "The AI's limits",
    from: marker("07-ai-chat", "guardrail"),
    callouts: [
      {
        at: requestEnd("07-ai-chat", "POST", "/api/chat", 1) + 0.2,
        seconds: 6,
        text: "board: null. There is no delete operation to call",
      },
    ],
  },
  {
    id: "persist-logout",
    name: "Refresh and log out",
    clipId: "08-persist-logout",
    title: "It's all saved",
    from: marker("08-persist-logout", "ready") - 0.3,
    callouts: [
      { at: marker("08-persist-logout", "Refresh") + 0.4, text: "Loaded from SQLite: the AI's changes are still there" },
      {
        at: request("08-persist-logout", "POST", "/api/logout") + 0.3,
        text: "Session deleted on the server, cookie cleared",
      },
    ],
  },
];

export const liveScenes = (clipSeconds: Record<string, number>): Entry[] =>
  SPECS().map((spec) => {
    const play = (spec.to ?? clipSeconds[spec.clipId]) - spec.from;
    return {
      id: spec.id,
      name: spec.name,
      seconds: play,
      node: (
        <LiveScene
          clipId={spec.clipId}
          from={spec.from}
          play={play}
          kicker={KICKER}
          title={spec.title}
          callouts={spec.callouts}
        />
      ),
    };
  });
