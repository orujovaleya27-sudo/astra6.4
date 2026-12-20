import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const errors = [];
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage();
  p.setDefaultTimeout(10000);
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

  const rows = () => p.evaluate(() => JSON.parse(localStorage.tickets || "[]"));
  const measure = async () => {
    for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
      await p.setViewportSize({ width, height: 820 });
      await check();
    }
  };
  const reason =
    "Ailəmin maddi vəziyyəti Bakıda kirayə ev tutmağa imkan vermir.";
  const message =
    "Goranboy rayonunda yaşayıram. " +
    reason +
    " Əvvəllər də universitetin yataqxanasında qalmışam. Yenidən tələbə evində yerləşmək istəyirəm.";
  const ask = async (text) => {
    await visit("/");
    await p.fill("textarea", text);
    await click(".paper .btn");
    await p.waitForSelector(".residence");
  };
  await visit("/residence");
  await click(".rulesToggle");
  await p.waitForSelector("#conditions");
  assert.equal(await p.locator(".faqList details").count(), 12);
  assert.equal(await p.locator(".groupLine").count(), 5);
  assert.equal(await p.locator(".priority a").getAttribute("target"), "_blank");
  await p.locator(".faqList summary").first().press("Enter");
  await p.waitForSelector(".faqList details[open]");
  for (const lang of ["en", "ru", "az"]) {
    await p.selectOption("header select", lang);
    assert((await p.innerText("#conditions")).includes("75 AZN"));
    assert(
      (await p.innerText("#conditions")).includes(
        lang === "az"
          ? "1 sentyabr"
          : lang === "en"
            ? "1 September"
            : "1 сентября",
      ),
    );
    await measure();
  }
  await p.setViewportSize({ width: 1440, height: 990 });
  await p.screenshot({ path: process.env.TEMP + "/info131.png" });
  const classifications = await p.evaluate(async () => {
    const { analyzer } = await import("/src/services/analysis.ts");
    const { matchInfo } = await import("/src/services/serviceInfo.ts");
    const { foldHousing } = await import("/src/services/workflows.ts");
    return Promise.all(
      [
        "Yataqxananın qiyməti nə qədərdir?",
        "Yataqxana aylıq neçə manatdır?",
        "yataqxana nece manatdi",
        "Bakı qeydiyyatındayam, yataqxanaya müraciət edə bilərəm?",
        "Yataqxana üçün hansı tibbi sənədlər lazımdır?",
        "Yataqxanaya necə müraciət edə bilərəm?",
        "Yataqxanada boş yer varmı?",
        "Əvvəlki yataqxana müraciətim nə yerdədir?",
        "Yataqxanaya müraciət etmişəm, amma mənə cavab verilməyib.",
        "yataqxanada qalmaq isteyirem",
        "Əvvəllər yataqxanada qalmamışam. İndi qalmaq istəyirəm.",
      ].map(async (text) => {
        const a = await analyzer.analyze(text),
          m = matchInfo(foldHousing(text));
        return [
          a.intent,
          m.hits.map((h) => h.id),
          m.overview,
          a.fields.previous,
        ];
      }),
    );
  });
  assert.deepEqual(
    classifications.slice(0, 5).map((r) => r[1][0]),
    ["fee", "fee", "fee", "baku", "medical"],
  );
  assert(classifications[5][2]);
  assert.deepEqual(
    classifications.slice(6).map((r) => r[0]),
    ["question", "followup", "followup", "placement", "placement"],
  );
  assert.equal(classifications.at(-1)[3], "no");
  await ask("Yataqxanaya qəbul şərtləri nələrdir?");
  await p.waitForSelector(".faqAnswer .priority");
  assert((await p.innerText(".faqAnswer")).includes("75 AZN"));
  await click(".helpful");
  await p.waitForSelector(".saved");
  assert.equal((await rows()).length, 0);
  await ask("Yataqxanada boş yer varmı?");
  await p.waitForSelector("[name=question]");
  assert.equal(await p.locator(".faqAnswer").count(), 0);
  await ask("Yataqxanada kitab klubu varmı?");
  await p.waitForSelector("[name=question]");
  const question = "Bakı qeydiyyatındayam. Yataqxananın qiyməti nə qədərdir?";
  await ask(question);
  assert.equal(await p.locator(".faqAnswer section").count(), 2);
  await click(".handoff");
  assert.equal(await p.inputValue("[name=question]"), question);
  await p.fill("[name=questionExtra]", "Demo");
  await click("main .btn");
  await click(".outlineBtn");
  await p.waitForSelector(".confirmation");
  assert.equal(await p.inputValue("[name=questionExtra]"), "Demo");
  assert(await p.isDisabled("main .btn"));
  await p.check(".confirmation input");
  await p.locator("main .btn").evaluate((b) => {
    b.click();
    b.click();
  });
  await p.waitForSelector(".timeline");
  assert.equal((await rows()).length, 7);
  assert.equal((await rows())[0].originalMessage, question);
  assert.equal((await rows())[0].questionExtra, "Demo");
  assert(
    await p.evaluate(
      () =>
        Object.keys(localStorage).filter((k) => k.startsWith("uniflow.faq."))
          .length === 4 &&
        Object.keys(localStorage)
          .filter((k) => k.startsWith("uniflow.faq."))
          .every((k) => /^\d+$/.test(localStorage[k])),
    ),
  );
  console.log(
    "FAQ, source, feedback, handoff, matching and privacy checks passed",
  );
  await ask(message);
  await p.waitForSelector(".profileSummary");
  await click(".residence .btn");
  await p.waitForSelector("[name=residence]");
  assert.equal(await p.inputValue("[name=residence]"), "Goranboy rayonu");
  assert.equal(await p.inputValue("[name=reason]"), reason);
  assert(await p.isChecked("[value=yes]"));
  assert.equal(await p.locator("[name=years]").count(), 3);
  await click(".older summary");
  const old = await p.locator(".older option").nth(1).getAttribute("value");
  assert(old);
  await p.selectOption(".older select", old);
  await p.locator("[name=years]").first().check();
  await p.fill("[name=phone]", "0500000000");
  await click(".socialOptions summary");
  const pick = (k) => p.locator('.socialOptions [value="' + k + '"]');
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 790 });
    for (const k of [
      "family",
      "disability",
      "disability",
      "family",
      "other",
      "other",
    ]) {
      const el = pick(k);
      await el.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await p.waitForTimeout(120);
      const before = await p.evaluate(() => {
        window.stableForm = document.querySelector("form");
        return scrollY;
      });
      await el.click();
      await p.waitForTimeout(160);
      assert(before > 0);
      assert.equal(await p.evaluate(() => scrollY), before, width + " " + k);
      assert(
        await p.evaluate(
          () =>
            document.querySelector(".socialOptions").open &&
            window.stableForm === document.querySelector("form"),
        ),
      );
    }
    console.log("Selection/deselection scroll stable", width);
  }
  await pick("family").check();
  await pick("refugee").check();
  await click(".socialOptions summary");
  assert((await p.innerText(".socialOptions summary")).includes("2 seçim"));
  await click(".socialOptions summary");
  await pick("other").check();
  await click("form .btn");
  await p.waitForSelector(".customSocial [role=alert]");
  await p.fill("[name=socialOther]", "SİLİNƏCƏK");
  await pick("private").check();
  assert.equal(await p.locator("[name=social]:checked").count(), 1);
  assert.equal(await p.locator("[name=socialOther]").count(), 0);
  await click("form .btn");
  await p.waitForSelector(".pages");
  assert(!(await p.innerText(".pages")).includes("SİLİNƏCƏK"));
  await click(".formNav button");
  await click(".socialOptions summary");
  await pick("family").check();
  assert(!(await pick("private").isChecked()));
  await pick("other").check();
  assert.equal(await p.inputValue("[name=socialOther]"), "");
  await p.fill("[name=socialOther]", "Əlavə nümunə izahı.");
  await p.selectOption("header select", "ru");
  assert(await pick("family").isChecked());
  await measure();
  await click("form .btn");
  await p.waitForSelector(".pages");
  await click(".formNav button");
  await click(".socialOptions summary");
  assert(
    (await pick("family").isChecked()) && (await pick("other").isChecked()),
  );
  await click("form .btn");
  await p.waitForSelector(".pages");
  await p.check(".confirmation input");
  await click(".editBody");
  assert(!(await p.isChecked(".confirmation input")));
  const body = await p.inputValue("[name=body]");
  await p.fill(
    "[name=body]",
    body.replace("Qeyd etdiklərimi", "Yuxarıda qeyd etdiklərimi"),
  );
  await click(".bodyEditor .outlineBtn");
  await p.waitForSelector(".pages");
  assert(await p.isDisabled(".formNav .btn"));
  await p.check(".confirmation input");
  await click(".formNav .btn");
  await p.waitForSelector(".receipt");
  const ticket = (await rows())[0];
  assert.deepEqual(ticket.socialSelections, ["family", "other"]);
  assert.equal(ticket.originalMessage, message);
  const wait = p.waitForEvent("download");
  await click(".receipt .outlineBtn");
  const pdf = await getDocument({
    data: new Uint8Array(await readFile(await (await wait).path())),
  }).promise;
  let content = "";
  for (let i = 1; i <= pdf.numPages; i++)
    content += (await (await pdf.getPage(i)).getTextContent()).items
      .map((v) => v.str)
      .join(" ");
  content = content.replace(/\s+/g, " ");
  for (const part of [
    reason,
    "Goranboy rayonunda",
    "Şəhid ailəsinin üzvüyəm",
    "Əlavə nümunə izahı",
    old,
    "Yuxarıda qeyd etdiklərimi",
  ])
    assert(content.includes(part), "PDF missing " + part);
  await ask("yataqxanada qalmaq isteyirem");
  await p.waitForSelector(".duplicateRow");
  await click(".duplicateRow a:last-child");
  await p.waitForSelector(".messageBox[open]");
  assert.deepEqual(errors, []);
  console.log(
    "Residence extraction, years, selection privacy, PDF edits and duplicate workflow passed",
  );
} finally {
  await browser.close();
}
