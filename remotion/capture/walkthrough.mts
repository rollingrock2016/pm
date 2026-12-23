// Records the live walkthrough clips and their API calls for the video.
// Runs the app in a throwaway container on port 8002, so the real board is
// never touched. Usage: node capture/walkthrough.mts [clip-id ...]

import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  chromium,
  type Browser,
  type Locator,
  type Page,
  type Request,
} from "playwright";

const ROOT = path.resolve(import.meta.dirname, "../..");
const PUBLIC = path.resolve(import.meta.dirname, "../public");
const TRACE_FILE = path.join(PUBLIC, "network-trace.json");
const BASE_URL = "http://127.0.0.1:8002";
const SIZE = { width: 1920, height: 1080 };
const PAUSE = 1500;

const demoBoard = JSON.parse(
  readFileSync(path.join(ROOT, "backend/app/demo_board.json"), "utf-8")
);

type TraceEvent =
  | {
      t: number;
      type: "request";
      method: string;
      path: string;
      status: number;
      ms: number;
      requestBody: unknown;
      responseBody: unknown;
      setCookie?: string;
    }
  | { t: number; type: "action"; label: string };

// A visible cursor, as headless Chromium draws none.
const CURSOR_SCRIPT = `
window.addEventListener("DOMContentLoaded", () => {
  const cursor = document.createElement("div");
  cursor.style.cssText = "position:fixed;left:0;top:0;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;border:3px solid #fff;background:rgba(32,157,215,0.35);box-shadow:0 0 0 2px rgba(3,33,71,0.6);pointer-events:none;z-index:2147483647;transition:transform 120ms,background 120ms;";
  document.body.appendChild(cursor);
  addEventListener("mousemove", (e) => { cursor.style.left = e.clientX + "px"; cursor.style.top = e.clientY + "px"; }, true);
  addEventListener("mousedown", () => { cursor.style.transform = "scale(0.75)"; cursor.style.background = "rgba(117,57,145,0.8)"; }, true);
  addEventListener("mouseup", () => { cursor.style.transform = ""; cursor.style.background = "rgba(32,157,215,0.35)"; }, true);
});
`;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const parseJson = (text: string | null | undefined) => {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const redactCookie = (value: string) => value.replace(/^session=[^;"]+/, "session=<redacted>");

// One clip: a fresh browser context, recorded to one video.
class Clip {
  page!: Page;
  events: TraceEvent[] = [];
  private started = 0;
  private pending: Promise<void>[] = [];
  private requestTimes = new Map<Request, number>();

  id: string;

  constructor(id: string) {
    this.id = id;
  }

  async open(browser: Browser, { reset, loggedIn }: { reset: boolean; loggedIn: boolean }) {
    const context = await browser.newContext({
      baseURL: BASE_URL,
      viewport: SIZE,
      deviceScaleFactor: 1,
      recordVideo: { dir: path.join(PUBLIC, "clips/raw"), size: SIZE },
    });
    // Runs before the page exists, so it is not in the video. The context's
    // request API shares the page's cookies.
    const response = await context.request.post("/api/login", {
      data: { username: "user", password: "password" },
    });
    if (!response.ok()) throw new Error("Login for setup failed");
    if (reset) {
      const put = await context.request.put("/api/board", { data: demoBoard });
      if (put.status() !== 204) throw new Error("Board reset failed");
    }
    if (!loggedIn) await context.clearCookies();
    await context.addInitScript(CURSOR_SCRIPT);
    this.page = await context.newPage();
    this.started = Date.now();

    this.page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) {
        this.requestTimes.set(request, Date.now());
      }
    });
    this.page.on("requestfinished", (request) => {
      const start = this.requestTimes.get(request);
      if (start !== undefined) this.pending.push(this.record(request, start));
    });
  }

  private async record(request: Request, start: number) {
    const response = await request.response();
    if (!response) return;
    const body = response.status() === 204 ? null : parseJson(await response.text());
    const setCookie = await response.headerValue("set-cookie");
    this.events.push({
      t: (start - this.started) / 1000,
      type: "request",
      method: request.method(),
      path: new URL(request.url()).pathname,
      status: response.status(),
      ms: Math.round(Date.now() - start),
      requestBody: parseJson(request.postData()),
      responseBody: body,
      ...(setCookie ? { setCookie: redactCookie(setCookie) } : {}),
    });
  }

  mark(label: string) {
    this.events.push({ t: (Date.now() - this.started) / 1000, type: "action", label });
  }

  async moveTo(locator: Locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) throw new Error(`No box for ${locator}`);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await this.page.mouse.move(x, y, { steps: 25 });
    return { x, y };
  }

  async click(locator: Locator, label: string) {
    const { x, y } = await this.moveTo(locator);
    await wait(PAUSE);
    this.mark(label);
    await this.page.mouse.click(x, y);
    await wait(PAUSE);
  }

  async type(text: string) {
    await this.page.keyboard.type(text, { delay: 60 });
  }

  async replaceText(locator: Locator, text: string, label: string) {
    await this.click(locator, label);
    await this.page.keyboard.press("ControlOrMeta+A");
    await this.type(text);
  }

  async press(key: string, label: string) {
    await wait(PAUSE);
    this.mark(label);
    await this.page.keyboard.press(key);
    await wait(PAUSE);
  }

  async close() {
    const video = this.page.video()!;
    await this.page.context().close();
    await Promise.all(this.pending);
    this.events.sort((a, b) => a.t - b.t);
    const file = `clips/${this.id}.webm`;
    await video.saveAs(path.join(PUBLIC, file));
    await video.delete();
    return { file, events: this.events };
  }
}

const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

const openBoard = async (clip: Clip) => {
  await clip.page.goto("/");
  await column(clip.page, "col-backlog").waitFor();
  await wait(1000);
  clip.mark("ready");
};

const waitForSave = (page: Page) =>
  page.waitForResponse(
    (response) => response.request().method() === "PUT" && response.url().endsWith("/api/board")
  );

const waitForChat = (page: Page) =>
  page.waitForResponse((response) => response.url().endsWith("/api/chat"), {
    timeout: 130_000,
  });

const expectVisible = async (locator: Locator, what: string) => {
  try {
    await locator.waitFor({ timeout: 5_000 });
  } catch {
    throw new Error(`Expected to see ${what}`);
  }
};

type ClipScript = {
  id: string;
  // Resets the board before recording. Off to keep an earlier clip's changes.
  reset: boolean;
  // Logs in before recording.
  loggedIn: boolean;
  run: (clip: Clip) => Promise<void>;
};

const CLIPS: ClipScript[] = [
  {
    id: "01-sign-in",
    reset: true,
    loggedIn: false,
    run: async (clip) => {
      const { page } = clip;
      await page.goto("/");
      await page.getByLabel("Username").waitFor();
      await wait(1000);
      clip.mark("ready");
      await clip.click(page.getByLabel("Username"), "Click Username");
      await clip.type("user");
      await clip.click(page.getByLabel("Password"), "Click Password");
      await clip.type("wrong");
      await clip.click(page.getByRole("button", { name: "Sign in" }), "Click Sign in");
      await expectVisible(page.getByText("Incorrect username or password."), "the login error");
      await wait(1000);
      await clip.replaceText(page.getByLabel("Password"), "password", "Click Password");
      await clip.click(page.getByRole("button", { name: "Sign in" }), "Click Sign in");
      await column(page, "col-backlog").waitFor();
      await wait(2000);
    },
  },
  {
    id: "02-add-card",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      const backlog = column(page, "col-backlog");
      await clip.click(backlog.getByRole("button", { name: "Add a card" }), "Click Add a card");
      await clip.click(backlog.getByPlaceholder("Card title"), "Click Card title");
      await clip.type("Write launch checklist");
      await clip.click(backlog.getByPlaceholder("Details"), "Click Details");
      await clip.type("Owners, dates and a go/no-go call.");
      const saved = waitForSave(page);
      await clip.click(backlog.getByRole("button", { name: "Add card", exact: true }), "Click Add card");
      await saved;
      await wait(2000);
    },
  },
  {
    id: "03-edit-card",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      await clip.click(button(page, "Edit Align roadmap themes"), "Click Edit");
      await clip.replaceText(page.getByLabel("Card title"), "Align Q3 roadmap themes", "Click Card title");
      const saved = waitForSave(page);
      await clip.click(button(page, "Save"), "Click Save");
      await saved;
      await wait(2000);
    },
  },
  {
    id: "04-drag-card",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      await clip.moveTo(page.getByTestId("card-card-2"));
      await wait(PAUSE);
      clip.mark("Drag Gather customer signals");
      await page.mouse.down();
      const target = await column(page, "col-discovery").boundingBox();
      if (!target) throw new Error("No Discovery column");
      const saved = waitForSave(page);
      await page.mouse.move(target.x + target.width / 2, target.y + 120, { steps: 40 });
      await wait(400);
      clip.mark("Drop on Discovery");
      await page.mouse.up();
      await saved;
      await expectVisible(
        column(page, "col-discovery").getByTestId("card-card-2"),
        "the card in Discovery"
      );
      await wait(PAUSE + 2000);
    },
  },
  {
    id: "05-rename-column",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      await clip.replaceText(
        column(page, "col-backlog").getByLabel("Column title"),
        "Ideas",
        "Click Column title"
      );
      clip.mark("Typed, not saved");
      const saved = waitForSave(page);
      await clip.press("Enter", "Press Enter");
      await saved;
      await wait(2000);
    },
  },
  {
    id: "06-delete-card",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      await clip.moveTo(page.getByTestId("card-card-7"));
      await wait(PAUSE);
      const saved = waitForSave(page);
      await clip.click(button(page, "Delete Ship marketing page"), "Click Delete");
      await saved;
      await wait(2000);
    },
  },
  {
    // Scenes 3.8 and 3.9: one context, so the chat history carries over.
    id: "07-ai-chat",
    reset: true,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      await clip.click(page.getByRole("button", { name: "Ask AI" }), "Click Ask AI");
      await clip.click(page.getByLabel("Message"), "Click Message");
      await clip.type(
        "Add a card called Book venue to Backlog, and move Gather customer signals to Discovery."
      );
      let replied = waitForChat(page);
      await clip.press("Enter", "Send message");
      await expectVisible(page.getByText("Thinking..."), "Thinking...");
      if ((await page.getByTestId("board").getAttribute("inert")) === null) {
        throw new Error("The board was not locked while waiting");
      }
      if ((await replied).status() !== 200) throw new Error("The AI call failed");
      await expectVisible(
        column(page, "col-backlog").getByText("Book venue"),
        "Book venue in Backlog"
      );
      await expectVisible(
        column(page, "col-discovery").getByTestId("card-card-2"),
        "Gather customer signals in Discovery"
      );
      await wait(3000);

      clip.mark("guardrail");
      await clip.click(page.getByLabel("Message"), "Click Message");
      await clip.type("Please delete the Close onboarding sprint card.");
      replied = waitForChat(page);
      await clip.press("Enter", "Send message");
      const response = await replied;
      if (response.status() !== 200 || (await response.json()).board !== null) {
        throw new Error("Expected the AI to decline, with no board change");
      }
      await expectVisible(page.getByTestId("card-card-8"), "Close onboarding sprint");
      await wait(3000);
    },
  },
  {
    // Scene 3.10: keeps the board from 07-ai-chat.
    id: "08-persist-logout",
    reset: false,
    loggedIn: true,
    run: async (clip) => {
      const { page } = clip;
      await openBoard(clip);
      clip.mark("Refresh");
      await page.reload();
      await column(page, "col-backlog").waitFor();
      await expectVisible(column(page, "col-backlog").getByText("Book venue"), "Book venue");
      await clip.moveTo(column(page, "col-backlog").getByText("Book venue"));
      await wait(2000);
      await clip.click(button(page, "Log out"), "Click Log out");
      await page.getByLabel("Username").waitFor();
      await wait(1000);
      clip.mark("Refresh");
      await page.reload();
      await page.getByLabel("Username").waitFor();
      await wait(2000);
    },
  },
];

const run = (command: string) =>
  execSync(command, { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] });

const startApp = async () => {
  run("docker build --quiet -t pm .");
  run("docker rm -f pm-capture");
  run("docker run -d --name pm-capture -p 127.0.0.1:8002:8000 --env-file .env pm");
  const deadline = Date.now() + 30_000;
  while (!(await fetch(`${BASE_URL}/api/health`).then((r) => r.ok, () => false))) {
    if (Date.now() > deadline) throw new Error("pm-capture did not start");
    await wait(250);
  }
};

const main = async () => {
  const only = process.argv.slice(2);
  const scripts = only.length ? CLIPS.filter((c) => only.includes(c.id)) : CLIPS;
  if (only.length && scripts.length !== only.length) {
    throw new Error(`Unknown clip. Choose from: ${CLIPS.map((c) => c.id).join(", ")}`);
  }

  mkdirSync(path.join(PUBLIC, "clips"), { recursive: true });
  const trace = existsSync(TRACE_FILE)
    ? JSON.parse(readFileSync(TRACE_FILE, "utf-8"))
    : { baseUrl: BASE_URL, clips: {} };

  // A recapture of only 08 would start from a reset board, without the AI's cards.
  if (only.length && only.includes("08-persist-logout") && !only.includes("07-ai-chat")) {
    throw new Error("08-persist-logout needs 07-ai-chat recorded in the same run");
  }

  await startApp();
  const browser = await chromium.launch();
  try {
    for (const script of scripts) {
      console.log(`Recording ${script.id}`);
      const clip = new Clip(script.id);
      await clip.open(browser, script);
      await script.run(clip);
      trace.clips[script.id] = await clip.close();
      writeFileSync(TRACE_FILE, JSON.stringify(trace, null, 2) + "\n");
    }
  } finally {
    await browser.close();
    rmSync(path.join(PUBLIC, "clips/raw"), { recursive: true, force: true });
    run("docker rm -f pm-capture");
  }
};

await main();
