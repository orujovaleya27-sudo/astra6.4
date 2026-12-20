import { chromium } from "playwright";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext();
  context.setDefaultTimeout(10000);
  const tabs = await Promise.all(
    ["Leyla", "Sara", "Kamran"].map(async (name) => {
      const page = await context.newPage();
      await page.goto("http://localhost:5173/staff/login");
      await page.click(".demoAccounts summary");
      await page
        .locator(".lab fieldset button")
        .filter({ hasText: name })
        .click();
      await page.waitForSelector(".metric");
      return page;
    }),
  );
  const [first, second, manager] = tabs;
  await manager.evaluate(async () =>
    (await import("/src/staff/seed.ts")).seed("seedLoad"),
  );
  await Promise.all(
    tabs.map((page) =>
      page.goto("http://localhost:5173/staff/requests/LAB-001"),
    ),
  );
  const claim = (page) =>
    page.getByRole("button", { name: "İcraya götür", exact: true });
  await Promise.all(tabs.map((page) => claim(page).waitFor()));
  // Keep both clicks queued until the browser confirms both writers are waiting.
  await manager.evaluate(async () => {
    const { lockName } = await import("/src/shared/repository.ts");
    await new Promise((ready) =>
      navigator.locks.request(
        lockName,
        () =>
          new Promise((resolve) => {
            window.releaseClaims = resolve;
            ready();
          }),
      ),
    );
  });
  await Promise.all([first, second].map((page) => claim(page).click()));
  await manager.waitForFunction(
    async () =>
      (await navigator.locks.query()).pending.filter(
        (l) => l.name === "uniflow.records.v2",
      ).length >= 2,
  );
  await manager.evaluate(() => window.releaseClaims());
  const results = await Promise.all(
    [first, second].map((page) => page.locator(".flash").innerText()),
  );
  assert.equal(results.filter((s) => s.includes("artıq icraçıya")).length, 1);
  const owner = results[0].includes("artıq icraçıya")
    ? "Sara Həsənova"
    : "Leyla Hüseynova";
  await Promise.all(
    tabs.map((page) =>
      page.locator(".work h3").filter({ hasText: owner }).first().waitFor(),
    ),
  );
  for (let i = 2; i <= 37; i++) {
    const id = "LAB-" + String(i).padStart(3, "0");
    const results = await Promise.all(
      [first, second].map((page) =>
        page.evaluate(async (id) => {
          const { office } = await import("/src/staff/actions.ts");
          try {
            await office.execute({ kind: "claim", id });
            return "ok";
          } catch (e) {
            return e.message;
          }
        }, id),
      ),
    );
    assert.deepEqual(results.sort(), ["alreadyAssigned", "ok"]);
  }
  for (const page of tabs) {
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.tickets).filter(
          (r) => r.staffDemo && r.intent === "question" && r.assignedEmployeeId,
        ).length === 37,
    );
    assert(
      await page.evaluate(() =>
        JSON.parse(localStorage.tickets)
          .filter((r) => r.staffDemo && r.intent === "question")
          .every((r) => {
            const claims = r.events.filter((e) => e.action === "claim");
            return (
              claims.length === 1 && claims[0].actorId === r.assignedEmployeeId
            );
          }),
      ),
    );
  }
  console.log(
    "37 concurrent claims passed, including queued UI clicks, conflict toast and live manager view",
  );
} finally {
  await browser.close();
}
