export type Source = "published" | "team" | "combined";
export interface Faq {
  id: string;
  question: string;
  answer: string;
  source: Source;
  match: RegExp;
}
export interface ServiceInfo {
  title: string;
  description: string;
  monthlyFee: number;
  currency: string;
  eligibility: string;
  start: { day: number; month: number };
  registration: string;
  documents: Record<string, string[]>;
  priority: { label: string; choices: string[] }[];
  faq: Faq[];
  sourceUrl: string;
  department: string;
  deadlinePolicy: "availability_based";
  updated: string;
}
export interface ServiceReader {
  read(): ServiceInfo;
}
const faq = (id: string, source: Source, match: RegExp): Faq => ({
  id,
  source,
  match,
  question: "rq_" + id,
  answer: "ra_" + id,
});
const data: ServiceInfo = {
  title: "c2",
  description: "d2",
  monthlyFee: 75,
  currency: "AZN",
  eligibility: "eligibleStudents",
  start: { day: 1, month: 9 },
  registration: "ra_baku",
  documents: {
    initial: ["ra_initial"],
    health: ["xray", "screen", "blood", "doctor", "certificate"],
  },
  priority: [
    { label: "groupFamily", choices: ["family", "veteran"] },
    { label: "groupDisability", choices: ["disability"] },
    { label: "groupCare", choices: ["care"] },
    { label: "groupRefugee", choices: ["refugee"] },
    { label: "groupSocial", choices: ["income"] },
  ],
  sourceUrl:
    "https://bdu.co.az/sosial-fealiyyet/telebe-seherciyii/telebe-evi-ne-muraciet-qaydalari",
  department: "housingOffice",
  deadlinePolicy: "availability_based",
  updated: "2026-12-19",
  faq: [
    faq(
      "who",
      "published",
      /kimler|kim muraciet|who can|eligible students|кто может/,
    ),
    faq(
      "fee",
      "team",
      /qiymet|odenis|manat|ayliq|yasayis haqq|nece pul|cost|fee|rent|price|сколько стоит|стоим|оплат|манат/,
    ),
    faq(
      "baku",
      "team",
      /baki.{0,25}qeydiyyat|qeydiyyat.{0,16}baki|baku.{0,20}regist|regist.{0,20}baku|бакинск.{0,12}регистрац|прописк.{0,18}баку|регистрац.{0,18}баку/,
    ),
    faq(
      "start",
      "combined",
      /ne vaxt bas|ne zaman bas|baslan|baslay|hansi tarix|sentyabr|start|when.{0,20}apply|начин|начал|сентябр/,
    ),
    faq(
      "initial",
      "combined",
      /ilkin|sened|erize|documents|paperwork|документ|заявлени/,
    ),
    faq(
      "medical",
      "team",
      /tibb|saglamliq|muayine|rentgen|qan analizi|medical|health|медицин|справк|анализ/,
    ),
    faq(
      "waiting",
      "team",
      /yer (?:olmasa|olmad|yoxdursa)|gozleme|waiting list|if there (?:is|are) no|если нет|список ожидания/,
    ),
    faq("interview", "team", /musahibe|interview|собеседован/),
    faq(
      "finish",
      "team",
      /nece tamam|muqavile|muhasibat|contract|accounting|договор|бухгалтер/,
    ),
    faq(
      "again",
      "team",
      /yeniden muraciet.*biler|tekrar muraciet|apply again|повторно/,
    ),
    faq("track", "team", /nece izle|nece yoxla|how.{0,12}track|как отследить/),
    faq(
      "duration",
      "team",
      /nece gun|ne qeder vaxt|muddet|nece vaxt|how long|сколько дней|срок/,
    ),
  ],
};
export const residenceInfo: ServiceReader = { read: () => data };
export const service = residenceInfo.read();
export function matchInfo(n: string, info = service) {
  const overview =
    /qebul qayda|qebul sert|sertler|nece muraciet|how (?:do i |can i |to )?apply|conditions|услови|как подать/.test(
      n,
    );
  const priority = /ustunluk|priorit|приоритет/.test(n);
  const direct =
    /bos yer (?:var|qal|movcud)|yer var|yer olacaq|meni qebul|mene yer|menim sans|room available|available rooms?|availability now|vacanc|есть ли места|свободн.{0,8}мест/.test(
      n,
    );
  let hits = info.faq.filter((q) => q.match.test(n));
  if (hits.some((q) => q.id === "medical") && !/ilkin|initial|первич/.test(n))
    hits = hits.filter((q) => q.id !== "initial");
  if (direct)
    hits = hits.filter((q) => !["waiting", "duration"].includes(q.id));
  if (overview)
    hits = hits.filter(
      (q) => !["who", "initial", "fee", "start"].includes(q.id),
    );
  return {
    overview,
    priority,
    hits,
    direct,
    matched: overview || priority || hits.length > 0,
  };
}
export function countInfo(
  event: "displayed" | "helpful" | "handoffs" | "unmatched",
  amount = 1,
) {
  try {
    const k = "uniflow.faq." + event;
    localStorage.setItem(
      k,
      String(Number(localStorage.getItem(k) || 0) + amount),
    );
  } catch {
    /* Optional counters never block requests. */
  }
}
