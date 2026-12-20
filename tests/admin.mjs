import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const c = await browser.newContext(),
    base = "http://localhost:5173",
    errors = [];
  c.setDefaultTimeout(9000);
  c.on("page", (p) => {
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
  });
  const a = await c.newPage(),
    l = await c.newPage(),
    s = await c.newPage(),
    student = await c.newPage();
  await student.goto(base + "/login");
  await student.click(".outlineBtn");
  await student.waitForURL("**/profile");
  assert.equal(await student.locator('a[href*="admin"]').count(), 0);
  for (const p of [a, l]) {
    await p.goto(base + "/admin/requests");
    await p.waitForURL("**/admin/login");
    await p.click("summary");
    await p
      .locator("details button")
      .nth(p === a ? 0 : 1)
      .click();
    await p.waitForSelector(".cardsA");
  }
  const run = (p, k, id, v = {}) =>
    p.evaluate(
      async ([k, id, v]) => {
        try {
          await (
            await import("/src/admin/store.ts")
          ).change(k, id, v, "test reason");
          return "ok";
        } catch (e) {
          return e.message;
        }
      },
      [k, id, v],
    );
  const ok = async (...args) =>
    assert.equal(await run(...args), "ok", args[1] + " " + args[2]);
  await l.goto(base + "/admin/settings");
  await l.waitForURL("**/admin/dashboard");
  assert.equal(await run(l, "demo", "load"), "denied");
  assert.equal(
    await l.evaluate(async () => {
      try {
        (await import("/src/admin/store.ts")).privateData();
        return false;
      } catch {
        return true;
      }
    }),
    true,
  );
  await a.goto(base + "/admin/settings");
  assert.equal(await a.inputValue('[name=university]'), "Bakı Dövlət Universiteti");
  assert(!/· settings/.test(await a.innerText("main")));
  await a.click("section button");
  await l.waitForSelector(".chipA");
  await ok(a, "demo", "load");
  const stats = (p) =>
    p.evaluate(async () => {
      const { summary, day } = await import("/src/admin/metrics.ts");
      return summary({
        from: day(Date.now() - 100 * 86400000),
        to: day(Date.now()),
      });
    });
  const d = await stats(l);
  assert.equal(d.demo, 240);
  assert.equal(d.total.avoided, 36);
  assert.equal(d.total.reduction, "97.3%");
  assert.equal(d.total.activeRows, d.total.awaitWork + d.total.working);
  assert(d.issues.every(x => ["critical","normal","lowPriority"].includes(x.priority) && x.trendDirection));
  await l.goto(base + "/admin/ai-insights");
  await l.waitForSelector(".issueGrid section");
  assert.equal(await l.locator(".issueGrid section").count(), 3);
  assert.equal(await l.locator(".impactA section").count(), 5);
  assert.equal(await l.locator("select[aria-label='Vəziyyət']").count(), 0);
  const probe = await browser.newPage();
  await probe.goto(base + "/admin/login");
  await probe.click("summary");
  await probe.locator("details button").first().click();
  await probe.waitForSelector(".cardsA");
  const check = await probe.evaluate(async () => {
    const {summary,day}=await import('/src/admin/metrics.ts');
    const {policy}=await import('/src/shared/policy.ts');
    const {load}=await import('/src/staff/people.ts');
    const c=policy(), time=Date.now()-60000;
    const sample=(id,status,cat=2)=>({id,cat,history:[{status,time}],submittedAt:time,fields:{},text:"",assignedEmployeeId:"leyla"});
    const answered={...sample("answered",4,0),deadline:time};
    const rows=[answered,{...sample("legacy",13),reservation:true},{...sample("later",16),reservation:true}];
    localStorage.tickets=JSON.stringify(rows);
    const read=()=>summary({from:day(time),to:day(time)});
    c.settings.university="UniFlow"; localStorage.ufPolicy=JSON.stringify(c);
    const {university,total,dorm,reservedStages}=read();
    c.settings.university="Custom DEMO"; localStorage.ufPolicy=JSON.stringify(c);
    return {university,custom:read().university,total,dorm,reservedStages,score:load({id:"leyla"},[answered]).score};
  });
  assert.equal(check.university,"Bakı Dövlət Universiteti");
  assert.equal(check.custom,"Custom DEMO");
  assert.equal(check.score,0);
  assert.equal(check.total.pendingClosure,1);
  assert.equal(check.total.activeRows,2);
  assert.equal(check.total.lateList,1);
  assert.equal(check.reservedStages.length,2);
  const h=check.dorm;
  assert.deepEqual([h.total,h.occupied,h.pending,h.available,h.pendingInvite,h.acceptedInvite,h.otherReserved],[8,5,2,1,0,0,2]);
  await probe.close();
  console.log("Institution, impact, pending closure, overdue and legacy reservations passed");
  assert(d.total.sample > 0);
  assert(d.issues.length);
  assert(
    !JSON.stringify(d).match(
      /example.com|UNI-DEMO-|studentId|messages|feedback":/,
    ),
  );
  assert.equal(
    d.total.totalRows,
    d.departments.reduce((n, r) => n + r.totalRows, 0),
  );
  console.log(
    "Role guards, shared dashboard, idempotent fixtures, aggregate privacy, grouped impact passed",
  );
  const user = {
    first: "Demo",
    surname: "Operator",
    email: "operator@example.com",
    dept: "housingOffice",
    role: "employee",
    active: "yes",
  };
  await ok(a, "staff", "tester", user);
  await s.goto(base + "/staff/login");
  await s.click(".demoAccounts summary");
  await s
    .locator("fieldset button")
    .filter({ hasText: "Demo Operator" })
    .click();
  await s.waitForSelector(".metric");
  assert.equal(await run(a, "staff", "duplicate", user), "invalidAdmin");
  await ok(a, "dormitory", "dormitory", { capacity: "12", validity: "36" });
  await s.goto(base + "/staff/waiting-list");
  await s.waitForSelector(".capacity");
  assert.equal(await s.locator(".capacity h2").first().innerText(), "12");
  assert.equal(
    await run(a, "dormitory", "dormitory", { capacity: "1", validity: "36" }),
    "noCapacity",
  );
  const item = await a.evaluate(async () =>
    (await import("/src/admin/store.ts"))
      .privateData()
      .rows.find((x) => x.executiveDemo && x.status === 12),
  );
  await ok(a, "requests", item.id, {
    action: "assign",
    owner: "tester",
    version: String(item.version || 0),
  });
  assert.equal(
    await run(a, "staff", "tester", { ...user, active: "no" }),
    "orphan",
  );
  await ok(a, "requests", item.id, {
    action: "assign",
    owner: "leyla",
    version: String((item.version || 0) + 1),
  });
  await ok(a, "staff", "tester", { ...user, active: "no" });
  await s.waitForURL("**/staff/login");
  await ok(a, "deadlines", "0", { active: "yes", hours: "72", warning: "6" });
  await ok(a, "routing", "custom", {
    title: "Appeal",
    category: "0",
    dept: "p0",
    priority: "10",
    keyword: "",
    faculty: "",
    active: "yes",
  });
  await ok(a, "escalations", "escalations", { escalate: "yes" });
  await a.goto(base + "/admin/routing");
  await a.fill("textarea", "Apellyasiya vermək istəyirəm");
  await a.click("form button");
  await a.waitForSelector("output:not(:empty)");
  await student.evaluate(async () => {
    const { studentRepository } = await import("/src/shared/repository.ts"),
      { demoProfile } = await import("/src/services/university.ts");
    const old = studentRepository.list(),
      time = Date.now();
    await studentRepository.commit(old, [
      {
        id: "UF-TEST",
        cat: 0,
        studentId: demoProfile.studentId,
        profile: demoProfile,
        fields: {},
        text: "Apellyasiya",
        history: [{ time, status: 0 }],
        submittedAt: time,
      },
      ...old,
    ]);
  });
  await a.waitForFunction(()=>JSON.parse(localStorage.tickets).some(r=>r.id==="UF-TEST"))
  const result = await a.evaluate(async () => {
    const { rows, config } = (
      await import("/src/admin/store.ts")
    ).privateData();
    const r = rows.find((r) => r.id === "UF-TEST");
    return [
      r.department.key,
      (r.deadline - r.submittedAt) / 3600000,
      config.log.length,
    ];
  });
  assert.equal(result[0], "p0");
  assert.equal(result[1], 72);
  assert(result[2] >= 9);
  console.log(
    "Staff sync, capacity, assignment guard, routing simulation, submission deadlines and audit passed",
  );
  assert((await a.innerText("output")).includes("Apellyasiya komissiyası"));
  const oldDeadline = await a.evaluate(
    () =>
      JSON.parse(localStorage.tickets).find((r) => r.id === "UF-TEST").deadline,
  );
  await ok(a, "deadlines", "0", { active: "yes", hours: "48", warning: "12" });
  assert.equal(
    await a.evaluate(
      () =>
        JSON.parse(localStorage.tickets).find((r) => r.id === "UF-TEST")
          .deadline,
    ),
    oldDeadline,
  );
  await ok(a, "departments", "demoUnit", {
    az: "DEMO şöbə",
    en: "DEMO team",
    ru: "ДЕМО",
    active: "yes",
    type: "dept",
  });
  await ok(a, "staff", "tester", {
    ...user,
    dept: "demoUnit",
    role: "department_manager",
  });
  await ok(a, "students", "BDU-240168", { active: "no" });
  assert.equal(
    await student.evaluate(async () => {
      const { studentRepository } = await import("/src/shared/repository.ts");
      try {
        await studentRepository.commit([], []);
        return false;
      } catch {
        return true;
      }
    }),
    true,
  );
  await ok(a, "students", "BDU-240168", { active: "yes" });
  await a.goto(base + "/admin/dashboard");
  await a.waitForSelector(".trendA");
  const selector = a.locator("main select").first();
  const count = () => a.locator(".cardsA strong").first().innerText();
  const before = Number(await count());
  await selector.selectOption("days7");
  assert(Number(await count()) < before);
  await selector.selectOption("days30");
  assert.equal(await a.locator("nav a").count(), 16);
  assert(
    await a
      .locator("nav a")
      .evaluateAll((as) =>
        as.every((el) => el.offsetHeight >= 32 && el.offsetHeight < 75),
      ),
  );
  await a.screenshot({ path: process.env.TEMP + "/admin-screen.png" });
  for (const url of await a
    .locator("nav a")
    .evaluateAll((as) => as.map((a) => a.href))) {
    await a.goto(url);
    await a.waitForSelector("main h1");
    for (const lang of ["en", "ru", "az"]) {
      await a.selectOption("header select", lang);
      for (const width of [1920, 1440, 1366, 1024, 768, 390]) {
        await a.setViewportSize({ width, height: 920 });
        assert(
          await a.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          url + " " + lang + " " + width,
        );
      }
    }
  }
  await l.goto(base + "/admin/reports");
  for (const type of ["CSV", "PDF"]) {
    const [dl] = await Promise.all([
      l.waitForEvent("download"),
      l.getByRole("button", { name: type, exact: true }).click(),
    ]);
    const bytes = await (await import("fs/promises")).readFile(await dl.path());
    assert(bytes.length > 100);
    if (type === "CSV") assert(!/example.com|UNI-DEMO/.test(bytes.toString()));
    else {
 assert.equal(bytes.toString("ascii",0,4),"%PDF")
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs')
 const doc=await getDocument({data:new Uint8Array(bytes)}).promise
 const text=(await(await doc.getPage(1)).getTextContent()).items.map(i=>i.str).join(' ')
 assert(text.includes("Bakı Dövlət Universiteti") && text.includes('UniFlow')&&text.includes('müraciətlər'))
 assert(!/example.com|UNI-DEMO/.test(text))
 }
  }
  await ok(a, "demo", "remove");
  await l.waitForFunction(()=>JSON.parse(localStorage.tickets).every(r=>!r.executiveDemo))
 assert.equal((await stats(l)).demo, 0);
  assert(
    await student.evaluate(() =>
      JSON.parse(localStorage.tickets).some((x) => x.id === "UF-TEST"),
    ),
  );
  await l.click("header button:last-child");
  await l.waitForURL("**/admin/login");
  await l.fill("[name=email]", "leadership@example.com");
  await l.fill("[name=password]", "mock-only");
  await l.click("form > button.gold");
  await l.waitForURL("**/admin/dashboard");
  await l.waitForSelector(".cardsA");assert.equal(await l.locator("nav a").count(), 6);
  assert.deepEqual(errors, []);
  console.log(
    "Admin routes, languages, widths, exports, selective removal and logout passed",
  );
} finally {
  await browser.close();
}
