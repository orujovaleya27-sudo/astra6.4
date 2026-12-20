import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { createCanvas } from "@napi-rs/canvas";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const errors = [];
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(7500);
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

  const all = () => p.evaluate(() => JSON.parse(localStorage.tickets));
  const has = async (sel) => assert((await p.locator(sel).count()) > 0, sel);
  const none = async (sel) =>
    assert.equal(await p.locator(sel).count(), 0, sel);
  async function sizes() {
    for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
      await p.setViewportSize({ width, height: 850 });
      await check();
    }
  }
  await visit("/");
  const result = await p.evaluate(async () => {
    const { analyzer } = await import("/src/services/analysis.ts");
    return Promise.all(
      [
        "Yataqxanada qalmaq istəyirəm.",
        "Tələbə evinə müraciət etmək istəyirəm.",
        "Rayondan gəlmişəm, qalmağa yerim yoxdur.",
        "Bakıda kirayə ev tutmağa imkanım yoxdur.",
        "Goranboy rayonunda yaşayıram və universitetin yataqxanasında yerləşmək istəyirəm.",
        "telebe evinde qalmaq isteyirem",
        "yataqxanaya muraciet etmek isteyirem",
        "Yataqxanada boş yer varmı?",
        "Yataqxananın aylıq ödənişi nə qədərdir?",
        "Yataqxana üçün hansı sənədlər lazımdır?",
        "Tələbə evi müraciətimin statusu",
        "Tələbə evi",
        "Yataqxanada qalmaq istəyirəm. 2023-2024 və 2024–2025 illərində Tələbə evində yaşamışam. +994 50 000 00 00",
      ].map((x) => analyzer.analyze(x)),
    );
  });
  assert.deepEqual(
    result.map((r) => r.intent),
    [
      ...Array(7).fill("placement"),
      "question",
      "question",
      "question",
      "followup",
      "choose",
      "placement",
    ],
  );
  assert.equal(result[4].fields.residence, "Goranboy rayonu");
  assert(result.every((r) => !r.fields.social));
  assert.equal(result[12].fields.previous, "yes");
  assert.equal(result[12].fields.years, "2023–2024,2024–2025");
  assert(result[12].fields.phone);
  console.log("13 intent and extraction checks passed");
  await click(".login");
  await click(".outlineBtn");
  await p.waitForURL("**/profile");
  await visit("/services");
  await click(".tone2.service");
  await p.waitForURL("**/residence");
  await sizes();
  await click("main .outlineBtn");
  await p.fill("[name=question]", "Yataqxanada boş yer varmı?");
  await p.check(".confirmation input");
  await click("main .btn");
  await p.waitForSelector(".timeline");
  await none(".pages,.simBadge,.completionDeadline,.availability");
  await visit("/residence");
  await click("main .btn");
  await p.waitForSelector(".profileSummary");
  assert((await p.innerText(".profileSummary")).includes("Aylin"));
  await sizes();
  await click(".residence .btn");
  await p.waitForSelector("[name=phone]");
  await p.fill("[name=phone]", "123");
  await click("form button.btn");
  await has("[name=residence][aria-invalid=true]");
  await has("[name=phone][aria-invalid=true]");
  await p.fill("[name=residence]", "Goranboy rayonu");
  await p.fill("[name=phone]", "+994 50 000 00 00");
  await p.fill("[name=reason]", "Dərslərə gedib-gəlmək çətindir.");
  await p.check("[value=yes]");
  await click("form button.btn");
  await has("fieldset .fieldError");
  await p.locator("[name=years]").nth(1).check();
  await p.locator("[name=years]").nth(2).check();
  await click(".socialOptions summary");
  await p.check("[value=veteran]");
  await sizes();
  for (const lang of ["en", "ru", "az"]) {
    await p.selectOption("header select", lang);
    await check();
    assert(await p.isChecked("[value=veteran]"));
  }
  await click("form button.btn");
  await p.waitForSelector(".pages");
  await sizes();
  assert(await p.isDisabled("main .btn"));
  const text = await p.innerText(".pages");
  assert(
    text.includes("Vətən müharibəsi iştirakçısının ailə üzvüyəm") &&
      text.includes("Goranboy") &&
      !text.includes("maddi") &&
      !text.includes("SİMA"),
  );
  await p.check(".confirmation input");
  await p.locator("main .btn").evaluate((b) => {
    b.click();
    b.click();
  });
  await p.waitForSelector(".receipt");
  await none(".simBadge");
  await click(".receipt a.btn");
  await p.waitForSelector(".pages");
  const row = (await all())[0];
  assert.equal((await all()).length, 8);
  assert.match(row.id, /^UF-\d{4}-\d{6}$/);
  assert.equal(row.internalId.length, 36);
  assert.equal(row.deadlinePolicy, "availability_based");
  assert.equal(row.resolutionDeadline, null);
  assert.equal(row.fields.years.split(",").length, 2);
  assert.equal(row.confirmationMethod, "ACCURACY_CHECK");
  assert.equal(row.isLegallySigned, false);
  const wait = p.waitForEvent("download");
  await click(".exports button:nth-child(2)");
  const pdf = await getDocument({
    data: new Uint8Array(await readFile(await (await wait).path())),
  }).promise;
  const first = await pdf.getPage(1),
    content = (await first.getTextContent()).items.map((x) => x.str).join(" ");
  assert(
    content.includes("ƏRİZƏ") &&
      !content.includes("SİMA") &&
      !content.includes("Qaralama"),
  );
  const viewport = first.getViewport({ scale: 1 }),
    canvas = createCanvas(596, 842);
  await first.render({ canvasContext: canvas.getContext("2d"), viewport })
    .promise;
  await writeFile(
    process.env.TEMP + "/residence.png",
    canvas.toBuffer("image/png"),
  );
  await visit("/residence");
  await click("main .btn");
  await p.waitForSelector(".warning a");
  assert.equal(
    await p.getAttribute(".warning a", "href"),
    "/requests/" + row.id,
  );
  await click(".warning a");
  await p.waitForSelector(".timeline");
  await click(".messageBox summary");
  await p.fill(".messageBox textarea", "Əlavə mesaj");
  await p.setInputFiles(".messageBox input[type=file]", {
    name: "sample.png",
    mimeType: "image/png",
    buffer: await p.screenshot(),
  });
  await p.waitForSelector(".messageBox a[download]");
  await click(".messageBox .btn");
  await p.waitForSelector("article a[download]");
  await click(".withdraw");
  await click(".warning .withdraw");
  await p.waitForSelector(".timeline .current");
  await p.reload();
  await p.waitForSelector(".timeline");
  const changed = (await all())[0];
  assert.equal(changed.status, 21);
  assert.deepEqual(changed.document, row.document);
  assert(changed.messages[0].file);
  console.log(
    "Question, application, PDF, supplement, withdrawal and persistence passed",
  );
  await visit("/?residenceDemo=load");
  await p.waitForSelector(".row");
  assert(
    !(await p.innerText("main")).includes(
      "Vətən müharibəsi iştirakçısının ailə üzvüyəm",
    ),
  );
  const count = (await all()).length;
  assert.equal(count, 23);
  await visit("/?residenceDemo=load");
  assert.equal((await all()).length, count);
  await click(".tools button");
  assert(
    !(await p.innerText("aside")).includes(
      "Vətən müharibəsi iştirakçısının ailə üzvüyəm",
    ),
  );
  await click('aside a[href="/requests/UF-DEMO-13"]');
  await p.waitForSelector(".timeline");
  await p.reload();
  await p.waitForSelector(".timeline");
  assert((await all()).find((x) => x.id === "UF-DEMO-13").read);
  for (const stage of [
    10, 11, 12, 13, 14, 15, 16, 23, 17, 24, 18, 19, 20, 21, 22,
  ]) {
    await visit("/requests/UF-DEMO-" + stage);
    await p.waitForSelector(".timeline");
    await none(".completionDeadline,.simBadge,.future small");
    await has(".timeline .current small");
    if (stage === 12) {
      await has(".waiting,.warning");
      await p.setViewportSize({ width: 1440, height: 910 });
      await p.screenshot({ path: process.env.TEMP + "/waiting.png" });
      assert(!(await p.innerText(".warning")).includes("#"));
    }
    if (stage === 13 || stage === 15) await has(".profileSummary");
    if (stage === 14) {
      await none("[type=file]");
      await p.locator("main .option input").first().check();
      await p.reload();
      await p.waitForSelector(".option");
      assert(await p.locator("main .option input").first().isChecked());
    } else await none("main .option");
    if (stage === 19) {
      await none(".withdraw,.timeline .future");
      assert.equal(await p.locator(".timeline li").count(), 11);
    }
    if (stage === 17) assert((await p.innerText("main")).includes("ödəniş"));
    await sizes();
  }

  const pdfBytes = await p.evaluate(async () => {
    const { renderDocument } = await import("/src/services/pdf.ts");
    const { application, demoProfile } =
      await import("/src/services/university.ts");
    const long = "Dərslərə gedib-gəlmək çox çətindir. ".repeat(68);
    const doc = application(
      {
        cat: 2,
        fields: {
          reason: long,
          additional: long + "Sonuncu cümlə.",
          residence: "Goranboy rayonu",
          phone: "0500000000",
          previous: "no",
        },
      },
      demoProfile,
      Date.now(),
    );
    const result = await renderDocument(doc);
    return Array.from(result.bytes);
  });
  const longPdf = await getDocument({ data: new Uint8Array(pdfBytes) }).promise;
  assert(longPdf.numPages > 1);
  let combined = "";
  for (let i = 1; i <= longPdf.numPages; i++) {
    const page = await longPdf.getPage(i);
    for (const item of (await page.getTextContent()).items) {
      if (item.str) {
        assert(item.transform[4] + item.width < 590 && item.transform[5] > 40);
        combined += item.str + " ";
      }
    }
  }
  assert(
    combined.includes("Sonuncu cümlə.") && combined.includes("0500000000"),
  );
  console.log("Multi-page PDF verified", longPdf.numPages);
  await visit("/?residenceDemo=reset");
  const restored = await all();
  assert.equal(restored.length, 8);
  assert.deepEqual(restored[0].document, row.document);
  assert.deepEqual(errors, []);
  console.log(
    "Scenario load/reset, 15 stages, notifications and responsive checks passed",
  );
} finally {
  await browser.close();
}
