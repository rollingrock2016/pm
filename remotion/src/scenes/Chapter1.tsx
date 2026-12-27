// Chapter 1: the tech stack.
import type React from "react";
import { Cards, Checklist, Code, Note, Tags } from "../components/Blocks";
import { SceneFrame } from "../components/Frame";
import { C, MONO } from "../theme";

const KICKER = "1 - The tech stack";

export const Requirements: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="What the app must do"
  >
    <div style={{ display: "flex", gap: 80 }}>
      <div style={{ flex: 1 }}>
        <Checklist
          at={1.9}
          stagger={1.2}
          items={[
            "Sign in",
            "See a Kanban board",
            "Rename the fixed columns",
            "Drag and drop, and edit, cards",
            "AI chat that creates, edits and moves cards",
          ]}
        />
      </div>
      <div style={{ width: 520, display: "flex", flexDirection: "column", gap: 24 }}>
        <div style={{ fontSize: 28, color: C.gray, letterSpacing: 2 }}>MVP LIMITS</div>
        <Tags
          at={9.4}
          stagger={0.6}
          items={[
            { text: "One hardcoded login", color: C.yellow },
            { text: "One board per user", color: C.yellow },
            { text: "Runs locally in Docker", color: C.yellow },
          ]}
        />
      </div>
    </div>
  </SceneFrame>
);

export const Languages: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="Six languages, one job each"
  >
    <Cards
      columns={3}
      at={2.6}
      stagger={1.2}
      highlight={{ index: 5, at: 10.1 }}
      items={[
        { title: "TypeScript", meta: "6.0", body: "The website. Types catch mistakes before the code runs", color: C.blue },
        { title: "TSX and CSS", body: "What the page shows, and how it looks", color: C.blue },
        { title: "Python", meta: "3.14", body: "The server", color: C.purpleLight },
        { title: "SQL", body: "Reading and writing the database", color: C.yellow },
        { title: "Bash, PowerShell", body: "Start and stop scripts for Mac, Linux and Windows", color: C.gray },
        { title: "JSON", body: "The common language: boards, API messages, AI replies", color: C.green },
      ]}
    />
  </SceneFrame>
);

export const Frontend: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The website"
  >
    <div style={{ display: "flex", gap: 48 }}>
      <div style={{ flex: 1 }}>
        <Cards
          columns={2}
          stagger={0.7}
          items={[
            { title: "Next.js", meta: "16.5", body: "Builds the site into static files", color: C.blue },
            { title: "React", meta: "19.3", body: "Components that redraw when data changes", color: C.blue },
            { title: "Tailwind CSS", meta: "4.3", body: "Styles from short class names", color: C.blue },
            { title: "dnd-kit", meta: "6.3", body: "Drag and drop", color: C.blue },
          ]}
        />
      </div>
      <div style={{ width: 640, display: "flex", flexDirection: "column", gap: 28 }}>
        <Code
          file="frontend/next.config.ts"
          fontSize={23}
          at={5.5}
          highlightAt={6.7}
          highlight={[4]}
          code={`import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
};`}
        />
        <Note at={11.7}>
          <span style={{ fontFamily: MONO, color: C.yellow }}>frontend/out/</span> holds plain
          HTML, JS and CSS. No Node server at run time.
        </Note>
      </div>
    </div>
  </SceneFrame>
);

export const Backend: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The server"
  >
    <div style={{ display: "flex", gap: 48 }}>
      <div style={{ width: 760 }}>
        <Cards
          columns={2}
          stagger={0.6}
          items={[
            { title: "FastAPI", meta: "0.169", body: "Sends each request to the right function", color: C.purpleLight },
            { title: "Uvicorn", meta: "0.58", body: "The web server that runs FastAPI", color: C.purpleLight },
            { title: "Pydantic", meta: "2.14", body: "Checks the shape of data, and AI replies", color: C.purpleLight },
            { title: "uv", body: "Installs Python and its libraries", color: C.purpleLight },
          ]}
        />
      </div>
      <div style={{ flex: 1 }}>
        <Code
          file="backend/app/main.py"
          at={3}
          highlightAt={10.5}
          highlight={[5]}
          fontSize={24}
          code={`app = FastAPI(title="Project Management MVP", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(board.router)
app.include_router(chat.router)
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True, check_dir=False))`}
        />
      </div>
    </div>
  </SceneFrame>
);

export const DataAndAI: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="Data and AI"
  >
    <div style={{ display: "flex", gap: 48 }}>
      <div style={{ flex: 1 }}>
        <Cards
          columns={1}
          items={[
            { title: "SQLite", meta: "pm.db", body: "A whole database in one file, built into Python. Two tables: users and boards", color: C.yellow },
          ]}
        />
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 28 }}>
        <Cards
          columns={1}
          at={5.7}
          items={[
            { title: "OpenRouter", body: "One API for many AI models", color: C.green },
          ]}
        />
        <Code
          file=".env (the key is never shown)"
          fontSize={24}
          at={9.4}
          highlightAt={10.4}
          highlight={[2]}
          code={`OPENROUTER_API_KEY=...
OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free`}
        />
      </div>
    </div>
  </SceneFrame>
);

export const Tools: React.FC = () => (
  <SceneFrame
    kicker={KICKER}
    title="The toolbelt"
  >
    <Cards
      columns={3}
      at={2.6}
      stagger={2.2}
      items={[
        { title: "Docker", body: "Runs the same on any computer", color: C.blue },
        { title: "Node 26, npm", body: "Builds the website. Not needed once built", color: C.blue },
        { title: "Vitest", meta: "5.1", body: "Tests components, with a pretend server", color: C.green },
        { title: "pytest", meta: "9.2", body: "Tests routes, rules and the database", color: C.green },
        { title: "Playwright", meta: "1.66", body: "Tests the whole app in a real browser", color: C.green },
        { title: "Claude Code", body: "Built the app from docs/PLAN.md", color: C.purpleLight },
      ]}
    />
  </SceneFrame>
);
