import { socialOf } from "./workflows";
import { workflows, housingBody } from "./workflows";
export const universityLabels = {
  uni: "Bakı Dövlət Universiteti|Baku State University|Бакинский государственный университет",
  p0: "Apellyasiya komissiyası|Appeals committee|Апелляционная комиссия",
  p1: "Beynəlxalq əlaqələr şöbəsi|International relations office|Международный отдел",
  p2: "Yataqxana xidməti|Housing office|Отдел размещения",
  p3: "Tədris şöbəsi|Academic office|Учебный отдел",
  p4: "Maliyyə şöbəsi|Finance office|Финансовый отдел",
  p5: "Təqaüd şöbəsi|Scholarship office|Стипендиальный отдел",
  p6: "Tələbə xidmətləri|Student services|Студенческая служба",
};
import { calendar, date } from "./dates";
import type { Draft } from "./model";
export const demoProfile = {
  firstName: "Aylin",
  lastName: "Məmmədova",
  patronymic: "Elçin qızı",
  studentId: "BDU-240168",
  faculty: "Tətbiqi riyaziyyat və kibernetika",
  specialization: "Kompüter elmləri",
  academicYear: "III",
  groupNumber: "K-241",
  email: "aylin.mammadova@example.com",
  educationLevel: "Bakalavriat",
};
export type Profile = typeof demoProfile;
export const fullName = (p: Profile) =>
  [p.firstName, p.lastName, p.patronymic].filter(Boolean).join(" ");
function ordinalYear(exam: string) {
  const year = Number(calendar(exam).slice(-4))
  const end = year % 10 || year % 100 || year % 1000
  if ([3,4].includes(end)||end>=100) return "cü"
  if ([9,10,30].includes(end)) return "cu"
  if ([6,40,60,90].includes(end)) return "cı"
  return "ci"
}
export const university = {
  name: "Bakı Dövlət Universiteti",
  rector: "Məleykə Abbaszadə",
  dativeSuffix: "yə",
  recipients: [
    "",
    "Beynəlxalq əlaqələr şöbəsinə",
    "Yataqxana xidmətinə",
    "Tədris şöbəsinə",
    "Maliyyə şöbəsinə",
    "Təqaüd şöbəsinə",
    "Tələbə xidmətlərinə",
  ],
  // Prototype defaults only. Elapsed hours from submission, never from a stage change.
  resolutionHours: {
    0: 48, // Appeals
    1: 48, // International exchange

    3: 48, // Academic certificates
    4: 48, // Tuition
    5: 48, // Scholarships
    6: 48, // General inquiries
  } as Record<number, number>,
  housingChecklist: "docs",
  templates: {
    appeal: (subject: string, exam: string) =>
      calendar(exam) + "-" + ordinalYear(exam) + " il tarixində " +
      subject.trim() +
      " fənnindən verdiyim imtahanın nəticəsindən narazı olduğum üçün imtahan işimin yenidən qiymətləndirilməsini xahiş edirəm.",
    exchange: (topic: string) =>
      "Xahiş edirəm, " + topic + " barədə mənə məlumat verəsiniz.",
    housing: (reason: string, term: string) =>
      reason.replace(/[.!?]+$/, "") +
      ". Bu səbəbdən " +
      term +
      " müddətinə universitetin yataqxanasında mənə yer ayrılmasını xahiş edirəm.",
    inquiry: (topic: string) =>
      "Aşağıdakı məsələ ilə bağlı mənə məlumat verməyinizi xahiş edirəm: " +
      topic,
  },
};
export function routing(cat: number, p?: Pick<Profile, "faculty">) {
  return {
    key: workflows[cat].route,
    faculty: cat === 0 ? p?.faculty || "" : "",
  };
}
export type Department = ReturnType<typeof routing>;
export function department(d: Department, t: (k: string) => string) {
  return [d.faculty, t(d.key)].filter(Boolean).join(" · ");
}
export function application(d: Draft, p: Profile, time: number) {
  const u = university,
    c = d.cat ?? 6,
    f = d.fields,
    year =
      ["", "I", "II", "III", "IV", "V", "VI"][Number(p.academicYear)] ||
      p.academicYear;
  const recipient = [
    ...(c === 0 || (c === 2 && f.residence)
      ? [u.name + "nin rektoru", "xanım " + u.rector + u.dativeSuffix]
      : [u.name + "nin " + u.recipients[c]]),
    p.faculty.replace(/ fakültəsi$/i, "") + " fakültəsinin",
    p.specialization.replace(/ ixtisası$/i, "") + " ixtisasının",
    year + " kurs, " + p.groupNumber + " qrup tələbəsi",
    fullName(p) + " tərəfindən",
  ];
  const body = d.editedBody?.trim() || (
    c === 0
      ? u.templates.appeal(f.subject, f.date)
      : c === 1
        ? u.templates.exchange(f.topic?.trim() || "")
        : c === 2
          ? f.residence
            ? housingBody(
                f,
                fullName(p),
                p.faculty.replace(/ fakültəsi$/i, ""),
                p.specialization.replace(/ ixtisası$/i, ""),
                year,
                u.name,
                socialOf(d),
              )
            : u.templates.housing(f.housingReason, f.term)
          : u.templates.inquiry(f.topic || ""));
  return {
    recipient,
    title: c === 1 || c > 2 ? "MƏLUMAT SORĞUSU" : "ƏRİZƏ",
    salutation:
      c === 0 || (c === 2 && f.residence) ? "Hörmətli xanım Rektor!" : "",
    body,
    signature: fullName(p),
    issued: "Tarix: " + date(time, false),
  };
}
export type Application = ReturnType<typeof application> & {
  draft?: boolean;
  footer?: string[];
};
