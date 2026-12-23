// Chapter 4: the codebase and its rules.
import type React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { Appear, Cards, Code, Note } from "../components/Blocks";
import { SceneFrame } from "../components/Frame";
import { C, enter, MONO } from "../theme";

const KICKER = "4 - Recap";

export const FolderMap: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The map"
  >
    <div style={{ display: "flex", gap: 48 }}>
      <div style={{ width: 1100 }}>
        <Code
          file="pm/"
          fontSize={25}
          highlight={[6, 7, 8, 9, 10, 11, 14]}
          highlightAt={1.7}
          code={`AGENTS.md              Rules for people and AI agents
Dockerfile             Two-stage build
docs/                  PLAN, ARCHITECTURE, DATABASE
scripts/               start and stop, .sh and .ps1
backend/app/
  main.py              Wires routes, serves the website
  auth.py              Login and sessions
  board.py             Board rules, GET and PUT
  chat.py              AI prompt and operations
  ai.py                OpenRouter client
  db.py                All the SQL
frontend/src/
  components/          App, LoginForm, KanbanBoard, ChatSidebar
  lib/                 api.ts, useBoard.ts, kanban.ts`}
        />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
        <Note at={16.8}>
          Read next:
          <div style={{ fontFamily: MONO, color: C.yellow, marginTop: 8 }}>docs/ARCHITECTURE.md</div>
        </Note>
      </div>
    </div>
  </SceneFrame>
);

export const Rules: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The rules in AGENTS.md"
  >
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <Cards
        columns={4}
        at={4.5}
        stagger={1.1}
        highlight={{ index: 3, at: 8.8 }}
        items={[
          { title: "Current", body: "Latest libraries, idiomatic code", color: C.blue },
          { title: "Simple", body: "Never over-engineer. Always simplify", color: C.blue },
          { title: "Concise", body: "Minimal README. No emojis ever", color: C.blue },
          { title: "Root cause", body: "Prove it with evidence, then fix", color: C.yellow },
        ]}
      />
      <Note at={11.2}>
        The AI said it had moved cards, but hadn't. 16 test requests per host showed one host was
        unreliable. The fix: <span style={{ fontFamily: MONO, color: C.yellow }}>OPENROUTER_PROVIDER=meta</span>
      </Note>
    </div>
  </SceneFrame>
);

const ROWS: [string, string, string, string][] = [
  ["See the board", "No", "Own board", "Chatting user's"],
  ["Create, edit, move cards", "No", "Yes", "Yes"],
  ["Delete cards", "No", "Yes", "No"],
  ["Rename columns", "No", "Yes", "No"],
  ["Reorder within a column", "No", "Yes", "No"],
];

const Matrix: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cell = (value: string) => (value === "No" ? C.red : C.green);
  return (
    <div style={{ fontSize: 34 }}>
      <div style={{ display: "grid", gridTemplateColumns: "620px 300px 300px 300px", color: C.gray }}>
        <div />
        <div>Logged out</div>
        <div>User</div>
        <div style={{ color: C.purpleLight, fontWeight: 700 }}>AI</div>
      </div>
      {ROWS.map((row, i) => {
        const shown = enter(frame, (0.8 + i * 0.9) * fps, 12);
        return (
          <div
            key={row[0]}
            style={{
              display: "grid",
              gridTemplateColumns: "620px 300px 300px 300px",
              padding: "18px 0",
              borderTop: `2px solid ${C.border}`,
              opacity: shown,
              translate: `${(1 - shown) * 30}px 0px`,
            }}
          >
            <div style={{ fontWeight: 600 }}>{row[0]}</div>
            {row.slice(1).map((value, j) => (
              <div key={j} style={{ color: cell(value), fontWeight: j === 2 ? 800 : 500 }}>
                {value}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
};

export const Permissions: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="Who can do what"
  >
    <Matrix />
  </SceneFrame>
);

const TESTS = [
  { name: "Vitest", at: 3.3, count: 57, note: "Components, 96% line coverage", color: C.blue },
  { name: "pytest", at: 4.7, count: 87, note: "Routes, rules, database, with a fake AI", color: C.purpleLight },
  { name: "Playwright", at: 6.8, count: 21, note: "The whole app, in a throwaway container", color: C.green },
  { name: "Live AI", at: 11.4, count: 6, note: "The real model, run by hand", color: C.yellow },
];

const Bars: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
      {TESTS.map((test) => {
        const grow = enter(frame, (test.at + 0.2) * fps, 24);
        return (
          <Appear key={test.name} at={test.at}>
            <div style={{ display: "flex", alignItems: "center", gap: 30 }}>
              <div style={{ width: 240, fontSize: 38, fontWeight: 800 }}>{test.name}</div>
              <div
                style={{
                  width: (test.count / 87) * 820 * grow,
                  height: 64,
                  background: test.color,
                  borderRadius: 10,
                }}
              />
              <div style={{ fontSize: 40, fontWeight: 800, fontFamily: MONO }}>
                {Math.round(test.count * grow)}
              </div>
              <div style={{ fontSize: 28, color: C.muted }}>{test.note}</div>
            </div>
          </Appear>
        );
      })}
    </div>
  );
};

export const Testing: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="How it's tested"
  >
    <Bars />
  </SceneFrame>
);

export const Outro: React.FC = () => (
  <SceneFrame
    kicker="Try it"
    title="Run it, read it, change it"
  >
    <div style={{ display: "flex", gap: 40 }}>
      <Code file="Windows" fontSize={34} highlightAt={1e6} code={"scripts\\start.ps1"} />
      <Code file="Mac and Linux" at={0.8} fontSize={34} highlightAt={1e6} code={"bash scripts/start.sh"} />
      <Code file="Then open" at={1.6} fontSize={34} highlightAt={1e6} code={"http://localhost:8000\nuser / password"} />
    </div>
  </SceneFrame>
);
