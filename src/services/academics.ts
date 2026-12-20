import { demoProfile, type Profile } from "./university";
export const faculties = [
  {
    id: "applied-math",
    name: demoProfile.faculty,
    subjects: [
      "Kompüter elmləri",
      "İnformasiya təhlükəsizliyi",
      "Tətbiqi riyaziyyat",
    ],
  },
  { id: "physics", name: "Fizika", subjects: ["Fizika", "Fizika müəllimliyi"] },
  { id: "law", name: "Hüquq", subjects: ["Hüquqşünaslıq"] },
  { id: "history", name: "Tarix", subjects: ["Tarix", "Tarix müəllimliyi"] },
];
export const facultyOf = (name: string) =>
  faculties.find((f) => f.name === name);
export const academicLabels: Record<string, string> = {
  [demoProfile.faculty]:
    "Tətbiqi riyaziyyat və kibernetika|Applied Mathematics and Cybernetics|Прикладная математика и кибернетика",
  "Kompüter elmləri": "Kompüter elmləri|Computer Science|Компьютерные науки",
  "İnformasiya təhlükəsizliyi":
    "İnformasiya təhlükəsizliyi|Information Security|Информационная безопасность",
  "Tətbiqi riyaziyyat":
    "Tətbiqi riyaziyyat|Applied Mathematics|Прикладная математика",
  Fizika: "Fizika|Physics|Физика",
  "Fizika müəllimliyi":
    "Fizika müəllimliyi|Physics Education|Преподавание физики",
  Hüquq: "Hüquq|Law|Право",
  Hüquqşünaslıq: "Hüquqşünaslıq|Jurisprudence|Юриспруденция",
  Tarix: "Tarix|History|История",
  "Tarix müəllimliyi":
    "Tarix müəllimliyi|History Education|Преподавание истории",
  Bakalavriat: "Bakalavriat|Bachelor’s|Бакалавриат",
  Magistratura: "Magistratura|Master’s|Магистратура",
  Doktorantura: "Doktorantura|Doctoral|Докторантура",
};
export function choices(p: Profile): Partial<Record<keyof Profile, string[]>> {
  return {
    faculty: faculties.map((f) => f.name),
    specialization: facultyOf(p.faculty)?.subjects ?? [],
    academicYear: ["I", "II", "III", "IV", "V", "VI"],
    educationLevel: ["Bakalavriat", "Magistratura", "Doktorantura"],
  };
}
export const profileKeys = Object.keys(demoProfile) as (keyof Profile)[];
export function fieldError(k: keyof Profile, v: string) {
  if (k === "patronymic") return "";
  if (!v?.trim()) return "requiredField";
  if (k === "email" && !/^\S+@\S+\.\S+$/.test(v.trim())) return "badEmail";
  return "";
}
export const profileComplete = (p: Profile) =>
  profileKeys.every((k) => !fieldError(k, p[k]));
