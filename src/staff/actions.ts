import {live,remote,invoke,logout,refresh} from "../shared/remote";
import { policy } from "../shared/policy";
import { last, requests, type Ticket, type FileData } from "../services/model";
import { closed, placement } from "../services/workflows";
import { waitingList } from "../services/waitingList";
import { demoProfile } from "../services/university";
import {
  invitationValidityHours,
  releaseInvitation,
  expire,
  activity,
  record,
  exclusive,
  persist,
  destination,
  overdue,
} from "../shared/repository";
import type { Employee, InternalNote, Schedule } from "../shared/types";
import {
  people,
  eligible,
  permits,
  current,
  manager,
  owns,
  housing,
  dean,
  staffById,
  forwardOptions,
  waiting,
} from "./people";
import { groups } from "./assistant";
export type Command = {
  kind: string;
  id: string;
  version?: number;
  target?: string;
  body?: string;
  file?: FileData;
  stage?: number;
  meeting?: Schedule;
  ids?: string[];
  topic?: string;
  finish?: boolean;
};
export type Snapshot = {
  releases: ReturnType<typeof releases>;
  ratings: number[];
  user: Employee;
  rows: Ticket[];
  notes: InternalNote[];
  places: ReturnType<typeof inventory>;
  seen: string[];
};
export interface OfficeRepository {
  snapshot(): Snapshot;
  execute(cmd: Command): Promise<void>;
}
function requireUser() {
  const u = current();
  if (!u) throw Error("denied");
  return u;
}
function requireCondition(ok: unknown, error = "denied"): asserts ok {
  if (!ok) throw Error(error);
}
function notes(): InternalNote[] {
  return JSON.parse(localStorage.officeNotes || "[]");
}
function releases(): { id: string; actor: string; time: number }[] {
  return JSON.parse(localStorage.places || "[]");
}
export const hasReservation = (r: Ticket) =>
  placement(r) && !closed(r) &&
  (!!r.reservation || [13, 14, 15, 16, 17, 18, 23, 24].includes(last(r).status));
export function reservationType(r: Ticket) {
  const state = r.invitations?.at(-1)?.state;
  return state === "pendingInvite" || state === "acceptedInvite" ? state : "otherReserved";
}
export function inventory(rows: Ticket[]) {
  const occupied = rows.filter(
    (r) => placement(r) && last(r).status === 19,
  ).length;
  const pending = rows.filter(hasReservation).length;
  const free = releases().length;
  const legacy = rows.filter(
    (r) =>
      placement(r) &&
      !r.reservation &&
      [13, 14, 15, 16, 17, 18, 19, 23, 24].includes(last(r).status),
  ).length;
  const baseline = Math.max(0, (import.meta.env.MODE === 'demo' ? 5 : 0) - free);
  const total = Math.max(
    Number(policy().settings.capacity ?? 8 + legacy),
    occupied + baseline + pending,
  );
  return {
    total,
    occupied: occupied + baseline,
    pending,
    available: Math.max(0, total - occupied - baseline - pending),
    waiting: rows.filter(waiting).length,
  };
}
export const appointmentTypes = [
  "initialMeeting",
  "interview",
  "docReview",
  "other",
];
export function scheduleOf(r: Ticket): Schedule[] {
  if (r.scheduled) return r.scheduled;
  const a = r.appointment;
  return a
    ? [
        {
          ...a,
          owner: r.assignedEmployeeId || "",
          kind: last(r).status === 15 ? "interview" : "initialMeeting",
        },
      ]
    : [];
}
export function stages(r: Ticket) {
  const s = last(r).status;
  if (!placement(r)) return [0, 1].includes(s) ? [2] : [];
  return (
    (
      {
        10: [11],
        11: [12],
        13: [14],
        15: [16],
        16: [23],
        23: [17],
        17: [24],
        24: [18],
        18: [19],
      } as Record<number, number[]>
    )[s] || []
  );
}
function publicStatus(r: Ticket, next: number) {
  if (next !== last(r).status)
    r.history.push({ status: next, time: Date.now() });
}
function assign(r: Ticket, id: string) {
  r.assignedEmployeeId = id;
  if (last(r).status === 0) publicStatus(r, 1);
  if (last(r).status === 10) publicStatus(r, 11);
}
function restricted(r: Ticket, u: Employee) {
  const { feedback, ...view } = r;
  view.events = r.events?.filter(
    (e) => e.department === u.department || e.action === "escalated",
  );
  if (!placement(r) || owns(u, r)) return view;
  const {
    id,
    cat,
    history,
    version,
    internalId,
    assignedEmployeeId,
    department,
    notice,
    events,
    scenario,
    staffDemo,
    submittedAt,
    status,
  } = view;
  return {
    id,
    cat,
    history,
    version,
    internalId,
    assignedEmployeeId,
    department,
    notice,
    events,
    scenario,
    staffDemo,
    submittedAt,
    status,
    invitations: r.invitations,
    reservation: r.reservation,
    updatedAt: r.updatedAt,
    text: "",
    fields: {},
    intent: "placement" as const,
    profile: r.profile ? { ...r.profile, studentId: "", email: "" } : undefined,
  };
}
function executeOne(r: Ticket, u: Employee, c: Command, rows: Ticket[]) {
  const prev = last(r).status,
    body = c.body?.trim(),
    isHome = placement(r);
  requireCondition(!closed(r), "locked");
  if (c.kind === "claim" && r.assignedEmployeeId)
    throw Error("alreadyAssigned");
  requireCondition(c.version === r.version, "conflict");
  requireCondition(eligible(u, r));
  const msg = (kind: "requestInfo" | "official" | "message" | "outcome") => {
    requireCondition(body, "requiredField");
    if (c.file)
      requireCondition(
        prev !== 14 &&
          /^data:(image\/(png|jpeg)|application\/pdf);base64,/.test(c.file.url),
        "fileError",
      );
    r.messages = [
      ...(r.messages || []),
      {
        text: body,
        kind,
        time: Date.now(),
        sender: u.name,
        department: destination(r),
        file: c.file,
      },
    ];
  };
  let notice = "staffUpdate",
    target = c.target;
  if (c.kind === "claim" || c.kind === "assign") {
    const a = c.kind === "claim" ? u : staffById(c.target);
    requireCondition(c.kind === "claim" ? !r.assignedEmployeeId : manager(u));
    requireCondition(a && eligible(a, r) && a.id !== r.assignedEmployeeId);
    assign(r, a.id);
    target = a.id;
  } else if (c.kind === "ack") {
    requireCondition(manager(u) && overdue(r) && !r.acknowledgedAt);
    r.acknowledgedAt = Date.now();
    notice = "";
  } else {
    requireCondition(owns(u, r));
    switch (c.kind) {
      case "note": {
        requireCondition(body, "requiredField");
        const e = activity(r, "note", u);
        localStorage.officeNotes = JSON.stringify([...notes(), { ...e, body }]);
        return;
      }
      case "forward": {
        requireCondition(target && forwardOptions(r).includes(target));
        requireCondition(
          !scheduleOf(r).some((m) => !m.cancelled && m.at > Date.now()),
          "cancelFirst",
        );
        r.departmentId = target;
        r.department =
          target === dean
            ? { key: "dean", faculty: demoProfile.faculty }
            : { key: target, faculty: "" };
        r.acknowledgedAt = undefined;
        r.assignedEmployeeId = null;
        if (prev === 1)
          r.history.push({
            status: 1,
            time: Date.now(),
            department: destination(r),
          });
        else publicStatus(r, 1);
        notice = "n1";
        break;
      }
      case "review": {
        requireCondition(c.stage !== undefined && stages(r).includes(c.stage));
        if (c.stage === 16) {
          msg("outcome");
          r.outcome = body;
        }
        if (isHome) {
          if ([14, 16].includes(c.stage))
            requireCondition(
              !!r.appointment &&
                scheduleOf(r).some(
                  (m) =>
                    m.at === r.appointment?.at &&
                    m.phase === "held" &&
                    m.kind ===
                      (c.stage === 14 ? "initialMeeting" : "interview"),
                ),
              "scheduleFirst",
            );

          if (c.stage === 19)
            requireCondition(r.reservation || r.scenario, "noCapacity");
          Object.assign(r, waitingList.advance(r, c.stage, Date.now()));
          notice = r.notice!;
        } else {
          publicStatus(r, c.stage);
          notice = "n2";
        }
        break;
      }
      case "confirmHealth":
        requireCondition(isHome && prev === 14 && !r.healthConfirmed);
        r.healthConfirmed = true;
        notice = "healthOk";
        break;
      case "reject":
        requireCondition(isHome);
        msg("outcome");
        r.outcome = body;
        publicStatus(r, 22);
        notice = "s22";
        if (r.invitations?.length) {
          const inv = r.invitations.at(-1)!;
          if (["pendingInvite", "acceptedInvite"].includes(inv.state)) {
            inv.state = "cancelledInvite";
            inv.changed = Date.now();
          }
        }
        r.reservation = false;
        r.scheduled = scheduleOf(r).map((m) =>
          m.phase === "held"
            ? m
            : { ...m, cancelled: true, phase: "cancelled" },
        );
        r.appointment = undefined;
        break;
      case "requestInfo":
        requireCondition(![3, 4, 13, 14, 15, 20].includes(prev));
        msg("requestInfo");
        r.resumeStage = prev;
        publicStatus(r, isHome ? 20 : 3);
        notice = "n3";
        break;
      case "message":
        msg("message");
        notice = "staffMessage";
        break;
      case "official":
        requireCondition(!isHome && [0, 1, 2].includes(prev));
        msg("official");
        r.response = body!;
        publicStatus(r, 4);
        notice = "n4";
        break;
      case "complete":
        requireCondition(!isHome && prev === 4);
        publicStatus(r, 5);
        notice = "n5";
        break;
      case "held":
      case "simulateHeld":
      case "absent":
      case "meetingConfirmed":
      case "schedule":
      case "reschedule":
      case "cancelMeeting": {
        const meetings = scheduleOf(r),
          index = Number(c.target),
          previous = meetings[index];
        if (c.kind !== "schedule")
          requireCondition(
            previous && !previous.cancelled && previous.phase !== "held",
          );
        if (
          ["held", "simulateHeld", "absent", "meetingConfirmed"].includes(
            c.kind,
          )
        ) {
          requireCondition(
            previous.phase !== "absent" &&
              !(
                c.kind === "meetingConfirmed" &&
                previous.phase === "meetingConfirmed"
              ),
          );
          if (c.kind === "simulateHeld") requireCondition(import.meta.env.DEV);
          else if (c.kind !== "meetingConfirmed")
            requireCondition(previous.at <= Date.now(), "invalidMeeting");
          if (previous.kind === "initialMeeting" && r.invitations?.length)
            requireCondition(
              r.invitations.at(-1)?.state === "acceptedInvite",
              "pendingInvite",
            );
          previous.phase =
            c.kind === "absent"
              ? "absent"
              : c.kind === "meetingConfirmed"
                ? "meetingConfirmed"
                : "held";
          r.scheduled = meetings;
          notice = previous.phase;
          break;
        }
        if (c.kind === "cancelMeeting") {
          meetings[index] = {
            ...previous,
            cancelled: true,
            phase: "cancelled",
          };
          if (["initialMeeting", "interview"].includes(previous.kind)) {
            requireCondition(
              prev === (previous.kind === "interview" ? 15 : 13),
            );
            r.appointment = undefined;
            if (prev === 13) {
              releaseInvitation(r, "cancelledInvite");
            } else publicStatus(r, 14);
          }
          notice = "cancelledMeeting";
        } else {
          const m = c.meeting;
          requireCondition(
            m &&
              appointmentTypes.includes(m.kind) &&
              m.at > Date.now() &&
              Number.isFinite(m.at) &&
              m.location.trim(),
            "invalidMeeting",
          );
          const host = staffById(m.owner || u.id);
          requireCondition(
            host && eligible(host, r) && (host.id === u.id || manager(u)),
          );
          if (c.kind === "reschedule")
            requireCondition(
              previous.kind === m.kind &&
                (previous.at !== m.at ||
                  previous.location !== m.location ||
                  previous.documents !== m.documents ||
                  previous.instructions !== m.instructions ||
                  previous.owner !== host.id),
              "invalidMeeting",
            );
          requireCondition(
            !rows.some(
              (x) =>
                !closed(x) &&
                scheduleOf(x).some(
                  (a, i) =>
                    !a.cancelled &&
                    a.phase !== "held" &&
                    (a.owner === host.id ||
                      x.id === r.id ||
                      (!!r.studentId && x.studentId === r.studentId) ||
                      a.location.trim().toLowerCase() ===
                        m.location.trim().toLowerCase()) &&
                    Math.abs(a.at - m.at) < 1800000 &&
                    !(x.id === r.id && i === index && c.kind === "reschedule"),
                ),
            ),
            "meetingConflict",
          );
          const next: Schedule = {
            ...m,
            owner: host.id,
            cancelled: false,
            phase: "planned",
          };
          target = host.id;
          const specific = ["initialMeeting", "interview"].includes(m.kind);
          if (specific) {
            requireCondition(isHome);
            const status = m.kind === "interview" ? 15 : 13;
            const appointment = { ...next, state: "s" + status, custom: true };
            if (c.kind === "schedule" && prev !== status) {
              requireCondition(
                status === 13
                  ? [11, 12].includes(prev)
                  : prev === 14 && r.healthConfirmed,
              );
              if (status === 13) {
                requireCondition(inventory(rows).available > 0, "noCapacity");
                requireCondition(!r.reservation);
                r.reservation = true;
                r.invitations = [
                  ...(r.invitations || []),
                  {
                    state: "pendingInvite",
                    sent: Date.now(),
                    until: Date.now() + invitationValidityHours() * 3600000,
                  },
                ];
              }
              Object.assign(
                r,
                prev === 12
                  ? waitingList.offer(r, appointment)
                  : waitingList.advance(r, status, Date.now(), appointment),
              );
            } else {
              requireCondition(
                prev === status && (c.kind === "reschedule" || !r.appointment),
              );
              r.appointment = appointment;
            }
          }
          requireCondition(
            c.kind !== "schedule" ||
              !meetings.some(
                (x) => !x.cancelled && x.kind === m.kind && x.at >= Date.now(),
              ),
            "meetingConflict",
          );
          if (c.kind === "schedule") meetings.push(next);
          else {
            meetings[index] = {
              ...previous,
              cancelled: true,
              phase: "postponed",
            };
            meetings.push(next);
          }
          notice =
            c.kind === "reschedule"
              ? "meetingChanged"
              : prev === 12 && specific
                ? "vacancy"
                : "meetingNew";
        }
        r.scheduled = meetings;
        break;
      }
      default:
        throw Error("denied");
    }
  }
  record(r, activity(r, c.kind, u, prev, target, notice || undefined));
}
export const office: OfficeRepository = {
  snapshot() {
    if(live&&remote.office)return structuredClone(remote.office);
    const user = requireUser(),
      all = requests.list(),
      rows = all
        .filter((r) => permits(user, r))
        .map((r) => restricted(r, user));
    return {
      releases: user.department === housing ? releases() : [],
      ratings: manager(user)
        ? all
            .filter((r) => permits(user, r) && r.feedback)
            .map((r) => r.feedback!.rating)
        : [],
      user,
      rows,
      places:
        user.department === housing
          ? inventory(all)
          : { total: 0, occupied: 0, pending: 0, available: 0, waiting: 0 },
      seen: JSON.parse(localStorage.staffSeen || "{}")[user.id] || [],
      notes: notes().filter(
        (n) =>
          n.department === user.department &&
          rows.some((r) => r.id === n.requestId && owns(user, r)),
      ),
    };
  },
  execute(cmd) {
    if(live)return invoke("office",cmd);
    const actor = requireUser();
    return exclusive(() => {
      const u = requireUser();
      requireCondition(u.id === actor.id);
      const rows = requests.list();
      if (rows.map(expire).some(Boolean)) persist(rows);
      if (cmd.kind === "seen") {
        const data = JSON.parse(localStorage.staffSeen || "{}");
        data[u.id] = [...new Set([...(data[u.id] || []), ...(cmd.ids || [])])];
        localStorage.staffSeen = JSON.stringify(data);
        return;
      }
      if (cmd.kind === "release") {
        requireCondition(u.department === housing && u.available);
        const p = inventory(rows);
        requireCondition(
          p.occupied >
            rows.filter((r) => placement(r) && last(r).status === 19).length,
          "noOccupied",
        );
        localStorage.places = JSON.stringify([
          ...releases(),
          { id: crypto.randomUUID(), actor: u.id, time: Date.now() },
        ]);
        return;
      }
      if (["bulk", "exclude", "restoreMatch"].includes(cmd.kind)) {
        const batch = crypto.randomUUID();
        const restore = cmd.kind === "restoreMatch";
        const group =
          groups(
            rows
              .filter((r) => permits(u, r) && !!r.groupRemoved === restore)
              .map((r) => (restore ? { ...r, groupRemoved: false } : r)),
            u,
          ).get(cmd.topic || "") || [];
        const ids = new Set(cmd.ids);
        requireCondition(
          ids.size &&
            ids.size === cmd.ids?.length &&
            group.filter((x) => ids.has(x.id)).length === ids.size,
          "conflict",
        );
        for (const r of rows.filter((x) => ids.has(x.id))) {
          requireCondition(eligible(u, r));
          if (restore) {
            r.groupRemoved = false;
            record(r, activity(r, "restoreMatch", u));
            continue;
          }
          if (cmd.kind === "exclude") {
            r.groupRemoved = true;
            record(r, activity(r, "exclude", u));
            continue;
          }
          if (!r.assignedEmployeeId) {
            const prev = last(r).status;
            assign(r, u.id);
            record(r, { ...activity(r, "claim", u, prev, u.id), batch });
          }
          executeOne(
            r,
            u,
            { ...cmd, kind: "official", id: r.id, version: r.version },
            rows,
          );
          Object.assign(r.events!.at(-1)!, { batch, count: ids.size });
          if (cmd.finish) {
            executeOne(
              r,
              u,
              { kind: "complete", id: r.id, version: r.version },
              rows,
            );
            r.events!.at(-1)!.batch = batch;
          }
        }
      } else {
        const r = rows.find((x) => x.id === cmd.id);
        requireCondition(r && permits(u, r));
        executeOne(r, u, cmd, rows);
      }
      if (cmd.kind !== "note") persist(rows);
    });
  },
};
