import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

export { expect };

const PASSWORD = "password-1";

// The demo board, with every field that a card can have.
export const demoBoard = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../backend/app/demo_board.json"), "utf-8")
);
for (const card of Object.values<object>(demoBoard.cards)) {
  Object.assign(card, {
    priority: null,
    dueDate: null,
    assignee: null,
    labels: [],
    checklist: [],
  });
}

// Creates an account and logs the page in to it. Returns its username.
export const signUp = async (page: Page) => {
  const username = `user-${randomUUID().slice(0, 8)}`;
  const response = await page.request.post("/api/register", {
    data: { username, password: PASSWORD },
  });
  expect(response.status()).toBe(201);
  return username;
};

export const signIn = async (page: Page, username: string, password = PASSWORD) => {
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await button(page, "Sign in").click();
};

type Board = {
  id: number;
  owner: string;
  url: string;
  // The path of its content in the API.
  content: string;
  save: (board: unknown) => Promise<void>;
};

// Tests run at the same time, so each has its own user, who owns a copy of the
// demo board, which is open when the test starts.
export const test = base.extend<{ board: Board }>({
  board: async ({ page }, provide) => {
    const owner = await signUp(page);
    const created = await page.request.post("/api/boards", { data: { name: "Launch" } });
    const { id } = await created.json();
    const content = `/api/boards/${id}/content`;
    const save = async (board: unknown) => {
      const response = await page.request.put(content, { data: board });
      expect(response.status()).toBe(204);
    };
    await save(demoBoard);
    const url = `/#/boards/${id}`;
    await page.goto(url);
    await expect(column(page, "col-backlog")).toBeVisible();
    await provide({ id, owner, url, content, save });
  },
});

export const columns = (page: Page) => page.locator('[data-testid^="column-"]');
export const column = (page: Page, id: string) => page.getByTestId(`column-${id}`);
export const card = (page: Page, id: string) => page.getByTestId(`card-${id}`);
export const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });

// Makes a change, and waits for it to be saved.
export const save = async (page: Page, change: () => Promise<unknown>) => {
  const saved = page.waitForResponse(
    (response) => response.request().method() === "PUT"
  );
  await change();
  expect((await saved).status()).toBe(204);
};

export const saveAndReload = async (page: Page, change: () => Promise<unknown>) => {
  await save(page, change);
  await page.reload();
  await expect(column(page, "col-backlog")).toBeVisible();
};
