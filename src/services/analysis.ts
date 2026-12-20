import { detectResidence } from "./workflows";
import type { Draft, Fields } from "./model";
import { examDate, extractCourse } from "./appealFields";
const keywords = [
  /\bapel+y?asi|\bapel+ya|\bappeals?\b|апелляц/,
  /mubadil[eə]|beynelxalq|erasmus|exchange|international|обмен|международ/,
  /yataqxana|dorm|housing|общежит/,
  /arayis|certificate|справк/,
  /tehsil haqq|odenis|tuition|payment|оплат/,
  /teqaud|scholarship|стипенд/,
];
export interface Analyzer {
  analyze(input: string): Promise<Draft>;
}
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ə", "e")
    .replaceAll("ı", "i");
export const analyzer: Analyzer = {
  async analyze(text) {
    await new Promise((r) => setTimeout(r, 500));
    const n = fold(text);
    const housing = detectResidence(text, n);
    if (housing) return { text, cat: 2, ...housing };
    let cat = keywords.findIndex((re) => re.test(n));
    const course = extractCourse(text);
    const exam = (!!course && cat < 0) || /imtahn|imtahan|qiymetim|neticem|exam|grade|экзам|оценк/.test(n);
    const objection =
      /narazi|yeniden.{0,24}(bax|yoxla|qiymet)|tekrar.{0,24}(bax|yoxla|qiymet)|razi deyil|etiraz|recheck|re-?evaluat|disagree|пересмотр|не соглас/.test(
        n,
      );
    if (exam && objection) cat = 0;
    if (cat < 0) cat = 6;
    const fields: Fields = {};
    if (cat === 0) {
      const date=examDate(text);
      if(date)fields.date=date;
      if(course)fields.subject=course;
    }
    if (cat === 1) {
      const location = /israil|israel|израил/.test(n) ? "İsraildəki " : "";
      const detail = /son|deadline|срок/.test(n)
        ? "son müraciət tarixi"
        : /sert|condition|услов/.test(n)
          ? "müraciət şərtləri"
          : "";
      if (location && detail)
        fields.topic = location + "mübadilə proqramının " + detail;
    }

    if (
      cat >= 3 &&
      cat <= 5 &&
      /üsulları|payment methods|оплатить|şərtləri|eligibility|условия|arayış haqqında|academic certificate|академическую справку/iu.test(
        text,
      )
    )
      fields.topic = [
        "akademik arayışın alınması",
        "təhsil haqqının ödəniş üsulları",
        "təqaüd alma şərtləri",
      ][cat - 3];
    return { text, cat, fields, detected: Object.keys(fields) };
  },
};
