import { createContext, useContext } from "react";
import { Link } from "react-router-dom";
import { last, type Ticket } from "../services/model";
import { fullName } from "../services/university";
import { closed } from "../services/workflows";
import { date } from "../services/dates";
import { overdue } from "../shared/repository";
import { groups, type T } from "./assistant";
import { manager, submitted, done, workloadStage, initial } from "./people";
import { scheduleOf, type Command, type Snapshot } from "./actions";
export const Office = createContext<
  Snapshot & { t: T; act: (cmd: Command, confirm?: string) => Promise<boolean> }
>(null!);
export const useOffice = () => useContext(Office);
export const url = (id: string) => "/staff/requests/" + encodeURIComponent(id);
export const student = (r: Ticket) =>
  r.profile ? fullName(r.profile) : r.studentId || "—";
export const day = (n: number) =>
  new Date(n + 14400000).toISOString().slice(0, 10);
export const bucket = (r: Ticket) =>
  initial(r) ? "incoming" : workloadStage(r);
export const topicLabel = (q: string) => (q === "fee" ? "feeTopic" : "rq_" + q);
export const byTime = (a: Ticket, b: Ticket) => submitted(b) - submitted(a);
export function Badge({ r }: { r: Ticket }) {
  const { t } = useOffice(),
    s = last(r).status;
  return (
    <span className="tags">
      <span
        className={
          "tag " +
          (done(r)
            ? "green"
            : s === 21
              ? "grey"
              : [3, 12, 20].includes(s)
                ? "amber"
                : [2, 11].includes(s)
                  ? "violet"
                  : "")
        }
      >
        {t("s" + s)}
      </span>
      {overdue(r) && <span className="tag red">{t("overdue")}</span>}
    </span>
  );
}
export function Compact({
  rows,
  title,
  href,
}: {
  rows: Ticket[];
  title: string;
  href: string;
}) {
  const { t } = useOffice();
  return (
    <section className="box">
      <div className="line">
        <h3>{t(title)}</h3>
        <Link to={href}>{t("all")} →</Link>
      </div>
      {!rows.length && <p>{t("noRows")}</p>}
      {rows.slice(0, 4).map((r) => (
        <Link className="line item" key={r.id} to={url(r.id)}>
          <div>
            {r.id} · {t("c" + r.cat)}
            <small>
              {t(
                title === "recent"
                  ? "updated"
                  : title === "soon"
                    ? "deadline"
                    : "sent",
              )}{" "}
              ·
              {date(
                title === "soon"
                  ? r.deadline!
                  : title === "recent"
                    ? (r.updatedAt ?? last(r).time)
                    : submitted(r),
              )}
            </small>
          </div>
          <Badge r={r} />
        </Link>
      ))}
    </section>
  );
}
export function notices({ rows, user, releases }: Snapshot) {
  const list: {
    id: string;
    time: number;
    label: string;
    link: string;
    ref: string;
  }[] = [];
  const batches = new Set<string>();
  for (const e of releases)
    list.push({
      id: e.id,
      time: e.time,
      label: "placeOpen",
      link: "/staff/waiting-list",
      ref: "",
    });
  for (const r of rows) {
    const add = (id: string, time: number, label: string) =>
      list.push({ id: r.id + id, time, label, link: url(r.id), ref: r.id });
    if (overdue(r) && !manager(user) && r.assignedEmployeeId === user.id)
      add("late", r.deadline!, "overdue");
    if (!r.events?.some((e) => e.action === "forward"))
      add("new", submitted(r), "newTicket");
    for (const e of r.events || []) {
      if (e.batch) {
        if (e.actorId === user.id && e.count && !batches.has(e.batch)) {
          batches.add(e.batch);
          list.push({
            id: e.batch,
            time: e.time,
            label: "bulkDone",
            link: "/staff/requests?batch=" + e.batch,
            ref: String(e.count),
          });
        }
        continue;
      }
      if (
        e.actorId === user.id ||
        e.action === "note" ||
        e.action === "exclude" ||
        e.action === "restoreMatch"
      )
        continue;
      if (
        !manager(user) &&
        r.assignedEmployeeId &&
        r.assignedEmployeeId !== user.id &&
        !["forward", "declinedInvite", "expiredInvite"].includes(e.action) &&
        e.target !== user.id
      )
        continue;
      if (
        (e.department !== user.department && e.action !== "escalated") ||
        e.action === "created" ||
        (e.action === "escalated" && !manager(user))
      )
        continue;
      if (
        ["assign", "claim", "studentReply", "checklist"].includes(e.action) &&
        e.target &&
        e.target !== user.id &&
        !manager(user)
      )
        continue;
      add(e.id, e.time, e.action);
    }
    scheduleOf(r).forEach((m) => {
      if (
        !closed(r) &&
        !m.cancelled &&
        m.phase !== "held" &&
        m.owner === user.id &&
        m.at > Date.now() &&
        m.at - Date.now() < 86400000
      )
        add(String(m.at), m.at, "soonMeeting");
    });
  }
  for (const [q, g] of groups(rows, user))
    if (g.length > 1)
      list.push({
        id: q + g.slice().sort(byTime)[0].id,
        time: submitted(g[0]),
        label: "groupNotice",
        link: "/staff/groups/" + q,
        ref: String(g.length),
      });
  return list.sort((a, b) => b.time - a.time);
}
