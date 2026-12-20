import { policy } from "../shared/policy";
import type { Ticket } from "../services/model";
import { last } from "../services/model";
import { closed, foldHousing } from "../services/workflows";
import { service } from "../services/serviceInfo";
import { owns } from "./people";
import type { Employee } from "../shared/types";
export type T = (key: string) => string;
export interface Matcher {
  topic: (r: Ticket) => string | undefined;
}
// An allow-list of short impersonal questions. Never group by raw keyword overlap.
export const matcher: Matcher = {
  topic(r) {
    if (
      r.fields.social ||
      r.fields.socialOther ||
      r.formalApplicationSnapshot ||
      r.intent !== "question" ||
      r.cat !== 2 ||
      r.file ||
      r.attachments?.length ||
      r.questionExtra?.trim() ||
      r.messages?.length ||
      r.extra ||
      r.extraFile ||
      r.socialSelections?.length ||
      r.document
    )
      return;
    if (r.semanticTopic === "skip")return;
    if (r.semanticTopic && ["fee","start","who"].includes(r.semanticTopic))
      return r.semanticTopic;
    const q = foldHousing(r.text)
      .replace(/[?.!]+$/, "")
      .trim();
    if (
      /^(yataqxana(nin|da)?|telebe evi(nin|nde)?) (qalmaq |yasayis )?(ayliq )?(qiymeti |odenisi |haqqi )?(ne qeder(dir)?|neceye(dir)?|nece manat(di[r]?)?)$|^how much (is|does) (the )?(monthly )?(dormitory|housing) (fee|cost)$|^сколько стоит общежитие( в месяц)?$/.test(
        q,
      )
    )
      return "fee";
    if (/^(yataqxanaya|telebe evine) muraciet(ler)? ne vaxt baslayir$/.test(q))
      return "start";
    if (/^(yataqxanaya|telebe evine) kimler muraciet ede biler$/.test(q))
      return "who";
  },
};
export function historicalTopic(r: Ticket) {
  return matcher.topic({
    ...r,
    messages: r.messages?.filter((m) => !m.sender),
  });
}
export function groups(rows: Ticket[], u: Employee) {
  const map = new Map<string, Ticket[]>();
  for (const r of rows) {
    const q =
      policy().categories.question?.group === "no"
        ? undefined
        : matcher.topic(r);
    if (
      !q ||
      closed(r) ||
      r.response ||
      r.groupRemoved ||
      ![0, 1, 2].includes(last(r).status) ||
      (r.assignedEmployeeId && !owns(u, r))
    )
      continue;
    map.set(q, [...(map.get(q) || []), r]);
  }
  return map;
}
export interface ResponseProvider {
  draft: (mode: string, input: string, t: T, topic?: string) => string;
}
export const writer: ResponseProvider = {
  draft(mode, input, t, topic) {
    const text = input.trim();
    if (mode === "shorten") return text.match(/^[^.!?]+[.!?]/)?.[0] || text;
    if (/transkript|transcript|транскрипт/i.test(text)) return t("transcript");
    if (mode === "suggest" && topic)
      return (
        t("greeting") +
        " " +
        t("ra_" + topic)
          .replace("{fee}", service.monthlyFee + " " + service.currency)
          .replace("{fromDate}", t("sept"))
      );
    if (!text || mode === "suggest") return t("neutralReply");
    return (
      (mode === "clarify" ? t("clarification") : t("greeting")) +
      " " +
      text.charAt(0).toLocaleUpperCase() +
      text.slice(1) +
      (/[.!?]$/.test(text) ? "" : ".")
    );
  },
};
