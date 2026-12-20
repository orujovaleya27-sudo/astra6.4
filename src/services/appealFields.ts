import { calendar, validDate } from "./dates";

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ə", "e")
    .replaceAll("ı", "i");
const boundary =
  /^(?:men(?:im|e)?|biz|bu|bir|veya|son|zehmet|olmasa|yazdigim|girdiyim|haqqinda|neticeleri|kesr|ile|dersim|kursum|ucun|uzre|salam|xahis|edirem|isteyirem|aldigim|verdiyim|aldim|dunen|bugun|razi|deyil\w*|narazi\w*|yeniden|tekrar|imtahan\w*|imtahn\w*|fenn?\w*|netic\w*|qiymet\w*|bal(?:im|ar|dan|a|i|la)?\w*|apel\w*|yoxla\w*|baxil\w*|isim\w*|tarixinde|tarixli|telebe|sual\w*|etiraz\w*|exam\w*|appeal|result\w*|my|grade\w*|points|subject|экзамен\p{L}*|результат\p{L}*|оценк\p{L}*)$/u;
const spelling: Record<string, string> = {
  tehlukesizliyi: "təhlükəsizliyi",
  tehlukesizlik: "təhlükəsizlik",
  umumi: "ümumi",
  komputer: "kompüter",
  muhendisliyi: "mühəndisliyi",
  suni: "süni",
  sebekeleri: "şəbəkələri",
  nezeriyyesi: "nəzəriyyəsi",
  huquq: "hüquq",
  azerbaycan: "Azərbaycan",
  ve: "və",
  melumat: "məlumat",
  tetbiqi: "tətbiqi",
};
export function courseTitle(value: string) {
  if (value === value.toLocaleUpperCase("az") && value.length > 5)
    value = value.toLocaleLowerCase("az");
  const words = value
    .trim()
    .split(/\s+/)
    .map((w) => (Object.hasOwn(spelling, fold(w)) ? spelling[fold(w)] : w));
  const title = words.join(" ");
  if (/^(mathematical analysis|математическии анализ)$/.test(fold(title)))
    return "Riyazi analiz";
  return title.charAt(0).toLocaleUpperCase("az") + title.slice(1);
}
function valid(words: string[]) {
  return (
    words.length > 0 &&
    words.length <= 8 &&
    words.join(" ").length <= 100 &&
    words.some((w) => /\p{L}{2}/u.test(w)) &&
    words.every((w) => /^[\p{L}\d-]+$/u.test(w) && !boundary.test(fold(w))) &&
    !/^(ve|in|the|of|i|from|ders\w*|is|bal|test|kurs\w*|fen\w*)$/.test(
      fold(words.join(" ")),
    )
  );
}
// Permit one typo in a long word, but never accept a model-only course.
function aligned(a: string, b: string) {
  if (a === b || a === b + "dan" || a === b + "den") return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1)
    return false;
  let j = 0;
  while (a[j] === b[j]) j++;
  return (
    a.slice(j + Number(a.length >= b.length)) ===
    b.slice(j + Number(b.length >= a.length))
  );
}
export function extractCourse(input: string, suggestion = "") {
  const text = input.normalize("NFC");
  const model = suggestion
    .trim()
    .replace(/\s+f[əe]nn(?:i|ind[əe]n)?$/iu, "")
    .split(/\s+/);
  const tokens = fold(text).match(/[\p{L}\d-]+/gu) || [];
  if (
    valid(model) &&
    tokens.some((_, i) =>
      model.every((w, k) => aligned(tokens[i + k] || "", fold(w))),
    )
  )
    return courseTitle(model.join(" "));
  const candidates = new Set<string>();
  for (const clause of text.split(/[.,!?;:\n…]/)) {
    const words = clause.trim().split(/\s+/);
    let span: string[] = [];
    for (let i = 0; i < words.length; i++) {
      const w = words[i],
        key = fold(w),
        next = fold(words[i + 1] || "");
      if (/^(fenn?|imtahan|imtahn)/.test(key) && valid(span))
        candidates.add(courseTitle(span.join(" ")));
      if (boundary.test(key) || !/^[\p{L}-]+$/u.test(w)) {
        span = [];
        continue;
      }
      if (
        /d[ae]n$/.test(key) &&
        /^(narazi|apel|imtahan|aldigim|etiraz|yoxla)/.test(next)
      ) {
        const name = [...span, w.slice(0, -3)];
        if (valid(name)) candidates.add(courseTitle(name.join(" ")));
        span = [];
      } else span.push(w);
    }
  }
  const other = text.match(
    /(?:points in|appeal (?:my exam )?(?:in|for)|по предмету|f[əe]nn(?:in adı)?\s*:)\s+([^.!?\n,]+)/iu,
  )?.[1];
  if (other && valid(other.trim().split(/\s+/)))
    candidates.add(courseTitle(other));
  return candidates.size === 1 ? [...candidates][0] : undefined;
}
export function examDate(text: string) {
  const dates =
    text.match(/\b(?:\d{4}-\d\d-\d\d|\d{1,2}[./-]\d{1,2}[./-]\d{4})\b/g) || [];
  if (
    dates.length !== 1 ||
    /deadline|son tarix|son müraciət|срок|bu gün|bugün/i.test(text)
  )
    return;
  const day = calendar(dates[0])
    .split(/[./-]/)
    .map((v) => v.padStart(2, "0"))
    .join(".");
  if (validDate(day)) return day;
}
