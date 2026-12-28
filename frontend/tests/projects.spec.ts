import {
  button,
  card,
  column,
  columns,
  demoBoard,
  expect,
  save,
  saveAndReload,
  signUp,
  test,
} from "./helpers";

test("creates, renames, and deletes boards", async ({ page }) => {
  await signUp(page);
  await page.goto("/");
  await page.getByLabel("New board name").fill("First");
  await button(page, "Create board").click();
  await expect(columns(page)).toHaveCount(5);

  const name = page.getByLabel("Board name");
  await name.fill("Renamed");
  await name.press("Enter");
  // The dashboard shows it, so it was saved.
  await page.getByRole("link", { name: "Boards" }).click();
  await expect(page.getByRole("link", { name: "Renamed" })).toBeVisible();

  await page.getByLabel("New board name").fill("Second");
  await button(page, "Create board").click();
  await expect(name).toHaveValue("Second");
  await page.getByRole("link", { name: "Boards" }).click();
  await expect(page.locator('[data-testid^="board-"]')).toHaveCount(2);

  page.on("dialog", (confirm) => confirm.accept());
  await button(page, "Delete Renamed").click();
  await expect(page.getByRole("link", { name: "Renamed" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Second" })).toBeVisible();
});

test("fills in a card, then finds it", async ({ page, board }) => {
  await saveAndReload(page, async () => {
    await button(page, "Edit Align roadmap themes").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Priority").selectOption("High");
    await dialog.getByLabel("Due date").fill("2020-01-31");
    await dialog.getByLabel("Assignee").selectOption(board.owner);
    await dialog.getByLabel("Labels").fill("Strategy, Q1");
    await dialog.getByLabel("Add a step").fill("Draft");
    await dialog.getByLabel("Add a step").press("Enter");
    await dialog.getByLabel("Done: Draft").check();
    await button(dialog, "Save").click();
    await expect(dialog).toHaveCount(0);
  });
  for (const text of ["High", "Overdue Jan 31, 2020", "Strategy", "1/1 steps", board.owner]) {
    await expect(card(page, "card-1").getByText(text, { exact: true })).toBeVisible();
  }

  const cards = page.locator('[data-testid^="card-"]');
  await page.getByLabel("Filter by label").selectOption("Strategy");
  await expect(cards).toHaveCount(1);
  await page.getByLabel("Overdue").check();
  await expect(cards).toHaveCount(1);
  await page.getByLabel("Search cards").fill("no such card");
  await expect(cards).toHaveCount(0);
  await button(page, "Clear filters").click();
  await expect(cards).toHaveCount(8);

  await page.getByRole("link", { name: "Boards" }).click();
  await expect(page.getByTestId(`board-${board.id}`).getByText("1 overdue")).toBeVisible();
  await page.getByRole("link", { name: "Align roadmap themes" }).click();
  await expect(columns(page)).toHaveCount(5);
});

test("shares a board, with a viewer who becomes an editor", async ({
  page,
  board,
  browser,
}) => {
  const other = await (await browser.newContext()).newPage();
  const username = await signUp(other);
  await other.goto(board.url);
  await expect(other.getByText("Could not load this board")).toBeVisible();

  await button(page, "Members (1)").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Username to add").fill(username);
  await dialog.getByLabel("Role", { exact: true }).selectOption("Can view");
  await button(dialog, "Add").click();
  await expect(dialog.getByTestId(`member-${username}`)).toBeVisible();

  await other.reload();
  await expect(other.getByText("You can view this board")).toBeVisible();
  await expect(button(other, "Edit Align roadmap themes")).toHaveCount(0);
  await expect(button(other, "Ask AI")).toHaveCount(0);

  await dialog.getByLabel(`Role of ${username}`).selectOption("Can edit");
  await other.reload();
  await expect(async () => {
    await other.reload();
    await expect(button(other, "Edit Align roadmap themes")).toBeVisible();
  }).toPass();
  await button(dialog, "Close").click();

  // Each comments, and sees the other's change arrive.
  await save(other, () => button(other, "Delete Gather customer signals").click());
  await expect(card(page, "card-2")).toHaveCount(0, { timeout: 20_000 });
  await button(other, "Edit Align roadmap themes").click();
  await other.getByLabel("Add a comment").fill("Looks good");
  await button(other, "Comment").click();
  await expect(other.getByText("No comments yet.")).toHaveCount(0);

  await button(page, "Edit Align roadmap themes").click();
  await expect(page.getByRole("dialog").getByText("Looks good")).toBeVisible();
  await button(page, "Cancel").click();

  await button(page, "Activity").click();
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toContainText(
    `${username} deleted "Gather customer signals"`
  );
});

test("merges an edit with a change that someone else made to the card", async ({
  page,
  board,
}) => {
  await button(page, "Edit Align roadmap themes").click();
  const changed = structuredClone(demoBoard);
  changed.cards["card-1"].title = "Their title";
  await board.save(changed);

  await page.getByRole("dialog").getByLabel("Priority").selectOption("Low");
  await button(page, "Save").click();
  await expect(card(page, "card-1").getByText("Low")).toBeVisible();
  await expect(card(page, "card-1").getByText("Their title")).toBeVisible();
  await expect(page.getByText("could not be saved")).toHaveCount(0);
});

test("moves a card with the rest of the board filtered out", async ({ page, board }) => {
  expect(board.id).toBeGreaterThan(0);
  await page.getByLabel("Search cards").fill("Align roadmap themes");
  await expect(card(page, "card-2")).toHaveCount(0);
  const target = (await column(page, "col-done").boundingBox())!;
  const source = (await card(page, "card-1").boundingBox())!;
  await saveAndReload(page, async () => {
    await page.mouse.move(source.x + 40, source.y + 20);
    await page.mouse.down();
    await page.mouse.move(target.x + 60, target.y + 150, { steps: 12 });
    await page.mouse.up();
  });
  await expect(column(page, "col-done").getByTestId("card-card-1")).toBeVisible();
  await expect(column(page, "col-done").getByText("3 cards")).toBeVisible();
});

test("the dashboard and card window fit a small screen", async ({ page, board }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(390);
  await button(page, "Edit Align roadmap themes").click();
  await fits();
  await button(page, "Cancel").click();
  await page.getByRole("link", { name: "Boards" }).click();
  await expect(page.getByTestId(`board-${board.id}`)).toBeVisible();
  await fits();
});
