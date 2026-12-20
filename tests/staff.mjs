import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const ctx = await browser.newContext();
  ctx.setDefaultTimeout(8000);
  const errors = [];
  ctx.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("dialog", (d) => d.accept());
  });
  const go = async (p, path) => {
    await p.goto("http://localhost:5173" + path);
    await p.waitForSelector(path.startsWith("/staff") ? ".office" : "header");
  };
  const click = (p, sel) => p.locator(sel).first().click();
  const button = (p, text) =>
    p.getByRole("button", { name: text, exact: true }).first().click();
  const has = (p, text) =>
    p.getByText(text, { exact: false }).first().waitFor();
  const login = async (name, seed = false) => {
    const p = await ctx.newPage();
    await go(p, "/staff");
    await click(p, ".demoAccounts summary");
    if (seed) {
      await click(p, ".lab .tools button");
      await p.waitForSelector("[role=status]");
    }
    await p.locator(".lab fieldset button").filter({ hasText: name }).click();
    await p.waitForSelector(".metric");
    return p;
  };
  const run = (p, c) =>
    p.evaluate(async (c) => {
      const { office } = await import("/src/staff/actions.ts");
      const r = office.snapshot().rows.find((r) => r.id === c.id);
      try {
        await office.execute({ version: r?.version, ...c });
        return "ok";
      } catch (e) {
        return e.message;
      }
    }, c);
  const action = async (p, c) =>
    assert.equal(await run(p, c), "ok", JSON.stringify(c));
  const get = (p, id) =>
    p.evaluate(
      (id) => JSON.parse(localStorage.tickets).find((r) => r.id === id),
      id,
    );
  const screen = async (p) => {
    for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
      await p.setViewportSize({ width, height: 900 });
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        p.url() + " " + width,
      );
    }
  };
  const student = await ctx.newPage();
  await go(student, "/login");
  await click(student, ".outlineBtn");
  await student.waitForURL("**/profile");
  const nigar = await login("Nigar", true),
    murad = await login("Murad"),
    elvin = await login("Elvin"),
    leyla = await login("Leyla"),
    kamran = await login("Kamran");
  assert.equal(await leyla.locator(".openPool strong").innerText(), "43");
  assert.equal(await leyla.locator(".metric strong").first().innerText(), "39");
  await screen(leyla);
  await go(nigar, "/staff/analytics");
  await nigar.waitForSelector(".work [role=alert]");
  await go(elvin, "/staff/analytics");
  await has(elvin, "AI müşahidələri");
  const category = elvin.locator('.meter a[href*="kind="]').first();
  await category.waitFor();
  const categoryCount = await category.locator("..").locator("b").innerText();
  await category.click();
  await elvin.waitForSelector(".filters");
  assert.equal(
    (await elvin.locator(".work .box .line > b").first().innerText()).split(
      " ",
    )[0],
    categoryCount,
  );
  await go(elvin, "/staff/notifications");
  assert.equal(
    await elvin
      .locator(".work .item")
      .filter({ hasText: "LAB-038" })
      .filter({ hasText: "eskalasiya" })
      .count(),
    1,
  );
  await go(leyla, "/staff/requests/LAB-038");
  await leyla.waitForSelector(".work [role=alert]");
  assert.equal(await run(leyla, { kind: "claim", id: "LAB-038" }), "denied");
  await go(nigar, "/staff/requests");
  await go(student, "/");
  await student.fill(
    "textarea",
    "Riyazi analizdən apellyasiya vermək istəyirəm.",
  );
  await click(student, ".paper .btn");
  await student.fill("[name=date]", "15.09.2026");
  await click(student, "main .btn");
  await student.check(".confirmation input");
  await click(student, "main .btn");
  await click(student, "dialog .btn");
  await student.waitForSelector("dialog .verified");
  await click(student, "dialog .btn");
  await student.waitForSelector(".receipt");
  await click(student, ".receipt a.btn");
  await student.waitForSelector(".timeline");
  const id = student.url().split("/").pop();
  await has(nigar, id);
  assert(!(await student.locator('a[href^="/staff"]').count()));
  const before = await get(student, id);
  assert.equal(before.confirmationMethod, "SIMA_DEMO");
  await click(nigar, 'a[href="/staff/requests/' + id + '"]');
  await button(nigar, "İcraya götür");
  await has(student, "Yönləndirildi");
  await click(nigar, ".appDoc summary");
  await nigar.waitForSelector(".sheet");
  await screen(nigar);
  await button(nigar, "Araşdırılır →");
  await click(nigar, ".noteDoc summary");
  await nigar.fill('textarea[aria-label="Daxili qeydlər"]', "PRIVATE TEST");
  await button(nigar, "Daxili qeyd əlavə et");
  await has(nigar, "PRIVATE TEST");
  await click(nigar, ".mailDoc summary");
  const send = async (kind, body) => {
    const box = nigar
      .locator("section")
      .filter({ hasText: "Tələbə ilə yazışmalar" })
      .last();
    await box.locator("select").selectOption(kind);
    await box.locator("textarea").fill(body);
    await box.locator("button.primary").click();
    await has(student, body);
  };
  await send("requestInfo", "TEST DOC");
  assert(!(await student.innerText("body")).includes("PRIVATE TEST"));
  await student.fill(".messageBox textarea", "Student response");
  await click(student, ".messageBox .btn");
  await has(nigar, "Student response");
  await send("official", "TEST RESPONSE");
  const [download] = await Promise.all([
    student.waitForEvent("download"),
    student.locator(".decision button").first().click(),
  ]);
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({
    data: new Uint8Array(
      await (await import("node:fs/promises")).readFile(await download.path()),
    ),
  }).promise;
  const output = (await (await pdf.getPage(1)).getTextContent()).items
    .map((i) => i.str)
    .join(" ");
  assert(
    output.includes("TEST RESPONSE") &&
      output.includes("Nigar Əliyeva") &&
      !output.includes("PRIVATE TEST"),
  );
  await button(nigar, "Müraciəti tamamla");
  await student.waitForSelector('.timeline .current:text("Tamamlandı")');
  await has(student, "Tamamlanma tarixi");
  const after = await get(student, id);
  assert.equal(after.status, 5);
  assert.deepEqual(after.document, before.document);
  assert.equal(after.deadline, before.deadline);
  assert.equal(
    await run(nigar, { kind: "message", id, body: "test" }),
    "locked",
  );
  console.log(
    "Cross-tab appeal, SIMA, assignment, messages, note privacy, completion and snapshot passed",
  );
  const race = await Promise.all(
    [nigar, murad].map((p) => run(p, { kind: "claim", id: "LAB-043" })),
  );
  assert.equal(race.filter((x) => x === "ok").length, 1);
  assert.deepEqual([...race].sort(), ["alreadyAssigned", "ok"]);
  const owner = ["nigar", "murad"][race.indexOf("ok")];
  for (const tab of [nigar, murad, elvin]) {
    await tab.waitForFunction(
      (owner) =>
        JSON.parse(localStorage.tickets).find((r) => r.id === "LAB-043")
          .assignedEmployeeId === owner,
      owner,
    );
    const claimed = await get(tab, "LAB-043");
    assert.deepEqual(
      claimed.events.filter((e) => e.action === "claim").map((e) => e.actorId),
      [owner],
    );
    assert.equal(claimed.history.filter((h) => h.status === 1).length, 1);
  }
  await go(elvin, "/staff/requests/LAB-038");
  await has(elvin, "Tövsiyə olunan əməkdaş");
  const late = await get(elvin, "LAB-038");
  assert.equal(
    await run(nigar, { kind: "assign", target: "murad", id: late.id }),
    "denied",
  );
  assert.equal(await run(nigar, { kind: "ack", id: late.id }), "denied");
  await action(elvin, { kind: "ack", id: late.id });
  assert.equal(await run(elvin, { kind: "ack", id: late.id }), "denied");
  await action(elvin, { kind: "assign", target: "nigar", id: late.id });
  await action(elvin, { kind: "assign", target: "murad", id: late.id });
  await action(murad, { kind: "forward", target: "p0", id: late.id });
  await elvin.evaluate(async () => {
    const { evaluate } = await import("/src/shared/repository.ts");
    await evaluate();
    await evaluate();
  });
  const moved = await get(elvin, late.id);
  assert.equal(moved.events.filter((e) => e.action === "escalated").length, 1);
  assert.equal(moved.department.key, "p0");
  assert.equal(moved.history.at(-1).department, "p0");
  assert.equal(moved.history.at(-2).department, "dean:applied-math");
  assert.equal(moved.deadline, late.deadline);
  assert.equal(await run(elvin, { kind: "claim", id: late.id }), "denied");
  console.log(
    "Claim race, reassignment, permission checks, forwarding and single escalation passed",
  );
  await go(leyla, "/staff/groups/fee");
  let total = 0;
  for (let i = 0; i < 4; i++) {
    total += await leyla.locator(".work input[type=checkbox]:checked").count();
    if (i < 3) await button(leyla, "Növbəti səhifə");
  }
  assert.equal(total, 37);
  await screen(leyla);
  await click(leyla, ".work .primary");
  await click(leyla, "dialog .primary");
  await leyla.waitForFunction(
    () =>
      JSON.parse(localStorage.tickets).filter(
        (r) =>
          r.staffDemo &&
          r.intent === "question" &&
          r.status === 4 &&
          !r.read &&
          r.notice === "n4",
      ).length === 37,
  );
  assert.equal(
    await run(leyla, {
      kind: "bulk",
      id: "",
      topic: "fee",
      ids: ["LAB-001"],
      body: "test",
    }),
    "conflict",
  );
  const summaries = await leyla.evaluate(async () => {
    const { notices } = await import("/src/staff/context.tsx");
    const { office } = await import("/src/staff/actions.ts");
    return notices(office.snapshot()).filter((n) => n.label === "bulkDone");
  });
  assert.deepEqual(
    summaries.map((n) => n.ref),
    ["37"],
  );
  await go(student, "/?residenceDemo=load");
  await student.waitForSelector('main a[href="/requests/UF-DEMO-12"]');
  assert(!(await student.innerText("main")).includes("LAB-"));
  await click(student, 'main a[href="/requests/UF-DEMO-12"]');
  await student.waitForSelector(".waiting");
  const rid = "UF-DEMO-12";
  await go(leyla, "/staff/waiting-list");
  await screen(leyla);
  await go(leyla, "/staff/requests/" + rid);
  await button(leyla, "İcraya götür");
  await click(leyla, ".booking summary");
  const form = leyla.locator(".work form");
  // Tomorrow in Baku. Avoid the seeded appointments at 10:00, 11:00 and 15:00.
  const at = new Date(Date.now() + 28 * 3600000).toISOString().slice(0, 10) + "T13:00";
  await form
    .locator("[name=at]")
    .fill(at.slice(0, 10).split("-").reverse().join("."));
  await form.locator("[name=clock]").fill(at.slice(11, 16));
  await form.locator("[name=location]").fill("Demo hall");
  await button(leyla, "Boş yer barədə məlumatlandır");
  await has(student, "Demo hall");
  const invite = await get(leyla, rid);
  assert.equal(invite.notice, "vacancy");
  assert(!invite.deadline && !invite.escalatedAt && invite.reservation);
  const meeting = {
    kind: "initialMeeting",
    location: "Test",
    at: Date.now() + 86400000,
    instructions: "",
    documents: "",
  };
  assert.notEqual(
    await run(leyla, { kind: "schedule", id: rid, meeting }),
    "ok",
  );
  assert.notEqual(
    await run(leyla, { kind: "review", id: rid, stage: 14 }),
    "ok",
  );
  await button(student, "Dəvəti qəbul et");
  await has(leyla, "Dəvət qəbul edildi");
  await action(leyla, { kind: "simulateHeld", id: rid, target: "0" });
  await action(leyla, { kind: "review", id: rid, stage: 14 });
  await student.waitForSelector(".option");
  await action(leyla, { kind: "confirmHealth", id: rid });
  await action(leyla, {
    kind: "schedule",
    id: rid,
    meeting: { ...meeting, kind: "interview", at: Date.now() + 172800000 },
  });
  assert.notEqual(
    await run(leyla, { kind: "review", id: rid, stage: 16, body: "Test" }),
    "ok",
  );
  await action(leyla, { kind: "simulateHeld", id: rid, target: "1" });
  for (const stage of [16, 23, 17, 24, 18, 19])
    await action(leyla, {
      kind: "review",
      stage,
      id: rid,
      body: "Demo outcome",
    });
  await student.waitForSelector('.timeline .current:text("Yerləşdirildi")');
  assert.equal(
    await run(kamran, { kind: "review", id: "UF-DEMO-21", stage: 11 }),
    "locked",
  );
  console.log(
    "Grouping, individual notifications, seed isolation, waiting, meeting, health, interview, placement, withdrawn protection passed",
  );
  for (const route of [
    "dashboard",
    "team",
    "analytics",
    "meetings",
    "notifications",
    "requests",
    "profile",
    "my-requests",
    "archive",
    "overdue",
    "groups",
    "waiting-list",
    "requests/UF-DEMO-12",
  ]) {
    await go(kamran, "/staff/" + route);
    for (const lang of ["en", "ru", "az"]) {
      await kamran.selectOption(".langPick", lang);
      await screen(kamran);
    }
  }
  await kamran.setViewportSize({ width: 360, height: 800 });
  await click(kamran, ".bar button");
  await click(kamran, ".rail a");
  await kamran.waitForSelector(".metric");
  await go(elvin, "/staff/login");
  await click(elvin, ".rail>button");
  await click(elvin, ".demoAccounts summary");
  await click(elvin, ".lab .tools button:last-child");
  await elvin.waitForFunction(() =>
    JSON.parse(localStorage.tickets).every((r) => !r.staffDemo),
  );
  assert.deepEqual((await get(student, id)).document, before.document);
  assert.deepEqual(errors, []);
  console.log(
    "Responsive staff routes, languages, mobile drawer, cleanup and browser console passed",
  );
} finally {
  await browser.close();
}
