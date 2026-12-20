import { createCanvas } from "@napi-rs/canvas";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const errors = [];
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(12000);
  await p.clock.install();
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  const visit = async (path) => {
    await p.goto("http://localhost:5173" + path);
    await p.waitForSelector("header");
    await p.waitForTimeout(250);
  };
  const click = (s) => p.locator(s).first().click();
  const check = async () => {
    if (
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    )
      throw Error("overflow " + p.url() + " " + p.viewportSize().width);
  };

  const screens = async () => {
    for (const width of [360, 375, 390, 430, 768, 1024, 1366, 1440, 1920]) {
      await p.setViewportSize({ width, height: 920 });
      await check();
    }
  };
  const pdf = async (render = false) => {
    const wait = p.waitForEvent("download");
    await click(".exports button:nth-child(2)");
    const download = await wait;
    const data = new Uint8Array(await readFile(await download.path()));
    assert.match(
      download.suggestedFilename(),
      /^UniFlow_.*(UF-.*|Qaralama)\.pdf$/,
    );
    const result = await getDocument({ data }).promise;
    let text = "";
    for (let i = 1; i <= result.numPages; i++) {
      const page = await result.getPage(i);
      if (render) {
        assert.equal(result.numPages, 1);
        const viewport = page.getViewport({ scale: 1.25 }),
          canvas = createCanvas(
            Math.ceil(viewport.width),
            Math.ceil(viewport.height),
          );
        await page.render({ canvasContext: canvas.getContext("2d"), viewport })
          .promise;
        await writeFile(
          process.env.TEMP + "/submitted.png",
          canvas.toBuffer("image/png"),
        );
      }
      assert(
        Math.abs(page.view[2] - 595.28) < 1 &&
          Math.abs(page.view[3] - 841.89) < 1,
      );
      for (const item of (await page.getTextContent()).items) {
        if (item.str) {
          text += item.str + " ";
          assert(item.transform[4] + item.width < 594);
          assert(item.transform[5] > 40);
        }
      }
    }
    return text.replace(/\s+/g, " ").trim();
  };
  await visit("/");
  await screens();
  assert(await p.isDisabled(".paper .btn"));
  const classifications = await p.evaluate(async () => {
    const { analyzer } = await import("/src/services/analysis.ts");
    const samples = [
      "Riyazi analizdən apellyasiya vermək istəyirəm.",
      "İmtahan nəticəmə yenidən baxılmasını istəyirəm.",
      "İmtahan işimin təkrar yoxlanılmasını istəyirəm.",
      "imtahan neticeme yeniden baxilsin isteyirem",
      "apelyasiya vermek isteyirem",
      "İmtahan qiymətimlə razı deyiləm.",
      "Riyazi analiz imtahanına yenidən baxılsın.",
      "RİYAZİ ANALİZDƏN APELLYASİYA VERMEK İSTEYİREM",
      "Riyazi analiz fənnindən 9.4.2026 tarixli imtahan nəticəmə yenidən baxılsın.",
      "İmtahan cədvəli nə vaxt açıqlanacaq?",
      "Yataqxana qiyməti nə qədərdir?",
      "İmtahan üçün akademik arayış lazımdır.",
      "Riyazi analiz imtahanına yenidən baxılsın. 31.02.2026",
      "Riyazi analizdən apellyasiya vermək istəyirəm. 01.02.2026 və 02.02.2026",
    ];
    return Promise.all(samples.map((v) => analyzer.analyze(v)));
  });
  assert.deepEqual(
    classifications.map((x) => x.cat),
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 2, 3, 0, 0],
  );
  for (const i of [0, 6, 7, 8])
    assert.equal(classifications[i].fields.subject, "Riyazi analiz");
  for (const i of [1, 2, 3, 4, 5])
    assert.deepEqual(classifications[i].fields, {});
  assert.equal(classifications[8].fields.date, "09.04.2026");
  for (const i of [12, 13]) assert(!classifications[i].fields.date);
  const extraction = await p.evaluate(async () => {
    const {analyzer} = await import("/src/services/analysis.ts");
    return Promise.all([
      "men imtahandan aldigim baldan naraziyam biokimya fenninden yeniden yoxlanilmasini isteyirem",
      "riyazi analizden naraziyam",
      "molekulyar biologiya fenninden apellyasiya vermek isteyirem",
      "informasiya tehlukesizliyi imtahanim yeniden yoxlanilsin",
      "imtahan neticemden naraziyam",
      "tehsil haqqindan naraziyam"
    ].map(text=>analyzer.analyze(text)))
  })
  assert.deepEqual(extraction.map(x=>x.cat),[0,0,0,0,0,4])
  assert.deepEqual(extraction.map(x=>x.fields.subject),["Biokimya","Riyazi analiz","Molekulyar biologiya","İnformasiya təhlükəsizliyi",undefined,undefined])
  console.log("Classification checks passed");
  const guards = await p.evaluate(async () => {
    const { MockSimaSignatureService, demoSettings } =
      await import("/src/services/MockSimaSignatureService.ts");
    const { createAppeal, confirmationInput, createTicket } =
      await import("/src/services/model.ts");
    const { application, demoProfile } =
      await import("/src/services/university.ts");
    const d = {
      text: "Riyazi analiz",
      fields: { subject: "Riyazi analiz", date: "12.03.2026" },
      cat: 0,
    };
    const doc = { ...application(d, demoProfile, Date.now()), draft: true };
    const snapshot = confirmationInput(d, demoProfile, doc);
    const service = new MockSimaSignatureService(snapshot);
    const rejected = (fn) => {
      try {
        fn();
        return false;
      } catch {
        return true;
      }
    };
    const submit = () => createAppeal(d, demoProfile, doc, service);
    const blocked = rejected(submit);
    const bypass = rejected(() =>
      createTicket(d, demoProfile, doc, "TEST", Date.now()),
    );
    const ttl = demoSettings.processingMs;
    demoSettings.processingMs = 5;
    const second = new MockSimaSignatureService(snapshot);
    await second.confirm();
    const invalidated = rejected(() =>
      createAppeal(
        { ...d, fields: { ...d.fields, subject: "Fizika" } },
        demoProfile,
        doc,
        second,
      ),
    );
    const third = new MockSimaSignatureService(snapshot);
    await third.confirm();
    createAppeal(d, demoProfile, doc, third);
    const duplicate = rejected(() => createAppeal(d, demoProfile, doc, third));
    demoSettings.processingMs = ttl;
    return [blocked, bypass, invalidated, duplicate];
  });
  assert(guards.every(Boolean));
  assert.deepEqual(
    await p.evaluate(async () => {
      const { deadlineDate } = await import("/src/services/dates.ts");
      const { completionDeadline } = await import("/src/services/model.ts");
      const { university } = await import("/src/services/university.ts");
      const start = Date.parse("2026-12-19T10:00:00Z");
      const limits = { ...university.resolutionHours, 1: 72 };
      return [
        deadlineDate(completionDeadline(0, start, limits), "az"),
        completionDeadline(1, start, limits) - start,
      ];
    }),
    ["21 dekabr 2026, saat 14:00-dək", 72 * 3600000],
  );
  await click(".login");
  await click(".outlineBtn");
  await p.waitForURL("**/profile");
  await screens();
  const samples = [
    "Riyazi analizdən apellyasiya vermək istəyirəm.",
    "İsraildəki mübadilə proqramının son müraciət tarixi nə vaxtdır?",
    "Rayondan gəlmişəm və yataqxanada yerləşmək istəyirəm.",
    "imtahan neticeme yeniden baxilsin isteyirem",
  ];
  for (const [i, input] of samples.entries()) {
    await visit("/");
    await p.selectOption("header select", ["az", "en", "ru", "az"][i]);
    await p.fill("textarea", input);
    await click(".paper .btn");
    await p.waitForSelector("main select");
    assert.equal(await p.inputValue("main select"), String([0, 1, 2, 0][i]));
    const missing = await p
      .locator("main input")
      .evaluateAll((els) => els.map((e) => e.name));
    console.log(i, missing);
    assert.deepEqual(missing, [["date"], [], [], ["subject", "date"]][i]);
    if (i === 3) await p.fill("[name=subject]", "Riyazi analiz");
    if (i === 2) {
      await click(".residence .btn");
      await p.fill("[name=residence]", "Goranboy rayonu");
      await p.fill("[name=phone]", "0500000000");
      await p.check("[name=previous][value=no]");
    }
    if (i === 0 || i === 3) await p.fill("[name=date]", "15.09.2026");
    await click("main .btn");
    await p.waitForSelector(".pages .sheet");
    await screens();
    assert(await p.isDisabled("main .btn"));
    if (!i) {
      await p.setViewportSize({ width: 768, height: 1024 });
      await p
        .locator(".pages")
        .screenshot({ path: process.env.TEMP + "/application.png" });
      await click('main button:has-text("Düzəliş et")');
      assert.equal(await p.inputValue("[name=date]"), "15.09.2026");
      await click("main .btn");
      await p.selectOption("header select", "ru");
    }
    if (!i) {
      await p.evaluate(() => {
        window.print = () => (window.printClicked = true);
      });
      await click(".exports button:last-child");
      assert(await p.evaluate(() => window.printClicked));
      await p.emulateMedia({ media: "print" });
      assert.equal(await p.locator("header").isVisible(), false);
      const printed = await getDocument({
        data: new Uint8Array(await p.pdf({ preferCSSPageSize: true })),
      }).promise;
      assert.equal(printed.numPages, 1);
      const paper = await printed.getPage(1);
      assert(
        (await paper.getTextContent()).items.some((it) =>
          it.str.includes("ƏRİZƏ"),
        ),
      );
      await p.emulateMedia({ media: "screen" });
    }
    const before = await pdf();
    console.log(before.slice(0, 120));
    if (!i || i === 3) {
      for (const str of [
        "ƏRİZƏ",
        "Məleykə Abbaszadəyə",
        "Riyazi analiz",
        "15.09.2026",
        "Hörmətli xanım Rektor!",
      ])
        assert(before.includes(str), before);
      assert(!before.includes(input));
    }
    if (i === 1) assert(before.includes("son müraciət tarixi"));
    if (i === 2) assert(before.includes("Tələbə evində"));
    await p.check(".confirmation input");
    await click("main .btn");
    if (i === 0 || i === 3) {
      assert(before.includes("Qaralama") && !before.includes("___"));
      await p.waitForSelector("dialog[open]");
      if (i === 0) {
        await p.keyboard.press("Escape");
        await p.waitForSelector("dialog", { state: "detached" });
        assert.equal(await pdf(), before);
        await click("main .btn");
        await p.waitForSelector("dialog[open]");
        await p.clock.fastForward(121000);
        await p.waitForSelector("dialog .simaState svg.lucide-clock-3");
        await click("dialog .btn");
        await p.waitForSelector(".demoPattern");
        await p.selectOption("dialog select", "az");
        for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
          await p.setViewportSize({ width, height: 800 });
          await check();
          assert(
            await p
              .locator("dialog")
              .evaluate((el) => el.scrollWidth === el.clientWidth),
          );
          if (width === 390)
            await p.screenshot({ path: process.env.TEMP + "/sima.png" });
        }
        await click("dialog .btn");
        await p.waitForSelector("dialog .verified");
        await click(".simaActions button:first-child");
        await click('main button:has-text("Düzəliş et")');
        await p.fill("[name=date]", "14.09.2026");
        await click("main .btn");
        await p.waitForSelector(".pages");
        assert(await p.isDisabled("main .btn"));
        await p.check(".confirmation input");
        await click("main .btn");
        await p.waitForSelector(".demoPattern");
      }
      await click("dialog .btn");
      await p.waitForSelector("dialog .verified");
      await p.selectOption("dialog select", "en");
      assert(await p.locator("dialog .verified").isVisible());
      await p.locator("dialog .btn").evaluate((b) => {
        b.click();
        b.click();
      });
      await p.waitForSelector(".receipt");
      await screens();
      await click(".receipt a.btn");
    }
    if (i === 2) {
      await click(".receipt a.btn");
    }
    await p.waitForSelector(".timeline");
    await p.reload();
    await p.waitForSelector(".timeline");
    await screens();
    const row = await p.evaluate(() => JSON.parse(localStorage.tickets)[0]);
    assert(
      row.studentId &&
        row.confirmedAt <= row.submittedAt &&
        row.status === (i === 2 ? 10 : 0) &&
        row.text === input &&
        row.history.length === 1,
    );
    assert.equal(
      row.deadline,
      i === 2 ? undefined : row.submittedAt + 48 * 3600000,
    );
    assert.equal(
      await p.locator(".completionDeadline time").count(),
      i === 2 ? 0 : 1,
    );
    assert.equal(await p.locator(".completionDeadline.late").count(), 0);
    assert.equal(await p.locator(".future small").count(), 0);
    assert.equal(await p.locator(".timeline .future").count(), i === 2 ? 8 : 4);
    const url = p.url();
    assert.equal(await p.locator(".timeline .current small").count(), 1);
    const after = await pdf(i === 0);
    if (i === 0 || i === 3) {
      assert(
        after.includes(row.id) &&
          after.includes("SİMA İmza (demo)") &&
          !after.includes("Qaralama"),
      );
      assert.equal(row.confirmationMethod, "SIMA_DEMO");
      assert.equal(row.isLegallySigned, false);
      assert.equal(row.originalMessage, input);
      assert.equal(row.statusHistory.length, 1);
      assert.equal(
        (await p.evaluate(() => JSON.parse(localStorage.tickets))).length,
        i + 7,
      );
    } else
      assert.equal(after, i === 2 ? before.replace("Qaralama ", "") : before);
    if (i === 0) {
      await visit("/profile");
      await p.fill("[name=firstName]", "Günel");
      await p.selectOption("[name=faculty]", "Fizika");
      assert.equal(await p.inputValue("[name=specialization]"), "");
      assert.equal(
        await p.locator('[name=specialization] option[value="Fizika"]').count(),
        1,
      );
      await p.selectOption("[name=faculty]", "other");
      await p.selectOption("[name=specialization]", "other");
      await p.fill("[name=specializationOther]", "Kompüter elmləri");
      await p.fill(
        "[name=facultyOther]",
        "Tətbiqi riyaziyyat və kibernetika ".repeat(4).trim(),
      );
      await p.fill("[name=lastName]", "Əliyeva-Məmmədova-İsmayılova-Şükürova");
      await click("form button");
      await p.waitForSelector("[role=status]");
      await visit(new URL(url).pathname);
    }
    assert.equal(await pdf(), after);
  }
  await visit("/requests");
  await screens();
  await p.fill("[type=search]", "UF-1074");
  await click(".row a");
  await p.waitForSelector(".availability");
  await p.fill("main textarea", "September");
  await click(".messageBox .btn");
  await p.waitForSelector(".timeline li:nth-child(5).current");
  await p.reload();
  await p.waitForSelector(".availability");
  assert.equal(await p.locator(".completionDeadline").count(), 0);
  await visit("/requests/UF-1070");
  await p.waitForSelector(".decision");
  await click("details.completionDeadline summary");
  await p.waitForSelector(".completionDeadline time");
  assert.equal(await p.locator(".completionDeadline.late").count(), 0);
  await click(".tools button");
  await click("aside button");
  await p.keyboard.press("Escape");
  await visit("/help");
  await click("summary");
  await visit("/profile");
  await click(".avatar");
  await click("aside button");
  await visit("/new");
  await click(".quick button");
  await click(".paper .btn");
  await p.fill("input[name=date]", "31022026");
  await click("main .btn");
  await p.waitForSelector("[role=alert]");
  await p.fill("input[name=date]", "12042026");
  await click("main .btn");
  await p.waitForSelector(".pages");
  await click("main .btn");
  await click(".outlineBtn");
  await p.waitForSelector(".pages");
  assert((await p.innerText("main")).includes("12.04.2026"));
  await p.setViewportSize({ width: 375, height: 850 });
  await click(".zoom");
  await check();
  await visit("/requests/UF-1073");
  await p.waitForSelector(".pages");
  assert.equal(await p.locator(".simBadge").count(), 0);
  assert.equal(await p.locator(".timeline small").count(), 3);
  assert.equal(await p.locator(".future small").count(), 0);
  await p.evaluate(() => {
    const u = JSON.parse(localStorage.user);
    u.profile.faculty = "";
    localStorage.user = JSON.stringify(u);
  });
  await visit("/new");
  await p.fill(
    "textarea",
    "Riyazi analiz imtahanına 10.04.2026 tarixində yenidən baxılsın.",
  );
  await click(".paper .btn");
  await p.waitForURL("**/review");
  await click("main .btn");
  await p.waitForURL("**/profile");
  await click("form .btn");
  await p.waitForSelector("#faculty-error");
  await p.selectOption("[name=faculty]", "Fizika");
  await p.selectOption("[name=specialization]", "Fizika");
  await click("form .btn");
  await p.waitForURL("**/review");
  await p.waitForSelector("main .saved");
  assert((await p.innerText("main")).includes("10.04.2026"));
  await click("main .btn");
  await p.waitForSelector(".pages");
  assert((await p.innerText(".pages")).includes("Fizika fakültəsinin"));
  for (const i of [3, 4, 5]) {
    await visit("/services");
    await p.locator(".service").nth(i).click();
    await click(".paper .btn");
    await p.waitForSelector("main select");
    assert.equal(await p.inputValue("main select"), String(i));
    if (await p.locator("[name=topic]").count())
      await p.fill("[name=topic]", "Məlumat");
    await click("main .btn");
    await p.waitForSelector(".pages");
    await p.check(".confirmation input");
    await click("main .btn");
    await p.waitForSelector(".timeline");
    assert.equal(await p.locator(".simBadge").count(), 0);
  }
  console.log("Legacy, draft recovery and service checks passed");
  assert.deepEqual(errors, []);
  console.log("Passed");
} finally {
  await browser.close();
}
