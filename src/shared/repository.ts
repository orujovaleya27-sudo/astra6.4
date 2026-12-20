import {live,studentWrite} from "./remote";
import { applyPolicy, policy } from "./policy";
import { auth, requests, last, type Ticket } from "../services/model";
import { closed, placement, canWithdraw } from "../services/workflows";
import { routing } from "../services/university";
import { facultyOf } from "../services/academics";
import type { Activity, Employee } from "./types";
import { created } from "./types";
export const lockName = "uniflow.records.v2";
// Web Locks order writers. A durable revision fence also checks that this
// renderer has observed the last browser storage write before modifying it.
// Only revision metadata lives in IndexedDB, never another copy of the tickets.
let opening: Promise<IDBDatabase> | undefined;
function fence() {
  return (opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open(lockName, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("revision");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  }));
}
export const exclusive = <T>(fn: () => T) =>
  import.meta.env.MODE === "edge" ? Promise.resolve().then(fn) : navigator.locks.request(lockName, async () => {
    const db = await fence();
    // Another renderer may still be delivering storage events after lock handoff.
    // Retry only before entering the mutation, never replay a command.
    const stale = Error("conflict");
    const attempt = () =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction("revision", "readwrite");
        const store = tx.objectStore("revision"),
          get = store.get("current");
        let value: T;
        tx.oncomplete = () => resolve(value);
        tx.onabort = () => reject(tx.error || Error("conflict"));
        get.onsuccess = () => {
          try {
            const expected = get.result as string | undefined;
            const old = localStorage.getItem("officeRevision");
            // A navigation can abort IDB after localStorage published the next revision.
            // Recover only a direct successor, never an older renderer's snapshot.
            if (expected && old && expected !== old) {
              if (localStorage.officeParent !== expected) throw stale;
              store.put(old, "current");
            }
            const keys = [
              "tickets",
              "officeNotes",
              "places",
              "ufPolicy",
              "staffSeen",
            ];
            const before = keys.map((k) => localStorage.getItem(k));
            value = fn();
            if (keys.some((k, i) => localStorage.getItem(k) !== before[i])) {
              const revision = crypto.randomUUID();
              localStorage.officeParent = old || "";
              localStorage.officeRevision = revision;
              store.put(revision, "current");
            }
          } catch (e) {
            reject(e);
            tx.abort();
          }
        };
      });
    for (let retry = 0; ; retry++) {
      try {
        return await attempt();
      } catch (error) {
        if (error !== stale || retry >= 5) throw error;
        await new Promise((resolve) => setTimeout(resolve, 10 * 2 ** retry));
      }
    }
  });
export const destination = (r: Ticket) => {
  const d = r.department ?? routing(r.cat, r.profile);
  if (d.key === "dean" && r.sample && !d.faculty && !r.profile)
    return "dean:applied-math"; // original demo queue, no inferred student identity
  return d.key === "dean"
    ? "dean:" +
        (facultyOf(d.faculty || r.profile?.faculty || "")?.id ??
          "other:" + (d.faculty || r.profile?.faculty))
    : d.key;
};
export function activity(
  r: Ticket,
  action: string,
  actor: Employee | "student" | "system",
  previous = last(r).status,
  target?: string,
  visible?: string,
  time = Date.now(),
): Activity {
  return {
    id: crypto.randomUUID(),
    requestId: r.id,
    actorId:
      typeof actor === "string"
        ? actor === "student"
          ? r.studentId || "student"
          : "system"
        : actor.id,
    role: typeof actor === "string" ? actor : actor.role,
    department: destination(r),
    action,
    previous,
    next: last(r).status,
    time,
    target,
    visible,
  };
}
export function record(r: Ticket, event: Activity) {
  if (event.previous !== last(r).status || event.action === "created")
    last(r).department ??= event.department;
  r.events = [...(r.events || []), event];
  r.version = (r.version || 0) + 1;
  r.updatedAt = event.time;
  r.status = last(r).status;
  r.statusHistory = r.history;
  if (event.visible) {
    r.notice = event.visible;
    r.read = false;
  }
}
export const overdue = (r: Ticket, now = Date.now()) =>
  !closed(r) &&
  !placement(r) &&
  r.deadlinePolicy !== "availability_based" &&
  !!r.deadline &&
  r.deadline <= now;

export const invitationValidityHours = () =>
  Number(policy().settings.validity || 48); // demo only
export function releaseInvitation(
  r: Ticket,
  state: "declinedInvite" | "expiredInvite" | "cancelledInvite",
) {
  const invitation = r.invitations?.at(-1);
  if (invitation) {
    invitation.state = state;
    invitation.changed = Date.now();
  }
  r.reservation = false;
  r.appointment = undefined;
  r.scheduled = r.scheduled?.map((m) =>
    m.kind === "initialMeeting" && !m.cancelled && m.phase !== "held"
      ? { ...m, cancelled: true, phase: "cancelled" }
      : m,
  );
  r.history.push({ status: 12, time: Date.now(), department: destination(r) });
}
export function expire(r: Ticket) {
  const inv = r.invitations?.at(-1);
  if (
    inv?.state !== "pendingInvite" ||
    inv.until > Date.now() ||
    closed(r) ||
    last(r).status !== 13
  )
    return false;
  releaseInvitation(r, "expiredInvite");
  record(
    r,
    activity(
      r,
      "expiredInvite",
      "system",
      13,
      r.assignedEmployeeId || undefined,
      "expiredInvite",
    ),
  );
  return true;
}
export function evaluate() {
  if (import.meta.env.MODE !== "demo" || !localStorage.tickets) return;
  return exclusive(() => {
    const rows = requests.list();
    let changed = false;
    for (const r of rows)
      if (expire(r)) changed = true;
      else if (
        overdue(r) &&
        !r.escalatedAt &&
        policy().settings.escalate !== "no"
      ) {
        r.escalatedAt = Date.now();
        record(r, activity(r, "escalated", "system"));
        changed = true;
      }
    if (changed) persist(rows);
  }).catch(() => window.dispatchEvent(new Event("uniflow-storage-error")));
}
const changed = "uniflow-updated";
export function persist(rows: Ticket[]) {
  requests.save(rows);
  window.dispatchEvent(new Event(changed));
}
export function subscribe(refresh: () => void) {
  const storage = (e: StorageEvent) => {
    if (
      !e.key ||
      ["tickets", "officeNotes", "places", "ufPolicy", "staffSeen"].includes(
        e.key,
      )
    )
      refresh();
  };
  window.addEventListener("storage", storage);
  window.addEventListener(changed, refresh);
  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(changed, refresh);
  };
}
export function watch(refresh: () => void) {
  const stop = subscribe(refresh);
  const resume = () => {
    refresh();
    void evaluate();
  };
  const timer = window.setInterval(resume, 30000);
  window.addEventListener("focus", resume);
  document.addEventListener("visibilitychange", resume);
  resume();
  return () => {
    stop();
    window.clearInterval(timer);
    window.removeEventListener("focus", resume);
    document.removeEventListener("visibilitychange", resume);
  };
}
function belongs(r: Ticket) {
  const p = auth.current()?.profile;
  return !r.staffDemo && (!r.studentId || r.studentId === p?.studentId);
}
function studentView(rows: Ticket[]) {
  return rows
    .filter(belongs)
    .map(
      ({
        events,
        groupRemoved,
        escalatedAt,
        acknowledgedAt,
        reservation,
        assignedEmployeeId,
        ...r
      }) => r,
    );
}
export interface StudentRepository {
  list(): Ticket[];
  commit(before: Ticket[], after: Ticket[]): Promise<Ticket[]>;
}
export const studentRepository: StudentRepository = {
  list: () => studentView(requests.list()),
  commit: (before, after) => live ? studentWrite(before,after) :
    exclusive(() => {
      const rows = requests.list();
      if (policy().students[auth.current()?.profile?.studentId || ""] === "no")
        throw Error("denied");
      for (const next of after) {
        const old = before.find((x) => x.id === next.id);
        if (old === next) continue;
        const live = rows.find((x) => x.id === next.id);
        if (!old) {
          if (
            !auth.current() ||
            !next.studentId ||
            live ||
            !belongs(next) ||
            next.assignedEmployeeId ||
            next.events?.length ||
            next.response ||
            next.messages?.length ||
            next.history.length !== 1 ||
            ![0, 10].includes(last(next).status)
          )
            throw Error("conflict");
          applyPolicy(next);
          record(
            next,
            activity(
              next,
              "created",
              "student",
              last(next).status,
              undefined,
              undefined,
              created(next),
            ),
          );
          rows.unshift(next);
          continue;
        }
        if (!live || !belongs(live) || !auth.current()) throw Error("conflict");
        if (next.feedback && next.feedback !== old.feedback) {
          if (live.feedback) throw Error("conflict");
          const f = next.feedback;
          if (
            ![5, 19].includes(last(live).status) ||
            !Number.isInteger(f.rating) ||
            f.rating < 1 ||
            f.rating > 5 ||
            typeof f.text !== "string" ||
            f.text.length > 500
          )
            throw Error("conflict");
          live.feedback = { rating: f.rating, text: f.text };
          continue;
        }
        const state = next.invitations?.at(-1)?.state,
          inv = live.invitations?.at(-1);
        if (state && state !== old.invitations?.at(-1)?.state) {
          if (
            !inv ||
            inv.state !== "pendingInvite" ||
            last(live).status !== 13 ||
            live.version !== old.version ||
            !["acceptedInvite", "declinedInvite"].includes(state)
          )
            throw Error("conflict");
          if (expire(live)) continue;
          if (state === "declinedInvite") releaseInvitation(live, state);
          else {
            inv.state = "acceptedInvite";
            inv.changed = Date.now();
          }
          record(
            live,
            activity(
              live,
              state,
              "student",
              13,
              live.assignedEmployeeId || undefined,
              state,
            ),
          );
          continue;
        }
        if (
          next.read === true &&
          next.history === old.history &&
          next.messages === old.messages &&
          next.checklist === old.checklist &&
          next.mockCertificate === old.mockCertificate
        ) {
          if (live.version === old.version) live.read = true;
          continue;
        }
        if (closed(live) || live.version !== old.version)
          throw Error("conflict");
        const previous = last(live).status;
        let action = "checklist";
        if (last(next).status === 21) {
          if (!canWithdraw(live)) throw Error("conflict");
          action = "s21";
          if (inv && ["pendingInvite", "acceptedInvite"].includes(inv.state)) {
            inv.state = "cancelledInvite";
            inv.changed = Date.now();
          }
          live.reservation = false;
          if (!live.scheduled && live.appointment)
            live.scheduled = [
              {
                ...live.appointment,
                owner: live.assignedEmployeeId || "",
                kind: previous === 15 ? "interview" : "initialMeeting",
              },
            ];
          live.appointment = undefined;
          live.scheduled = live.scheduled?.map((m) => ({
            ...m,
            cancelled: m.phase === "held" ? m.cancelled : true,
          }));
          live.history.push({ status: 21, time: Date.now() });
        } else if (
          next.messages?.length !== old.messages?.length &&
          next.messages?.length
        ) {
          const m = next.messages.at(-1)!;
          if (
            m.sender ||
            m.kind ||
            (!m.text?.trim() && !m.file) ||
            previous === 14
          )
            throw Error("denied");
          live.messages = [
            ...(live.messages || []),
            { text: m.text, file: m.file, time: Date.now() },
          ];
          action = "studentReply";
          if ([3, 20].includes(previous)) {
            const status = placement(live) ? (live.resumeStage ?? 11) : 2;
            live.history.push({ status, time: m.time });
            live.resumeStage = undefined;
            live.notice = "s" + status;
          }
        } else {
          if (previous !== 14) throw Error("conflict");
          live.checklist = next.checklist;
          live.mockCertificate = next.mockCertificate;
        }
        record(
          live,
          activity(
            live,
            action,
            "student",
            previous,
            live.assignedEmployeeId || undefined,
            action === "s21" ? "s21" : undefined,
          ),
        );
      }
      persist(rows);
      return studentView(rows);
    }),
};
