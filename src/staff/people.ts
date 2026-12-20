import {live,remote,invoke,logout,refresh} from "../shared/remote";
import { policy } from "../shared/policy";
import type { Employee, Role } from "../shared/types";
import { destination, overdue } from "../shared/repository";
import { closed, placement } from "../services/workflows";
import { last, type Ticket } from "../services/model";
import { workflows } from "../services/workflows";
export const dean = "dean:applied-math",
  housing = workflows[2].route,
  exchange = workflows[1].route;
const employee = (
  id: string,
  name: string,
  email: string,
  department: string,
  categories: number[],
  role: Role = "employee",
  available = true,
): Employee => ({
  id,
  name,
  email: email + "@example.com",
  department,
  categories,
  role,
  available,
});
const defaults = [
  employee("nigar", "Nigar Əliyeva", "nigar.aliyeva", dean, [0, 6]),
  employee(
    "elvin",
    "Elvin Məmmədov",
    "elvin.mammadov",
    dean,
    [0, 6],
    "department_manager",
  ),
  employee("leyla", "Leyla Hüseynova", "leyla.huseynova", housing, [2, 6]),
  employee(
    "kamran",
    "Kamran Quliyev",
    "kamran.quliyev",
    housing,
    [2, 6],
    "department_manager",
  ),
  employee("aysel", "Aysel İbrahimova", "aysel.ibrahimova", exchange, [1, 6]),
  employee("murad", "Murad Rzayev", "murad.rzayev", dean, [0, 6]),
  employee("sara", "Sara Həsənova", "sara.hasanova", housing, [2, 6]),
  employee(
    "tural",
    "Tural Əliyev",
    "tural.aliyev",
    exchange,
    [1, 6],
    "department_manager",
  ),
  employee(
    "rena",
    "Rəna Osmanova",
    "rena.osmanova",
    "p0",
    [0],
    "department_manager",
  ),
  employee(
    "arif",
    "Arif Səlimov",
    "arif.salimov",
    "p6",
    [1, 2, 3, 4, 5, 6],
    "department_manager",
  ),
  employee(
    "lale",
    "Lalə Qasımova",
    "lale.qasimova",
    exchange,
    [1, 6],
    "employee",
    false,
  ),
];
export const people: Employee[] = [];
export function syncPeople() {
  const c = policy(),
    all = new Map((import.meta.env.MODE === 'demo' ? defaults : []).map((p) => [p.id, p]));
  for (const p of Object.values(c.staff)) all.set(p.id, p);
  people.splice(
    0,
    people.length,
    ...Array.from(all.values()).map((p) => ({
      ...p,
      available: p.available && c.departments[p.department]?.active !== "no",
    })),
  );
}
syncPeople();
window.addEventListener("uf-directory",syncPeople);
window.addEventListener("storage", (e) => {
  if (e.key === "ufPolicy") syncPeople();
});
export const staffById = (id?: string | null) =>
  people.find((x) => x.id === id);
export const current = () =>
  /^\/staff(?:\/|$)/.test(location.pathname)
    ? people.find((p) => p.available && p.id === (live?remote.employee:sessionStorage.staffUser))
    : undefined;
export const manager = (u: Employee) => u.role === "department_manager";
export const permits = (u: Employee, r: Ticket) =>
  destination(r) === u.department &&
  u.categories.includes(r.cat) &&
  (!placement(r) || u.department === housing);
export const owns = (u: Employee, r: Ticket) =>
  manager(u) || r.assignedEmployeeId === u.id;
export const eligible = (u: Employee, r: Ticket) =>
  u.available && permits(u, r);
export const dueSoon = (r: Ticket) =>
  !closed(r) &&
  !placement(r) &&
  !!r.deadline &&
  !overdue(r) &&
  r.deadline <= Date.now() + (r.warningHours ?? 12) * 3600000;
export const done = (r: Ticket) => [5, 19, 22].includes(last(r).status);
export const pendingClosure = (r: Ticket) => last(r).status === 4;
export const unresolved = (r: Ticket) => !closed(r) && !pendingClosure(r);
export const workloadStage = (r: Ticket) =>
  done(r) ? "finished" : closed(r) ? "archive" : pendingClosure(r) ? "pendingClosure"
    : r.assignedEmployeeId ? "working" : "awaitWork";
export const initial = (r: Ticket) =>
  !r.assignedEmployeeId && [0, 1, 10].includes(last(r).status);
export const waiting = (r: Ticket) => placement(r) && last(r).status === 12;
export const submitted = (r: Ticket) => r.submittedAt ?? r.history[0].time;
export const weights = { active: 1, overdue: 2, soon: 1 };
export function load(u: Employee, rows: Ticket[]) {
  const owned = rows.filter((r) => r.assignedEmployeeId === u.id),
    active = owned.filter(unresolved),
    late = active.filter((r) => overdue(r)).length,
    soon = active.filter(dueSoon).length;
  return {
    count: active.length,
    late: owned.filter(r => overdue(r)).length,
    soon: owned.filter(dueSoon).length,
    finished: owned.filter(done),
    score:
      active.length * weights.active +
      late * weights.overdue +
      soon * weights.soon,
  };
}
export function suggest(r: Ticket, rows: Ticket[]) {
  return people
    .filter((u) => eligible(u, r) && !manager(u))
    .map((u) => ({ u, ...load(u, rows) }))
    .sort((a, b) => a.score - b.score)[0];
}
export const destLabel = (key: string) => (key === dean ? "mathOffice" : key);
export function forwardOptions(r: Ticket) {
  if (placement(r) || closed(r) || [3, 4].includes(last(r).status)) return [];
  const ids =
    r.cat === 0
      ? [dean, "p0"]
      : r.cat === 2
        ? [housing, "p6"]
        : r.cat === 1
          ? [exchange, "p6"]
          : [dean, housing, exchange, "p6"];
  return ids.filter(
    (id) =>
      id !== destination(r) &&
      people.some(
        (u) =>
          u.department === id && u.categories.includes(r.cat) && u.available,
      ),
  );
}
