import {live,remote,logout} from "../shared/remote";
import { policy as settingsPolicy } from "../shared/policy";
import type { Operations } from "../shared/types";
import {
  workflows,
  sanitizeResidence,
  socialOf,
  validOther,
  housingValid,
  type Intent,
  type WorkflowData,
} from "./workflows";
import { service } from "./serviceInfo";
import { date } from "./dates";
import { facultyOf, profileComplete } from "./academics";
import { MockSimaSignatureService } from "./MockSimaSignatureService";
import { validDate } from "./dates";
import {
  type Profile,
  type Application,
  type Department,
  university,
  routing,
  application,
  demoProfile,
} from "./university";
export type FileData = { name: string; url: string };
export type Fields = Record<string, string>;
export type Draft = {
  aiWarning?:string; aiExplanation?:string; aiUncertain?:boolean;
  socialSelections?: string[];
  editedBody?: string;
  questionExtra?: string;
  manualFields?: string[];
  direct?: boolean;
  intent?: Intent;
  text: string;
  file?: FileData;
  cat?: number;
  analyzedText?: string;
  detected?: string[];
  fields: Fields;
};
export type Ticket = Draft &
  Operations &
  WorkflowData &
  Partial<
    Omit<
      AppealRecord,
      "escalationStatus" | "statusHistory" | "category" | "confirmationMethod"
    >
  > & {
    category?: "APPEAL" | "RESIDENCE" | "RESIDENCE_INQUIRY";
    confirmationMethod?: "SIMA_DEMO" | "ACCURACY_CHECK" | "NONE";
    statusHistory?: { time: number; status: number }[];
    id: string;
    cat: number;
    history: { department?: string; status: number; time: number }[];
    sample?: boolean;
    extra?: string;
    extraFile?: FileData;
    storedPdf?: FileData;
    read?: boolean;
    author?: string;
    studentId?: string;
    profile?: Profile;
    document?: Application;
    department?: Department;
    submittedAt?: number;
    confirmedAt?: number;
    status?: number;
    deadline?: number;
  };
export type User = { name: string; email: string; profile?: Profile };
interface AuthService {
  current(): User | null;
  login(user: User): void;
  logout(): void;
}
export const auth: AuthService = {
  current: () => live ? remote.user || null : JSON.parse(localStorage.user || "null"),
  login: (user) => live ? undefined : (localStorage.user = JSON.stringify(user)),
  logout: () => live ? void logout() : localStorage.removeItem("user"),
};
export const blank: Draft = { text: "", fields: {} };
export const steps = (s: number) =>
  [0, 1, 2, 3, 4, 5].filter((n) => n <= s && (n !== 3 || s === 3));
export const last = (r: Ticket) => r.history.at(-1)!;
const samples: Ticket[] = [3, 2, 1, 4, 5, 0].map((s, i): Ticket => ({
  id: "UF-" + (1074 - i),
  cat: [2, 0, 1, 3, 5, 4][i],
  text: "",
  sample: true,
  read: i > 3,
  fields: i === 1 ? { subject: "Riyazi analiz", date: "20.04.2026" } : {},
  history: steps(s).map((status, k) => ({
    status,
    time: Date.parse("2026-05-12T09:30:00+04:00") - 86400000 * i + 3600000 * k,
  })),
}));
export interface RequestStore {
  list(): Ticket[];
  save(rows: Ticket[]): void;
}
export function completionDeadline(
  category: number,
  submittedAt: number,
  limits = university.resolutionHours,
) {
  if (category === 2) return undefined;
  const hours = limits[category];
  return Number.isFinite(hours) && hours > 0
    ? submittedAt + hours * 3600000
    : undefined;
}
export const requests: RequestStore = {
  list: () => {
    if(live)return structuredClone(remote.rows||[]);
    const rows: Ticket[] = localStorage.tickets
      ? JSON.parse(localStorage.tickets)
      : structuredClone(samples);

    for (const r of rows) {
      r.profile ??= r.studentProfileSnapshot;
      r.document ??= r.formalApplicationSnapshot;
      if (!r.internalId) {
        r.internalId = crypto.randomUUID();
      }
      if (
        r.cat === 2 &&
        !(r.intent === "question" && r.deadlinePolicy === "fixed" && r.deadline)
      ) {
        delete r.deadline;
        r.resolutionDeadline = null;
        r.deadlinePolicy =
          r.intent === "question" ? "none" : service.deadlinePolicy;
        if (!r.intent) {
          r.intent = "placement";
          r.history = r.history.map((e) => ({
            ...e,
            status: [10, 11, 11, 20, 4, 5][e.status] ?? e.status,
          }));
          r.status = last(r).status;
          r.statusHistory = r.history;
        }
      } else if (r.deadline == null && r.deadlinePolicy !== "none") {
        r.deadline =
          r.resolutionDeadline ??
          completionDeadline(r.cat, r.submittedAt ?? r.history[0].time);
      }
      if (r.attachments) r.file = r.attachments[0];
    }
    // Migrations are persisted by the next serialized mutation.
    return rows;
  },
  save: (rows) => {
    if(live)throw Error("denied");
    if (new Set(rows.map((r) => r.id)).size !== rows.length)
      throw Error("Duplicate request");
    localStorage.tickets = JSON.stringify(
      rows.map((r) =>
        r.attachments
          ? {
              ...r,
              file: undefined,
              updatedAt: r.updatedAt ?? last(r).time,
              statusHistory: r.history,
              status: last(r).status,
            }
          : r,
      ),
    );
  },
};
export function profileOf(user: User | null): Profile {
  if (user?.profile) return user.profile;
  if(live)return {...Object.fromEntries(Object.keys(demoProfile).map(k=>[k,""])),email:user?.email||""} as Profile;
  if (!user && localStorage.demoProfile)
    return JSON.parse(localStorage.demoProfile);
  const [firstName, ...last] = user?.name?.trim().split(/\s+/) || [];
  return {
    ...demoProfile,
    firstName: firstName || demoProfile.firstName,
    lastName: last.join(" ") || demoProfile.lastName,
    email: user?.email || demoProfile.email,
  };
}
export function newId() {
  if(import.meta.env.MODE!=="demo")return "UF-"+date(Date.now(),false).slice(-4)+"-"+crypto.randomUUID();
  const year = date(Date.now(), false).slice(-4),
    key = "sequence." + year;
  const stored: Ticket[] = JSON.parse(localStorage.tickets || "[]");
  let n = Number(localStorage.getItem(key) || 0);
  for (const row of stored)
    if (row.id.startsWith("UF-" + year + "-"))
      n = Math.max(n, Number(row.id.split("-")[2]) || 0);
  localStorage.setItem(key, String(++n));
  return "UF-" + year + "-" + String(n).padStart(6, "0");
}
export type SubmittedRequest = Ticket &
  Required<
    Pick<
      Ticket,
      | "studentId"
      | "profile"
      | "document"
      | "department"
      | "submittedAt"
      | "confirmedAt"
      | "status"
    >
  >;
function buildTicket(
  d: Draft,
  p: Profile,
  document: Application,
  id: string,
  confirmedAt: number,
): SubmittedRequest {
  const time = Date.now(),
    cat = d.cat ?? 6;
  if (!confirmedAt || confirmedAt > time || !complete(cat, d.fields))
    throw Error("Invalid submission");
  return structuredClone({
    ...d,
    internalId: crypto.randomUUID(),
    requestId: id,
    deadlinePolicy: "fixed",
    resolutionDeadline: completionDeadline(cat, time),
    id,
    cat,
    studentId: p.studentId,
    profile: p,
    document,
    department: routing(cat, p),
    confirmedAt,
    submittedAt: time,
    status: 0,
    history: [{ status: 0, time }],
    deadline: completionDeadline(cat, time),
  });
}
export const required = (cat: number) => [
  ...new Set([
    ...workflows[cat].required,
    ...(settingsPolicy().categories[String(cat)]?.fields || "")
      .split(",")
      .map((x) => x.trim())
      .filter((x) => ["topic", "date", "subject"].includes(x)),
  ]),
];
export function complete(cat: number, f: Fields) {
  if (cat === 2) return housingValid(f);
  return required(cat).every(
    (k) => f[k]?.trim() && (k !== "date" || validDate(f.date)),
  );
}
export function sampleDocument(r: Ticket) {
  if (!r.sample) return;
  // Legacy fixtures without a submission snapshot can only show recorded facts.
  return {
    recipient: [],
    title: r.id,
    salutation: "",
    body:
      [r.text, r.fields.subject, r.fields.date].filter(Boolean).join("\n") ||
      r.id,
    signature: "—",
    issued: new Date(r.history[0].time).toISOString().slice(0, 10),
  };
}
export interface AppealRecord {
  requestId: string;
  studentId: string;
  studentProfileSnapshot: Profile;
  originalMessage: string;
  category: "APPEAL";
  subject: string;
  examinationDate: string;
  formalApplicationText: string;
  formalApplicationSnapshot: Application;
  templateVersion: string;
  departmentId: string;
  facultyId: string;
  assignedEmployeeId: null | string;
  confirmationMethod: "SIMA_DEMO";
  confirmationStatus: "CONFIRMED";
  confirmedAt: number;
  submittedAt: number;
  updatedAt: number;
  status: number;
  statusHistory: Ticket["history"];
  attachments: FileData[];
  response: null | string;
  priority: "NORMAL";
  escalationStatus: "NONE";
  isDemo: true;
  isLegallySigned: false;
}
export const confirmationInput = (d: Draft, p: Profile, doc: Application) =>
  JSON.stringify([d, p, doc, routing(0, p)]);
export function createAppeal(
  d: Draft,
  p: Profile,
  doc: Application,
  session: MockSimaSignatureService,
) {
  if (
    d.cat !== 0 ||
    !complete(0, d.fields) ||
    !profileComplete(p) ||
    !doc.draft
  )
    throw Error("Incomplete appeal");
  const confirmedAt = session.consume(confirmationInput(d, p, doc));
  const id = newId(),
    finalDoc: Application = {
      ...doc,
      draft: false,
      footer: [
        "Müraciət nömrəsi: " + id,
        "Təsdiq üsulu: SİMA İmza (demo)",
        "Təsdiq tarixi: " + date(confirmedAt),
        "Demonstrasiya sənədidir. Hüquqi qüvvəyə malik elektron imza yaradılmayıb.",
      ],
    };
  const r = buildTicket(d, p, finalDoc, id, confirmedAt);
  const facultyId = facultyOf(p.faculty)?.id ?? "other:" + p.faculty;
  const record: AppealRecord = {
    requestId: id,
    studentId: r.studentId,
    studentProfileSnapshot: r.profile,
    originalMessage: r.text,
    category: "APPEAL",
    subject: r.fields.subject,
    examinationDate: r.fields.date,
    formalApplicationText: [
      ...finalDoc.recipient,
      finalDoc.title,
      finalDoc.salutation,
      finalDoc.body,
      finalDoc.signature,
      finalDoc.issued,
      ...finalDoc.footer!,
    ].join("\n"),
    formalApplicationSnapshot: r.document,
    templateVersion: "BDU-appeal-1.2",
    departmentId: r.department.key + ":" + facultyId,
    facultyId,
    assignedEmployeeId: null,
    confirmationMethod: "SIMA_DEMO",
    confirmationStatus: "CONFIRMED",
    confirmedAt,
    submittedAt: r.submittedAt,
    updatedAt: r.submittedAt,
    status: 0,
    statusHistory: r.history,
    attachments: r.file ? [r.file] : [],
    response: null,
    priority: "NORMAL",
    escalationStatus: "NONE",
    isDemo: true,
    isLegallySigned: false,
  };
  return { ...r, ...record };
}
export function createTicket(
  d: Draft,
  p: Profile,
  doc: Application,
  id: string,
  time: number,
) {
  if (d.cat === 0 || d.cat === 2)
    throw Error("Appeals require demo confirmation");
  return buildTicket(d, p, doc, id, time);
}
export function residenceTicket(
  d: Draft,
  p: Profile,
  doc: Application | undefined,
  confirmedAt: number,
  id = newId(),
  time = Date.now(),
): Ticket {
  const formal = d.intent === "placement";
  if (formal) {
    d = sanitizeResidence(d);
    if (socialOf(d).includes("other") && !validOther(d.fields.socialOther))
      throw Error("Invalid description");
  } else
    d = {
      cat: 2,
      text: d.text,
      intent: d.intent,
      fields: {},
      questionExtra: d.questionExtra,
    };
  if (
    d.cat !== 2 ||
    (!formal && d.intent !== "question") ||
    !confirmedAt ||
    confirmedAt > time ||
    (formal
      ? !doc || !housingValid(d.fields) || !profileComplete(p)
      : !d.text.trim())
  )
    throw Error("Incomplete residence request");
  const status = formal ? 10 : 0,
    history = [{ status, time }],
    dept = routing(2, p);
  const snapshot = doc ? { ...doc, draft: false } : undefined;
  return structuredClone({
    ...d,
    internalId: crypto.randomUUID(),
    id,
    requestId: id,
    cat: 2,
    category: formal ? "RESIDENCE" : "RESIDENCE_INQUIRY",
    studentId: p.studentId,
    profile: p,
    studentProfileSnapshot: p,
    document: snapshot,
    formalApplicationSnapshot: snapshot,
    originalMessage: d.text,
    submittedAt: time,
    updatedAt: time,
    confirmedAt,
    confirmationMethod: formal ? "ACCURACY_CHECK" : "NONE",
    confirmationStatus: formal ? "CONFIRMED" : undefined,
    department: dept,
    departmentId: dept.key,
    assignedEmployeeId: null,
    history,
    status,
    statusHistory: history,
    resolutionDeadline: null,
    deadlinePolicy: formal ? service.deadlinePolicy : "none",
    isDemo: true,
    isLegallySigned: false,
    attachments: [],
    file: undefined,
    notice: "s" + status,
  });
}
