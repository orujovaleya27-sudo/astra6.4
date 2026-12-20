import { guard } from "./access";
import { unit, units, cat } from "./store";
import { policy, type Fields } from "../shared/policy";
import { requests, last, type Ticket } from "../services/model";
import { closed, placement } from "../services/workflows";
import { overdue } from "../shared/repository";
import { people, unresolved, workloadStage, done, dueSoon, submitted } from "../staff/people";
import { hasReservation, reservationType, inventory, scheduleOf } from "../staff/actions";
import { historicalTopic } from "../staff/assistant";
import { faculties } from "../services/academics";
export const day = (n: number) =>
  new Date(n + 14400000).toISOString().slice(0, 10);
export const period = 86400000;
export const keyOf = (r: Ticket) =>
  r.intent === "question" && r.cat === 2 ? "question" : String(r.cat);
const avg = (values: number[]) =>
  values.length
    ? +(values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)
    : null;
const ratio = (n: number, total: number) =>
  total ? +((100 * n) / total).toFixed(1) + "%" : null;
const unanswered = (r: Ticket) =>
  !closed(r) && !!r.messages?.length && !r.messages.at(-1)?.sender;
const batch = (r: Ticket) =>
  r.events?.find((e) => e.action === "official" && e.batch)?.batch;
const unique = (rs: Ticket[]) =>
  new Set(rs.map((r) => r.studentId).filter(Boolean)).size || null;
function stats(rows: Ticket[]) {
  const resolved = rows.filter(done),
    timed = resolved.filter((r) => r.deadline),
    active = rows.filter(unresolved),
    late = rows.filter((r) => overdue(r)),
    ratings = rows.flatMap((r) => (r.feedback ? [r.feedback.rating] : [])),
    group = rows.filter(batch),
    ops = new Set(group.map(batch)).size;
  return {
    totalRows: rows.length,
    activeRows: active.length,
    awaitWork: active.filter(r => !r.assignedEmployeeId).length,
    working: active.filter(r => r.assignedEmployeeId).length,
    pendingClosure: rows.filter(r => workloadStage(r) === "pendingClosure").length,
    finished: resolved.length,
    lateList: late.length,
    average: avg(resolved.map((r) => (last(r).time - submitted(r)) / 3600000)),
    rating: avg(ratings),
    sample: ratings.length,
    onTime: ratio(
      timed.filter((r) => last(r).time <= r.deadline!).length,
      timed.length,
    ),
    lateRate: ratio(late.length, rows.filter(r => !closed(r)).length),
    unanswered: rows.filter(unanswered).length,
    grouped: group.length,
    operations: ops,
    reached: unique(group),
    avoided: group.length - ops,
    reduction: ratio(group.length - ops, group.length),
    soon: rows.filter(dueSoon).length,

    escalated: rows.filter((r) => r.escalatedAt).length,
    responseRate: ratio(
      ratings.length,
      rows.filter((r) => [5, 19].includes(last(r).status)).length,
    ),
  };
}
export function matches(r: Ticket, f: Fields) {
  const date = day(submitted(r));
  return (
    (!f.faculty || r.profile?.faculty === f.faculty) &&
    (!f.dept || unit(r) === f.dept) &&
    (!f.category || keyOf(r) === f.category) &&
    date >= f.from &&
    date <= f.to
  );
}
function topic(r: Ticket) {
  const x = historicalTopic(r);
  if (x) return x === "fee" ? "feeTopic" : "rq_" + x;
  if (r.cat === 0) return "c0";
  if (r.cat === 1) return "c1";
  if (placement(r)) return "formalType";
  if (/sənəd|document|документ/i.test(r.text)) return "documents";
  return "c" + r.cat;
}
export function summary(f: Fields) {
  const user = guard("dashboard"),
    c = policy(),
    all = requests.list(),
    rows = all.filter((r) => matches(r, f));
  const start = Date.parse(f.from),
    end = Date.parse(f.to),
    n = (end - start) / period + 1;
  if (!Number.isFinite(n) || n < 1 || n > 3660) throw Error("dateError");
  const prev = all.filter((r) =>
    matches(r, {
      ...f,
      from: day(start - n * period),
      to: day(start - period),
    }),
  );
  const daily = Array.from({ length: n }, (_, i) => {
    const date = day(start + i * period),
      rs = rows.filter((r) => day(submitted(r)) === date);
    return {
      date,
      totalRows: rs.length,
      finished: rs.filter(done).length,
      lateList: rs.filter((r) => overdue(r)).length,
      rating: avg(rs.flatMap((r) => (r.feedback ? [r.feedback.rating] : []))),
    };
  });
  const departments = [...new Set([...units(), ...rows.map(unit)])]
    .filter((d) => !f.dept || f.dept === d)
    .map((dept) => {
      const rs = rows.filter((r) => unit(r) === dept),
        s = stats(rs),
        prior = stats(prev.filter((r) => unit(r) === dept)),
        staff = people.filter(
          (p) => p.department === dept && p.available,
        ).length,
        load = staff ? +(s.activeRows / staff).toFixed(1) : null;
      return {
        dept,
        ...s,
        staff,
        load,
        previous: prior.totalRows,
        previousActive: prior.activeRows,
        previousLate: prior.lateList,
        previousTime: prior.average,
        attention:
          (!!s.activeRows || !!s.lateList || !!s.unanswered) &&
          (!staff ||
            !!s.lateList ||
            !!s.unanswered ||
            Number(load) >= Number(c.settings.limit || 8) ||
            Number(s.average) > 48),
      };
    })
    .sort((a, b) => b.activeRows - a.activeRows);
  const topics = rows.map((r) => ({ dept: unit(r), topic: topic(r), r })),
    issues = Array.from(new Set(topics.map((x) => x.dept + "|" + x.topic)))
      .map((id) => {
        const [dept, label] = id.split("|"),
          rs = topics
            .filter((x) => x.topic === label && x.dept === dept)
            .map((x) => x.r),
          before = prev.filter(
            (r) => unit(r) === dept && topic(r) === label,
          ).length;
        return {
          topic: label,
          dept,
          totalRows: rs.length,
          reached: unique(rs),
          unassigned: rs.filter((r) => !r.assignedEmployeeId && unresolved(r))
            .length,
          share: ratio(rs.length, rows.length),
          previous: before,
          trendDirection: !before ? "newTopic" : rs.length > before ? "increase" : rs.length < before ? "decrease" : "stableTrend",
          priority: rs.some(r => overdue(r)) ? "critical" : rs.length >= 3 ? "normal" : "lowPriority",
          advice:
            label === "feeTopic"
              ? "feeAdvice"
              : rs.some((r) => !closed(r) && !r.assignedEmployeeId)
                ? "redistribute"
                : "faqAdvice",
          state: c.states[id] || "newState",
        };
      })
      .filter((x) => x.totalRows > 1)
      .sort(
        (a, b) =>
          Number(b.priority === "critical") -
            Number(a.priority === "critical") || b.totalRows - a.totalRows,
      );
  const esc = rows.filter((r) => r.escalatedAt),
    late = rows.filter((r) => overdue(r)),
    waiting = all.filter((r) => last(r).status === 12),
    inv = all.flatMap((r) => r.invitations || []),
    places = inventory(all),
    reserved = all.filter(hasReservation),
    other = reserved.filter(r => reservationType(r) === "otherReserved");
  const dorm = {
    ...places,
    pendingInvite: reserved.filter(r => reservationType(r) === "pendingInvite").length,
    acceptedInvite: reserved.filter(r => reservationType(r) === "acceptedInvite").length,
    otherReserved: other.length,
    expiredInvite: inv.filter((x) => x.state === "expiredInvite").length,
    waitDuration: avg(waiting.map((r) => (Date.now() - last(r).time) / period)),
    interview: all.filter(
      (r) =>
        !closed(r) &&
        scheduleOf(r).some(
          (m) => !m.cancelled && m.kind === "interview" && m.phase !== "held",
        ),
    ).length,
    placedList: all.filter((r) => last(r).status === 19).length,
  };
  return {
    recent: Array.from(new Set(esc.map(r => day(r.escalatedAt!))))
      .sort().reverse().slice(0, 6).map(time => {
        const events = esc.filter(r => day(r.escalatedAt!) === time);
        return {
          time,
          escalated: events.length,
          unack: events.filter(r => !r.acknowledgedAt).length,
        };
      }),
    demo: all.filter((r) => r.executiveDemo).length,
    university: !c.settings.university?.trim() || c.settings.university.trim() === "UniFlow"
      ? "Bakı Dövlət Universiteti" : c.settings.university,
    reservedStages: [...new Set(other.map(r => last(r).status))].map(status => ({
      status: "s" + status, totalRows: other.filter(r => last(r).status === status).length,
    })),
    notify: c.settings.notify !== "no",
    limit: c.settings.limit || "8",
    units: units(),
    total: stats(rows),
    prior: stats(prev),
    daily,
    departments,
    issues,
    dorm,
    categories: [...new Set(rows.map(keyOf))].map((category) => {
      const rs = rows.filter((r) => keyOf(r) === category);
      return { category, ...stats(rs), share: ratio(rs.length, rows.length) };
    }),
    statuses: [...new Set(rows.map((r) => last(r).status))].map((status) => ({
      status: "s" + status,
      totalRows: rows.filter((r) => last(r).status === status).length,
    })),
    ratings: [5, 4, 3, 2, 1].map((rating) => ({
      rating,
      totalRows: rows.filter((r) => r.feedback?.rating === rating).length,
    })),
    themes: [
      ["communication", /cavab|reply|ответ/i],
      ["delay", /gec|slow|delay|долго/i],
      ["thanksRating", /təşəkkür|thank|спасибо/i],
    ]
      .map(([label, re]) => ({
        topic: String(label),
        totalRows: rows.filter(
          (r) => r.feedback && new RegExp(re).test(r.feedback.text),
        ).length,
      }))
      .filter((x) => x.totalRows),
    escalation: {
      escalated: esc.length,
      unack: esc.filter((r) => !r.acknowledgedAt).length,
      ackDone: esc.filter((r) => r.acknowledgedAt).length,
      finished: esc.filter(closed).length,
      ackTime: avg(
        esc.flatMap((r) =>
          r.acknowledgedAt
            ? [Math.max(0, r.acknowledgedAt - r.escalatedAt!) / 3600000]
            : [],
        ),
      ),
      maxLate: late.length
        ? +Math.max(
            ...late.map((r) => (Date.now() - r.deadline!) / 3600000),
          ).toFixed(1)
        : null,
    },
    workload:
      user.id === "super"
        ? people
            .filter((p) => !f.dept || p.department === f.dept)
            .map((p) => ({
              name: p.name,
              dept: p.department,
              ...stats(rows.filter((r) => r.assignedEmployeeId === p.id)),
            }))
        : [],
  };
}
export type Summary = ReturnType<typeof summary>;
