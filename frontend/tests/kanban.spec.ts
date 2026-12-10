import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const demoBoard = JSON.parse(
  readFileSync(
    path.resolve(__dirname, "../../backend/app/demo_board.json"),
    "utf-8"
  )
);

const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
const card = (page: Page, id: string) => page.getByTestId(`card-${id}`);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// Makes a change, waits for it to be saved, then reloads the page.
const saveAndReload = async (page: Page, change: () => Promise<unknown>) => {
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PUT"
  );
  await change();
  expect((await saved).status()).toBe(204);
  await page.reload();
  await expect(column(page, "col-backlog")).toBeVisible();
};

const dragToColumn = async (page: Page, cardId: string, columnId: string) => {
  const cardBox = await card(page, cardId).boundingBox();
  const columnBox = await column(page, columnId).boundingBox();
  if (!cardBox || !columnBox) {
    throw new Error("Unable to resolve drag coordinates.");
  }
  await page.mouse.move(
    cardBox.x + cardBox.width / 2,
    cardBox.y + cardBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y + 120, {
    steps: 12,
  });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  await page.request.post("/api/login", {
    data: { username: "user", password: "password" },
  });
  await page.request.put("/api/board", { data: demoBoard });
  await page.goto("/");
  await expect(column(page, "col-backlog")).toBeVisible();
});

test("loads the kanban board without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.reload();

  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(8);
  expect(errors).toEqual([]);
});

test("adds a card", async ({ page }) => {
  const backlog = column(page, "col-backlog");
  await saveAndReload(page, async () => {
    await backlog.getByRole("button", { name: "Add a card" }).click();
    await backlog.getByPlaceholder("Card title").fill("Playwright card");
    await backlog.getByPlaceholder("Details").fill("Added via e2e.");
    await backlog.getByRole("button", { name: "Add card", exact: true }).click();
  });
  await expect(backlog.getByText("Playwright card")).toBeVisible();
  await expect(backlog.getByText("Added via e2e.")).toBeVisible();
});

test("removes a card", async ({ page }) => {
  await saveAndReload(page, () =>
    button(page, "Delete Align roadmap themes").click()
  );
  await expect(card(page, "card-1")).toHaveCount(0);
  await expect(page.locator('[data-testid^="card-"]')).toHaveCount(7);
});

test("edits a card", async ({ page }) => {
  await saveAndReload(page, async () => {
    await button(page, "Edit Align roadmap themes").click();
    await page.getByLabel("Card title").fill("Edited title");
    await page.getByLabel("Details").fill("Edited details");
    await button(page, "Save").click();
  });
  await expect(card(page, "card-1").getByText("Edited title")).toBeVisible();
  await expect(card(page, "card-1").getByText("Edited details")).toBeVisible();
});

test("does not drag a card while it is being edited", async ({ page }) => {
  await button(page, "Edit Align roadmap themes").click();
  await dragToColumn(page, "card-1", "col-review");
  await expect(
    column(page, "col-backlog").getByLabel("Card title")
  ).toHaveValue("Align roadmap themes");
});

test("renames a column", async ({ page }) => {
  const title = column(page, "col-backlog").getByLabel("Column title");
  await saveAndReload(page, async () => {
    await title.fill("Ideas");
    await title.press("Enter");
  });
  await expect(title).toHaveValue("Ideas");
  await expect(page.locator("header").getByText("Ideas")).toBeVisible();
});

test("moves a card between columns", async ({ page }) => {
  await saveAndReload(page, () => dragToColumn(page, "card-1", "col-review"));
  await expect(
    column(page, "col-review").getByTestId("card-card-1")
  ).toBeVisible();
  await expect(
    column(page, "col-backlog").getByTestId("card-card-1")
  ).toHaveCount(0);
});

test("keeps changes after logging out and in", async ({ page }) => {
  await button(page, "Delete Align roadmap themes").click();
  await button(page, "Log out").click();
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("password");
  await button(page, "Sign in").click();

  await expect(card(page, "card-2")).toBeVisible();
  await expect(card(page, "card-1")).toHaveCount(0);
});

test("undoes a change that cannot be saved", async ({ page }) => {
  await page.route("**/api/board", (route) =>
    route.request().method() === "PUT" ? route.abort() : route.continue()
  );
  await button(page, "Delete Align roadmap themes").click();
  await expect(page.getByText("could not be saved")).toBeVisible();
  await expect(card(page, "card-1")).toBeVisible();
});

test("returns to the login form when the session expires", async ({ page }) => {
  await page.context().clearCookies();
  await button(page, "Delete Align roadmap themes").click();
  await expect(page.getByLabel("Username")).toBeVisible();
});
