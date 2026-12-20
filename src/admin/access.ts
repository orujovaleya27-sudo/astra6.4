import {live,remote,invoke,logout,refresh} from "../shared/remote";
export const accounts = [
  { id: "super", email: "director@example.com" },
  { id: "lead", email: "leadership@example.com" },
];
export const sections = [
  ["dashboard", "ai-insights", "requests"],
  ["departments", "staff", "students", "dormitory"],
  ["categories", "routing", "deadlines", "escalations"],
  ["analytics", "satisfaction", "reports"],
  ["audit-logs", "settings"],
];
export const identity = () =>
  /^\/admin(?:\/|$)/.test(location.pathname)
    ? accounts.find((a) => a.id === (live?remote.role:sessionStorage.ufAdmin))
    : undefined;
export function allowed(page: string) {
  const u = identity();
  return (
    !!u &&
    sections.flat().includes(page) &&
    (u.id === "super" ||
      [
        "dashboard",
        "ai-insights",
        "analytics",
        "satisfaction",
        "reports",
        "dormitory",
      ].includes(page))
  );
}
export function guard(page: string) {
  if (!allowed(page)) throw Error("denied");
  return identity()!;
}
export function login(email: string, password: string, remember = false) {
  if(live)return false;
  const u = accounts.find((a) => a.email === email.trim().toLowerCase());
  if (!u || password.trim().length < 6) return false;
  sessionStorage.ufAdmin = u.id;
  if (remember) localStorage.ufRemember = u.email;
  else localStorage.removeItem("ufRemember");
  return true;
}
