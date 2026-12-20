import {live,remote} from "./remote";
import type { Employee } from "./types";
import type { Ticket } from "../services/model";
export type Fields = Record<string, string>;
export interface Policy {
  staff: Record<string, Employee & { faculty?: string; position?: string }>;
  departments: Record<string, Fields>;
  categories: Record<string, Fields>;
  routing: Record<string, Fields>;
  deadlines: Record<string, Fields>;
  students: Record<string, string>;
  states: Record<string, string>;
  settings: Fields;
  log: {
    time: number;
    actor: string;
    page: string;
    id: string;
    before: string;
    after: string;
    reason: string;
  }[];
}
export const policy = (): Policy =>
  (live?remote.config:JSON.parse(localStorage.ufPolicy || "null")) ?? {
    staff: {},
    departments: {},
    categories: {},
    routing: {},
    deadlines: {},
    students: {},
    states: {},
    settings: {},
    log: [],
  };
export function route(
  cat: number,
  text: string,
  faculty: string,
  kind: string,
  c = policy(),
) {
  const key = cat === 2 && kind === "question" ? "question" : String(cat);
  const rule = Object.entries(c.routing)
    .filter(
      ([, v]) =>
        v.active === "yes" &&
        v.category === key &&
        (!v.faculty || v.faculty === faculty) &&
        text.toLowerCase().includes(v.keyword.toLowerCase()),
    )
    .sort((a, b) => +b[1].priority - +a[1].priority)[0];
  return {
    key,
    rule: rule?.[1].title,
    dept: rule?.[1].dept || c.categories[key]?.dept,
  };
}
export function previewRoute(
  base: { key: string; faculty: string },
  cat: number,
  text: string,
  faculty: string,
  kind = "",
) {
  const { dept } = route(cat, text, faculty, kind);
  return !dept
    ? base
    : dept.startsWith("dean:")
      ? { key: "dean", faculty }
      : { key: dept, faculty: "" };
}
export function applyPolicy(r: Ticket) {
  const c = policy(),
    { key, dept } = route(
      r.cat,
      r.text,
      r.profile?.faculty || "",
      r.intent || "",
      c,
    );
  if (
    c.students[r.studentId || ""] === "no" ||
    c.categories[key]?.active === "no"
  )
    throw Error("inactive");
  if (
    c.categories[key]?.documents?.trim() &&
    r.cat !== 2 &&
    !r.file &&
    !r.attachments?.length
  )
    throw Error("inactive");
  if (dept) {
    r.department = dept.startsWith("dean:")
      ? { key: "dean", faculty: r.profile?.faculty || "" }
      : { key: dept, faculty: "" };
    r.departmentId = dept;
  }
  if (c.departments[r.department?.key || ""]?.active === "no")
    throw Error("inactive");
  const d = c.deadlines[key];
  if (d && key !== "2") {
    r.deadline =
      d.active === "yes"
        ? (r.submittedAt ?? r.history[0].time) + Number(d.hours) * 3600000
        : undefined;
    r.deadlinePolicy = r.deadline ? "fixed" : "none";
    r.resolutionDeadline = r.deadline ?? null;
    r.warningHours = +d.warning;
  }
}
