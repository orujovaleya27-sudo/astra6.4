import type {Message} from '../shared/types';import { conditions } from "../locales/conditions";
import { service, matchInfo } from "./serviceInfo";
import type { Draft, Fields, Ticket } from "./model";
export type Intent = "placement" | "question" | "followup" | "choose";
export type Appointment = {custom?:boolean;
  at: number;
  location: string;
  documents: string;
  instructions: string;
  state: string;
};
export type WorkflowData = {
  internalId?: string;
  scenario?: boolean;
  deadlinePolicy?: "availability_based" | "none" | "fixed";
  resolutionDeadline?: number | null;
  appointment?: Appointment;
  checklist?: string[];
  mockCertificate?: boolean;
  notice?: string;
  messages?:Message[];
};
const standard = {
  route: "p6",
  stages: [0, 1, 2, 4, 5],
  confirmation: "accuracy",
  deadline: "fixed",
  withdraw: [0, 1, 2, 3],
  required: ["topic"],
};
export const residence = {
  route: service.department,
  stages: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
  confirmation: "accuracy",
  deadline: service.deadlinePolicy,
  withdraw: [10, 11, 12, 13, 14, 15, 20],
  required: ["residence", "phone", "reason", "previous"],
  social: [...service.priority.flatMap((g) => g.choices), "other", "private"],
  checks: service.documents.health,
};
export const workflows = [
  {
    ...standard,
    route: "dean",
    required: ["subject", "date"],
    confirmation: "SIMA_DEMO",
  },
  { ...standard, route: "p1" },
  residence,
  { ...standard, route: "p3" },
  { ...standard, route: "p4" },
  { ...standard, route: "p5" },
  standard,
];
export const placement = (r: Draft) => r.cat === 2 && r.intent !== "question";
export function policy(r: Draft) {
  return r.cat === 2 && !placement(r)
    ? { ...standard, route: residence.route, deadline: "none" }
    : workflows[r.cat ?? 6];
}
export const closed = (r: Ticket) =>
  [5, 19, 21, 22].includes(r.history.at(-1)!.status);
export const canWithdraw = (r: Ticket) =>
  policy(r).withdraw.includes(r.history.at(-1)!.status);
export function socialOf(d: Draft): string[] {
  const list = d.socialSelections ?? (d.fields.social ? [d.fields.social] : []);
  return list.includes("private")
    ? ["private"]
    : [...new Set(list.filter((id) => residence.social.includes(id)))];
}
export const validOther = (text = "") =>
  text.length <= 500 && (text.match(/\p{L}/gu)?.length ?? 0) >= 3;
export const sessionEnd = () => {
  const now = new Date(Date.now() + 14400000);
  return now.getUTCFullYear() + (now.getUTCMonth() >= 8 ? 1 : 0);
};
export function yearOptions(year: string) {
  const count = ["", "I", "II", "III", "IV", "V", "VI"].indexOf(year);
  const end = sessionEnd();
  return Array.from(
    { length: count > 0 ? count : Math.min(6, Number(year) || 1) },
    (_, i) => end - i - 1 + "–" + (end - i),
  );
}
export function validYear(y: string) {
  const [start, end] = y.split("–").map(Number);
  return (
    /^\d{4}–\d{4}$/.test(y) &&
    start >= 1919 &&
    end === start + 1 &&
    end <= sessionEnd()
  );
}
export function sanitizeResidence(d: Draft) {
  const socialSelections = socialOf(d);
  const fields = { ...d.fields };
  delete fields.social;
  if (!socialSelections.includes("other")) delete fields.socialOther;
  if (fields.previous !== "yes") delete fields.years;
  return { ...d, fields, socialSelections };
}
export const validPhone = (s: string) =>
  /^(?:\+994|0)[1-9]\d{8}$/.test(s.replace(/[ ()-]/g, ""));
export function housingValid(f: Fields) {
  return (
    residence.required.every((k) => f[k]?.trim()) &&
    validPhone(f.phone) &&
    ["yes", "no"].includes(f.previous) &&
    (f.previous === "no" || (!!f.years && f.years.split(",").every(validYear)))
  );
}
export function future(r: Ticket) {
  if (closed(r)) return [];
  const flow = policy(r).stages;
  const index = Math.max(
    ...r.history.map((e) =>
      e.status === 23 ? 6 : e.status === 24 ? 7 : flow.indexOf(e.status),
    ),
  );
  return flow.slice(index + 1).filter((s) => s !== 12);
}
export const foldHousing = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ə", "e")
    .replaceAll("ı", "i")
    .replace(/\s+/g, " ")
    .trim();
export function detectResidence(
  text: string,
  normalized: string,
): { intent: Intent; fields: Fields } | undefined {
  const n = foldHousing(normalized);
  if (
    !/yata[qgkx]+ana|yataqxana|telebe ev|telebe yatag|qalma[gq]a yer|kiraye ev|dorm|housing|residence hall|общежит/.test(
      n,
    )
  )
    return;
  const faq = matchInfo(n);
  if (
    !faq.hits.some((q) => q.id === "track") &&
    /status|muracietim|muracietin veziyyet|muraciet etmisem|novbe|my application|мо[ея] заяв|статус|очеред/.test(
      n,
    )
  )
    return { intent: "followup", fields: {} };
  const apply =
    /qalmaq|yerlesmek|yerlesdirilme|muraciet et(me[kgy]|mek)|yasamaq|yerim yox|kiraye ev.*imkan|yer iste|apply for|would like|need |хочу|посел/.test(
      n,
    );
  const asking =
    /\?|varmi|ne vaxt|ne qeder|nece |hansi|melumat|bileremmi|when|how |available|сколько|когда/.test(
      n,
    );
  if (faq.direct || asking || (!apply && faq.matched))
    return { intent: "question", fields: {} };
  if (!apply)
    return {
      intent: "choose",
      fields: /qalmamisam|yasamamisam/.test(n) ? { previous: "no" } : {},
    };
  const f: Fields = {};
  const district = text.match(
    /([\p{L}-]+)\s+(rayonunda|şəhərində|seherinde)(?:n|\s+ya[şs]ay[ıi]ram)/iu,
  );
  if (district)
    f.residence =
      district[1] +
      (foldHousing(district[2]).startsWith("r") ? " rayonu" : " şəhəri");
  const phone = text.match(/(?:\+994|\b0)(?:[ ()-]*\d){9}(?!\d)/)?.[0];
  if (phone && validPhone(phone)) f.phone = phone;
  const parts =
    text
      .replace(phone || "", "")
      .match(/[^.!?\n]+[.!?]*/g)
      ?.map((v) => v.trim())
      .filter(Boolean) ?? [];
  const reasons: string[] = [];
  for (const part of parts) {
    const s = foldHousing(part);
    const history = /yata[qgkx]+ana|telebe ev|evvel|kecmis/.test(s);
    const negative = /yasamamisam|qalmamisam|yasamirdim|qalmirdim/.test(s);
    const positive = /yasamisam|qalmisam|yasayirdim|qalirdim/.test(s);
    if (history && (negative || positive)) {
      if (negative || !f.previous) f.previous = negative ? "no" : "yes";
      if (
        !/amma|lakin|cunki|imkan|maddi|mesafe|sebeb|gore|ehtiyac|cetindir/.test(
          s,
        ) &&
        !s.includes(",")
      )
        continue;
    }
    if (district && /^\S+ (rayonunda|seherinde) yasayiram[.!]*$/.test(s))
      continue;
    if (
      /^(yeniden )?(universitetin )?(telebe evinde|yataqxanada|yataqxanaya|telebe evine) (qalmaq|yerlesmek|muraciet etmek|yasamaq) isteyirem[.!]*$/.test(
        s,
      )
    )
      continue;
    if (/^(elaqe|telefon|nomre)[\p{L} :.-]*$/u.test(s) && phone) continue;
    reasons.push(part);
  }
  if (f.previous === "yes")
    f.years = [
      ...new Set(
        (text.match(/\d{4}\s*[-–/]\s*\d{4}/g) || [])
          .map((v) => v.replace(/\s/g, "").replace(/[-/]/, "–"))
          .filter(validYear),
      ),
    ].join(",");
  if (reasons.length) f.reason = reasons.join(" ");
  else if (district)
    f.reason =
      district[1] +
      (foldHousing(district[2]).startsWith("r") ? " rayonunda" : " şəhərində") +
      " yaşayıram.";
  else f.reason = "Tələbə evində qalmaq istəyirəm.";
  if (
    /^(i come from out of town and would like to live in a university dormitory|я из другого города и хочу поселиться в университетском общежитии)[.!]?$/.test(
      n,
    )
  )
    f.reason = "Rayondan gəlmişəm.";
  return { intent: "placement", fields: f };
}
export function housingBody(
  f: Fields,
  name: string,
  faculty: string,
  specialization: string,
  year: string,
  uni: string,
  choices: string[] = [],
) {
  const sentence = (s: string) =>
    s?.trim() ? s.trim().replace(/[.!?]+$/, "") + "." : "";
  const location = f.residence.trim();
  const live = location
    .replace(/ rayonu$/i, " rayonunda")
    .replace(/ şəhəri$/i, " şəhərində");
  const address = live + " yaşayıram.";
  const facts = [
    live !== location ? address : "Daimi yaşayış yerim: " + sentence(location),
    sentence(f.reason),
    sentence(f.additional),
  ];
  if (!choices.includes("private"))
    for (const id of choices)
      facts.push(
        sentence(
          id === "other"
            ? f.socialOther
            : conditions[("pick_" + id) as keyof typeof conditions]?.split(
                "|",
              )[0],
        ),
      );
  const previous =
    f.previous === "yes" && f.years
      ? "Bildirmək istəyirəm ki, " +
        f.years.split(",").join(", ") +
        (f.years.includes(",") ? " tədris illərində" : " tədris ilində") +
        " universitetin Tələbə evində yaşayış yeri ilə təmin olunmuşam."
      : "";
  return [
    "Mən, " +
      name +
      ", " +
      uni +
      "nin " +
      faculty +
      " fakültəsinin " +
      specialization +
      " ixtisası üzrə " +
      year +
      " kurs tələbəsiyəm.",
    ...new Set(
      facts.filter((v) => v && v !== "Tələbə evində qalmaq istəyirəm."),
    ),
    previous,
    "Qeyd etdiklərimi nəzərə alaraq, " +
      uni +
      "nin Tələbə evində yerləşdirilməyimi Sizdən xahiş edirəm.",
    "Əlaqə nömrəsi: " + f.phone,
  ]
    .filter(Boolean)
    .join("\n");
}
