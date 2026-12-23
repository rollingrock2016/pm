import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page, type Route } from "@playwright/test";

const demoBoard = JSON.parse(
  readFileSync(
    path.resolve(__dirname, "../../backend/app/demo_board.json"),
    "utf-8"
  )
);

const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);

// Replaces the AI with a fake.
const mockChat = (page: Page, handle: (route: Route) => Promise<void>) =>
  page.route("**/api/chat", handle);

const ask = async (page: Page, message: string) => {
  await page.getByLabel("Message").fill(message);
  await page.getByLabel("Message").press("Enter");
};

test.beforeEach(async ({ page }) => {
  await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  await page.request.put("/api/board", { data: demoBoard });
  await page.goto("/");
  await page.getByRole("button", { name: "Ask AI" }).click();
});

test("chats, and sends the conversation each time", async ({ page }) => {
  const requests: unknown[] = [];
  await mockChat(page, async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ json: { reply: `Reply ${requests.length}`, board: null } });
  });

  await ask(page, "One");
  await expect(page.getByText("Reply 1")).toBeVisible();
  await ask(page, "Two");
  await expect(page.getByText("Reply 2")).toBeVisible();

  expect(requests).toEqual([
    { message: "One", history: [] },
    {
      message: "Two",
      history: [
        { role: "user", content: "One" },
        { role: "assistant", content: "Reply 1" },
      ],
    },
  ]);

  await page.reload();
  await page.getByRole("button", { name: "Ask AI" }).click();
  await expect(page.getByText("Reply 1")).toHaveCount(0);
});

test("locks the board while waiting, then shows the AI's changes", async ({ page }) => {
  const board = structuredClone(demoBoard);
  board.columns[0].cardIds = ["card-2"];
  board.columns[3].cardIds = ["card-6", "card-1"];
  board.cards["card-1"].title = "Changed by AI";

  const { promise: released, resolve: release } = Promise.withResolvers<void>();
  await mockChat(page, async (route) => {
    await released;
    await route.fulfill({ json: { reply: "Moved it.", board } });
  });

  await ask(page, "Move it");
  await expect(page.getByText("Thinking...")).toBeVisible();
  await expect(page.getByTestId("board")).toHaveAttribute("inert");
  release();

  await expect(page.getByText("Moved it.")).toBeVisible();
  await expect(column(page, "col-review").getByText("Changed by AI")).toBeVisible();
  await expect(column(page, "col-backlog").getByTestId("card-card-1")).toHaveCount(0);
  await expect(page.getByTestId("board")).not.toHaveAttribute("inert");
});

test("closes an open edit form when the AI changes that card", async ({ page }) => {
  const board = structuredClone(demoBoard);
  board.cards["card-1"].title = "Changed by AI";
  await mockChat(page, (route) =>
    route.fulfill({ json: { reply: "Renamed it.", board } })
  );

  await page.getByRole("button", { name: "Edit Align roadmap themes", exact: true }).click();
  await ask(page, "Rename it");
  await expect(page.getByText("Renamed it.")).toBeVisible();
  await expect(page.getByLabel("Card title")).toHaveCount(0);
  await expect(page.getByTestId("card-card-1").getByText("Changed by AI")).toBeVisible();
});

test("saves a change before asking the AI", async ({ page }) => {
  const order: string[] = [];
  await page.route("**/api/board", async (route) => {
    const response = await route.fetch();
    order.push("saved");
    await route.fulfill({ response });
  });
  await mockChat(page, async (route) => {
    order.push("asked");
    await route.fulfill({ json: { reply: "Hi.", board: null } });
  });

  await column(page, "col-backlog").getByLabel("Column title").fill("Ideas");
  await ask(page, "Hello");
  await expect(page.getByText("Hi.")).toBeVisible();
  expect(order).toEqual(["saved", "asked"]);
});

test("shows an error from the AI", async ({ page }) => {
  await mockChat(page, (route) =>
    route.fulfill({ status: 502, json: { detail: "The AI is busy." } })
  );
  await ask(page, "Hello");
  await expect(page.getByText("The AI is busy.")).toBeVisible();
  await expect(page.getByLabel("Message")).toHaveValue("Hello");
});

test("returns to the login form when the session expires", async ({ page }) => {
  await page.context().clearCookies();
  await ask(page, "Hello");
  await expect(page.getByLabel("Username")).toBeVisible();
});

for (const size of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test(`the board can be used with the chat open at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    for (const title of ["Close onboarding sprint", "Align roadmap themes"]) {
      await page.getByRole("button", { name: `Edit ${title}`, exact: true }).click();
      await page.getByRole("button", { name: "Cancel" }).click();
    }
    await expect(page.getByLabel("Message")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(size.width);
  });
}
