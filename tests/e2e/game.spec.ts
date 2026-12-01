import { expect, test, type Page } from "@playwright/test";

const cell = (page: Page, r: number, c: number) =>
  page.getByRole("button", { name: new RegExp(`^row ${r}, column ${c},`) });
const cells = (page: Page, mark: "O" | "X" | "empty") => page.getByRole("button", { name: new RegExp(`, ${mark}$`) });
/** one tally on the scoreboard, by its label: "O", "X", "you", "computer", "ties" */
const tally = (page: Page, label: string) =>
  page
    .locator('dl[aria-label="score"] > div')
    .filter({ has: page.getByText(label, { exact: true }) })
    .locator("dd");
const status = (page: Page) => page.getByRole("status");

async function opponent(page: Page, name: "two players" | "easy computer" | "unbeatable computer") {
  await page.getByRole("group", { name: "opponent" }).getByRole("button", { name }).click();
}

async function playToAWin(page: Page) {
  for (const [r, c] of [
    [1, 1],
    [2, 1],
    [1, 2],
    [2, 2],
    [1, 3],
  ])
    await cell(page, r, c).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("a game played to a win, scored, and started again", async ({ page }) => {
  await page.getByRole("button", { name: "start" }).click();
  await playToAWin(page);
  await expect(status(page)).toHaveText("O wins");
  await expect(tally(page, "O")).toHaveText("1");
  await page.getByRole("button", { name: "restart" }).click();
  await expect(cell(page, 1, 1)).toHaveAccessibleName("row 1, column 1, empty");
});

test("the arrow keys move between the cells, and stop at the edges", async ({ page }) => {
  await page.getByRole("button", { name: "start" }).click();
  await expect(cell(page, 1, 1)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 1, 2)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(cell(page, 1, 3)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await expect(cell(page, 2, 1)).toBeFocused();
});

test("against the unbeatable computer, it answers and can't be beaten", async ({ page }) => {
  await opponent(page, "unbeatable computer");
  await page.getByRole("button", { name: "start" }).click();
  await cell(page, 1, 1).click();
  await expect(cells(page, "X")).toHaveCount(1, { timeout: 2000 });
  await expect(status(page)).toHaveText("O to play");

  const restart = page.getByRole("button", { name: "restart" });
  for (let turn = 0; turn < 5 && !(await restart.isVisible()); turn++) {
    await cells(page, "empty").first().click();
    // wait out the computer's thinking: O's turn again, or the end
    await expect(status(page)).toHaveText(/^(O to play|X wins|a tie|O wins)$/);
  }
  await expect(restart).toBeVisible();
  await expect(status(page)).not.toHaveText("O wins");
});

test("switching opponent while the computer thinks leaves the new board empty", async ({ page }) => {
  await opponent(page, "easy computer");
  await page.getByRole("button", { name: "start" }).click();
  await cell(page, 2, 2).click();
  await opponent(page, "two players");
  await page.waitForTimeout(1000);
  await expect(cells(page, "empty")).toHaveCount(9);
});

test("a click while the computer thinks doesn't count", async ({ page }) => {
  await opponent(page, "easy computer");
  await page.getByRole("button", { name: "start" }).click();
  await cell(page, 1, 1).click();
  // force: the cell says it's disabled while the computer thinks, and Playwright would otherwise wait it out
  await cell(page, 3, 3).click({ force: true });
  await expect(cells(page, "X")).toHaveCount(1, { timeout: 2000 });
  await expect(cell(page, 3, 3)).not.toHaveAccessibleName(/, O$/);
  await expect(cells(page, "O")).toHaveCount(1);
});

test("each opponent keeps its own score, and the scores and the opponent survive a reload", async ({ page }) => {
  await page.getByRole("button", { name: "start" }).click();
  await playToAWin(page);
  await expect(status(page)).toHaveText("O wins");
  await opponent(page, "easy computer");
  // a win between two players is no win against the computer
  await expect(tally(page, "you")).toHaveText("0");
  await page.reload();
  await expect(page.getByRole("button", { name: "easy computer" })).toHaveAttribute("aria-pressed", "true");
  await expect(tally(page, "you")).toHaveText("0");
  await opponent(page, "two players");
  await expect(tally(page, "O")).toHaveText("1");
});

test.describe("a broken save", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("tictactoe", "{oops"));
    await page.reload();
  });

  test("starts fresh", async ({ page }) => {
    await page.getByRole("button", { name: "start" }).click();
    await expect(cells(page, "empty")).toHaveCount(9);
    for (const label of ["O", "ties", "X"]) await expect(tally(page, label)).toHaveText("0");
  });
});

test.describe("on a 320px phone", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("fits, with nothing running off the side", async ({ page }) => {
    await page.getByRole("button", { name: "start" }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await expect(page.getByRole("group", { name: "board" })).toBeInViewport();
    await expect(page.getByRole("group", { name: "opponent" })).toBeInViewport();
  });
});

test("light mode deepens the neon", async ({ page }) => {
  await page.getByRole("button", { name: "start" }).click();
  await cell(page, 1, 1).click();
  await cell(page, 1, 2).click();
  const stroke = cell(page, 1, 2).locator("span > span").first();
  const colour = () => stroke.evaluate((el) => getComputedStyle(el).backgroundColor);
  const night = await colour();
  await page.emulateMedia({ colorScheme: "light" });
  expect(await colour()).not.toBe(night);
});
