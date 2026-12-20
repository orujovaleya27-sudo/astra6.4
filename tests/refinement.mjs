import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext();
  context.setDefaultTimeout(10000);
  const errors = [];
  context.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
  });
  const base = "http://localhost:5173";
  const student = await context.newPage();
  await student.goto(base + "/login");
  await student.click(".outlineBtn");
  await student.waitForURL("**/profile");
  const staff = async (name) => {
    const p = await context.newPage();
    await p.goto(base + "/staff/login");
    await p.click(".demoAccounts summary");
    if (name === "Leyla") {
      await p.click(".lab .tools button");
      await p.waitForSelector("[role=status]");
    }
    await p.locator(".lab fieldset button").filter({ hasText: name }).click();
    await p.waitForSelector(".metric");
    return p;
  };
  const l = await staff("Leyla"),
    k = await staff("Kamran"),
    s = await staff("Sara"),
    e = await staff("Elvin");
  const run = (p, c) =>
    p.evaluate(async (c) => {
      try {
        const { office } = await import("/src/staff/actions.ts");
        const r = office.snapshot().rows.find((r) => r.id === c.id);
        await office.execute({ version: r?.version, ...c });
        return "ok";
      } catch (e) {
        return e.message;
      }
    }, c);
  const ok = async (p, c) =>
    assert.equal(await run(p, c), "ok", JSON.stringify(c));
  const snap = (p) =>
    p.evaluate(async () => {
      const { office } = await import("/src/staff/actions.ts"),
        { notices } = await import("/src/staff/context.tsx");
      const x = office.snapshot();
      return { ...x, list: notices(x) };
    });
  const row = async (p, id) => (await snap(p)).rows.find((r) => r.id === id);
  const places = async () => {
    const { total, occupied, pending, available, waiting } = (await snap(l))
      .places;
    assert.equal(total, occupied + pending + available);
    assert(available >= 0);
    return [total, occupied, pending, available, waiting];
  };
  assert.deepEqual(await places(), [8, 5, 1, 2, 3]);
  assert.equal(await run(student, { kind: "claim", id: "LAB-001" }), "denied");
  for (const p of [k, e]) {
    const state = await snap(p);
    assert(!("pressure" in state));
    assert(state.rows.every((r) => r.cat === (p === k ? 2 : 0)));
  }
  const legacy = await row(e, "UF-1073");
  assert(!legacy.profile);
  await e.goto(base + "/staff/requests/UF-1073");
  await e.click(".appDoc summary");
  await e.waitForSelector(".sheet");
  assert(!/Aylin|Məmmədova|BDU-240168/.test(await e.innerText(".work")));
  const metrics = await k
    .locator(".metric")
    .evaluateAll((nodes) =>
      nodes.map((a) => [a.href, a.querySelector("strong").textContent]),
    );
  assert.equal(metrics.length, 6);
  for (const [href, n] of metrics) {
    await k.goto(href);
    await k.waitForSelector(".filters");
    assert.equal(
      (await k.locator(".work .box .line > b").first().innerText()).split(
        " ",
      )[0],
      n,
      href,
    );
  }
  console.log(
    "Scoped snapshots, student denial, legacy identity, all six KPI links passed",
  );
  const bulk = {
    kind: "bulk",
    id: "",
    topic: "fee",
    ids: ["LAB-001", "LAB-024"],
    body: "75 AZN",
    finish: true,
  };
  await ok(l, { ...bulk, kind: "exclude", ids: ["LAB-001"] });
  assert.equal(await run(l, bulk), "conflict");
  await ok(l, { ...bulk, kind: "restoreMatch", ids: ["LAB-001"] });
  await ok(l, bulk);
  assert.equal(await run(l, bulk), "conflict");
  assert.equal((await row(l, "LAB-024")).status, 5);
  assert.equal((await row(l, "LAB-002")).status, 0);
  const batch = (await snap(l)).list.filter((n) => n.label === "bulkDone");
  assert.deepEqual(
    batch.map((n) => n.ref),
    ["2"],
  );
  assert(!(await snap(s)).list.some((n) => n.label === "bulkDone"));
  await ok(l, { kind: "seen", id: "", ids: ["LAB-002new"] });
  assert(!(await snap(s)).seen.includes("LAB-002new"));
  console.log(
    "Selective bulk close, restore, summary deduplication and isolated read states passed",
  );
  const id = "LAB-048";
  await ok(l, { kind: "claim", id });
  assert.equal(await run(s, { kind: "note", id, body: "forbidden" }), "denied");
  const at =
    Date.parse("2027-01-12T13:56:00+04:00") > Date.now()
      ? Date.parse("2027-01-12T13:56:00+04:00")
      : Date.now() + 40 * 86400000;
  const meeting = {
    at,
    kind: "initialMeeting",
    location: "Hall X",
    documents: "",
    instructions: "",
    owner: "leyla",
  };
  await ok(l, { kind: "schedule", id, meeting });
  assert.deepEqual(await places(), [8, 5, 2, 1, 2]);
  assert.notEqual(await run(l, { kind: "schedule", id, meeting }), "ok");
  await l.goto(base + "/staff/meetings");
  await l.selectOption(".work label.box select", id);
  assert.equal(
    await l
      .locator(".month [aria-pressed=true]")
      .getAttribute("aria-label")
      .then((v) => v.slice(0, 10)),
    new Date(at + 14400000).toISOString().slice(0, 10),
  );
  await ok(s, { kind: "claim", id: "LAB-047" });
  assert.equal(
    await run(s, {
      kind: "schedule",
      id: "LAB-047",
      meeting: { ...meeting, owner: "sara" },
    }),
    "meetingConflict",
  );
  await ok(l, {
    kind: "reschedule",
    id,
    target: "0",
    meeting: { ...meeting, at: at + 3600000 },
  });
  assert.equal((await row(l, id)).scheduled[0].phase, "postponed");
  await ok(l, { kind: "cancelMeeting", id, target: "1" });
  assert.deepEqual(await places(), [8, 5, 1, 2, 3]);
  await ok(l, { kind: "schedule", id, meeting });
  await l.evaluate(async (id) => {
    const { exclusive, evaluate, persist } =
      await import("/src/shared/repository.ts");
    const { requests } = await import("/src/services/model.ts");
    await exclusive(() => {
      const rows = requests.list();
      rows.find((r) => r.id === id).invitations.at(-1).until =
        Date.now() - 1000;
      persist(rows);
    });
    await evaluate();
    await evaluate();
  }, id);
  assert.equal(
    (await row(l, id)).events.filter((e) => e.action === "expiredInvite")
      .length,
    1,
  );
  assert.deepEqual(await places(), [8, 5, 1, 2, 3]);
  console.log(
    "Capacity, owner restriction, calendar navigation, conflicts, reschedule, cancellation and expiry passed",
  );
  await student.goto(base + "/?residenceDemo=load");
  await student.click('main a[href="/requests/UF-DEMO-12"]');
  const rid = "UF-DEMO-12";
  await ok(l, { id: rid, kind: "claim" });
  const before = await places();
  await ok(l, { id: rid, kind: "schedule", meeting });
  await student
    .getByRole("button", { name: "İmtina et və növbəyə qayıt" })
    .click();
  await student.waitForSelector(".waiting");
  assert.deepEqual(await places(), before);
  assert.equal((await row(l, rid)).invitations.at(-1).state, "declinedInvite");
  await ok(l, { id: rid, kind: "schedule", meeting });
  await student.getByRole("button", { name: "Dəvəti qəbul et" }).click();
  await student.getByText("Dəvət qəbul edildi").first().waitFor();
  await l.evaluate(async (id) => {
    const { exclusive, persist, evaluate } =
      await import("/src/shared/repository.ts");
    const { requests } = await import("/src/services/model.ts");
    await exclusive(() => {
      const rows = requests.list();
      rows.find((r) => r.id === id).invitations.at(-1).until =
        Date.now() - 1000;
      persist(rows);
    });
    await evaluate();
  }, rid);
  assert((await row(l, rid)).reservation);
  assert.equal(
    await run(l, { id: rid, kind: "held", target: "1" }),
    "invalidMeeting",
  );
  assert.equal(
    await run(l, { id: rid, kind: "review", stage: 14 }),
    "scheduleFirst",
  );
  await ok(s, {
    kind: "schedule",
    id: "LAB-047",
    meeting: {
      ...meeting,
      owner: "sara",
      location: "West",
      at: at + 2 * 3600000,
    },
  });
  assert.equal((await places())[3], 0);
  await ok(l, { kind: "claim", id: "LAB-046" });
  assert.equal(
    await run(l, {
      kind: "schedule",
      id: "LAB-046",
      meeting: { ...meeting, location: "North", at: at + 4 * 3600000 },
    }),
    "noCapacity",
  );
  await ok(k, { kind: "release", id: "" });
  assert.equal((await places())[3], 1);
  assert((await snap(l)).list.some((n) => n.label === "placeOpen"));
  await student.goto(base + "/requests/UF-DEMO-19");
  await student.selectOption("[name=stars]", "4");
  await student.fill("[name=comment]", "TEST ONLY");
  await student.click("form:has([name=stars]) button");
  await student.waitForSelector(".saved");
  assert.deepEqual((await snap(k)).ratings, [4]);
  assert.deepEqual((await snap(l)).ratings, []);
  assert.deepEqual((await snap(e)).ratings, []);
  assert.equal((await row(k, "UF-DEMO-19")).feedback, undefined);
  await student.reload();
  await student.waitForSelector(".saved");
  assert.equal(await student.locator("[name=stars]").count(), 0);
  console.log(
    "Full capacity guard, vacancy notification and isolated feedback passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Student decline, re-invitation, acceptance past validity, future meeting gate passed",
  );
} finally {
  await browser.close();
}
