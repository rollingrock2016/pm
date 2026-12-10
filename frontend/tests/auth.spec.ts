import { expect, test, type Page } from "@playwright/test";

const signIn = async (page: Page, password = "password") => {
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
};

const columns = (page: Page) => page.locator('[data-testid^="column-"]');

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("requires login", async ({ page }) => {
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(columns(page)).toHaveCount(0);
});

test("rejects a wrong password", async ({ page }) => {
  await signIn(page, "wrong");
  await expect(page.getByText("Incorrect username or password.")).toBeVisible();
  await expect(columns(page)).toHaveCount(0);
});

test("logs in and stays logged in after a refresh", async ({ page }) => {
  await signIn(page);
  await expect(columns(page)).toHaveCount(5);
  await page.reload();
  await expect(columns(page)).toHaveCount(5);
});

test("logs out and stays logged out after a refresh", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(columns(page)).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Username")).toBeVisible();
  await expect(columns(page)).toHaveCount(0);
});
