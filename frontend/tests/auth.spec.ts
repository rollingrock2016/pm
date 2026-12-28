import { button, columns, expect, signIn, signUp, test } from "./helpers";

test("signs in as the demo user, and opens the demo board", async ({ page }) => {
  await page.goto("/");
  await expect(columns(page)).toHaveCount(0);
  await signIn(page, "user", "password");
  await page.getByRole("link", { name: "Demo project" }).click();
  await expect(columns(page)).toHaveCount(5);
  await page.reload();
  await expect(columns(page)).toHaveCount(5);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Boards" })).toBeVisible();
});

test("rejects a wrong password", async ({ page }) => {
  await page.goto("/");
  await signIn(page, "user", "wrong");
  await expect(page.getByText("Incorrect username or password.")).toBeVisible();
});

test("creates an account, changes its password, and logs out", async ({ page }) => {
  const username = `new-${Date.now()}`;
  await page.goto("/");
  await button(page, "I need an account").click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("short");
  await button(page, "Create account").click();
  // Refused by the browser.
  await expect(page.getByRole("heading", { name: "Boards" })).toHaveCount(0);
  await page.getByLabel("Password").fill("password-1");
  await button(page, "Create account").click();
  await expect(page.getByText("You have no boards yet")).toBeVisible();

  await page.getByRole("link", { name: `Account of ${username}` }).click();
  await page.getByLabel("Current password").fill("password-1");
  await page.getByLabel("New password").fill("password-2");
  await button(page, "Change password").click();
  await expect(page.getByRole("status")).toContainText("Your password is changed");

  await button(page, "Log out").click();
  await expect(page.getByLabel("Username")).toBeVisible();
  await page.reload();
  await signIn(page, username, "password-1");
  await expect(page.getByText("Incorrect username or password.")).toBeVisible();
  await signIn(page, username, "password-2");
  await expect(page.getByRole("heading", { name: "Boards" })).toBeVisible();
});

test("lets an admin manage users", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  const username = await signUp(other);
  await other.goto("/");
  await expect(other.getByRole("link", { name: "Users" })).toHaveCount(0);

  await page.goto("/");
  await signIn(page, "user", "password");
  await page.getByRole("link", { name: "Users" }).click();
  const row = page.getByTestId(`user-${username}`);

  await button(row, "Reset password").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("New password").fill("password-2");
  await button(dialog, "Reset password").click();
  await expect(dialog).toHaveCount(0);
  await other.reload();
  await signIn(other, username, "password-2");
  await expect(other.getByRole("heading", { name: "Boards" })).toBeVisible();

  await button(row, "Make admin").click();
  await expect(row.getByText("Admin", { exact: true })).toBeVisible();
  await other.reload();
  await expect(other.getByRole("link", { name: "Users" })).toBeVisible();

  page.on("dialog", (confirm) => confirm.accept());
  await button(row, "Delete").click();
  await expect(row).toHaveCount(0);
  await other.reload();
  await expect(other.getByLabel("Username")).toBeVisible();
});
