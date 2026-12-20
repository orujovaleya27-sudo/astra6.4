import { LocalDate } from "./LocalDate";
import { Charts } from "./Charts";
import { socialOf } from "../services/workflows";
import { Hourglass, MessageSquare } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Inbox,
  Clock3,
  AlarmClock,
  CheckCircle2,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { last, type Ticket } from "../services/model";
import { closed, placement } from "../services/workflows";
import { date } from "../services/dates";
import { overdue } from "../shared/repository";
import { groups, matcher, historicalTopic } from "./assistant";
import {
  workloadStage,
  destLabel,
  people,
  manager,
  staffById,
  waiting,
  load,
  submitted,
  dueSoon,
  done,
} from "./people";
import { hasReservation, reservationType, scheduleOf } from "./actions";
import {
  Badge,
  bucket,
  Compact,
  day,
  student,
  topicLabel,
  url,
  useOffice,
} from "./context";
const unique = (arr: string[]) => Array.from(new Set(arr.filter(Boolean)));
const period = 86400000;
const avg = (rows: Ticket[]) =>
  rows.length
    ? (
        rows.reduce((n, r) => n + last(r).time - submitted(r), 0) /
        rows.length /
        3600000
      ).toFixed(1)
    : "—";
function Chart({
  title,
  values,
  links,
}: {
  links?: string[];
  title: string;
  values: [string, number][];
}) {
  const { t } = useOffice(),
    max = Math.max(1, ...values.map((v) => v[1]));
  return (
    <section className="box">
      <h3>{t(title)}</h3>
      {!values.length && <p>{t("noRows")}</p>}
      {values.map(([label, n], i) => (
        <div className="meter" key={label} title={label + " · " + n}>
          {links?.[i] ? (
            <Link to={links[i]}>{label} →</Link>
          ) : (
            <span>{label}</span>
          )}
          <b>{n}</b>
          <div>
            <i
              style={{
                width: (n / max) * 100 + "%",
                background: ["#2061ae", "#15948c", "#c6a052", "#687ec7"][i % 4],
              }}
            />
          </div>
        </div>
      ))}
    </section>
  );
}
function distribution(
  rows: Ticket[],
  label: (r: Ticket) => string,
): [string, number][] {
  const values = rows.map(label);
  return unique(values)
    .map((v): [string, number] => [v, values.filter((x) => x === v).length])
    .sort((a, b) => b[1] - a[1]);
}
export function Dashboard() {
  const { rows, t, user } = useOffice(),
    g = groups(rows, user);
  const upcoming = rows
    .filter((r) => !closed(r))
    .flatMap((r) =>
      scheduleOf(r)
        .filter((m) => !m.cancelled && m.phase !== "held" && m.at > Date.now())
        .map((m) => ({ r, m })),
    )
    .sort((a, b) => a.m.at - b.m.at);
  return (
    <div className="flow">
      <div className="line">
        <strong>
          {t(destLabel(user.department))} · {t("allHistory")}
        </strong>
        <Link className="openPool" to="/staff/requests?bucket=openPool">
          {t("awaitWork")} ·{" "}
          <strong>{rows.filter((r) => matches(r, "openPool")).length}</strong>
        </Link>
        <Link to="/staff/requests?bucket=pendingClosure">
          {t("pendingClosure")} · {rows.filter(r => matches(r, "pendingClosure")).length}
        </Link>
        <Link to="/staff/my-requests">
          {t("my-requests")} ·{" "}
          {
            rows.filter((r) => !closed(r) && r.assignedEmployeeId === user.id)
              .length
          }{" "}
          →
        </Link>
      </div>
      <div className="kpis">
        {[
          Inbox,
          Clock3,
          AlarmClock,
          CheckCircle2,
          Hourglass,
          MessageSquare,
        ].map((Icon, i) => {
          const k = [
            "incoming",
            "working",
            "lateList",
            "finished",
            "soon",
            "unanswered",
          ][i];
          return (
            <Link
              className="box metric"
              key={k}
              to={"/staff/requests?bucket=" + k}
            >
              <Icon />
              <ArrowUpRight />
              <strong>{rows.filter((r) => matches(r, k)).length}</strong>
              <span>{t(k)}</span>
            </Link>
          );
        })}
      </div>
      <div className="two">
        <Compact
          title="recent"
          rows={rows.slice().sort((a, b) => updated(b) - updated(a))}
          href="/staff/requests?sort=updated"
        />
        <section className="box">
          <h3>
            <Link to="/staff/meetings">{t("meetings")} →</Link>
          </h3>
          {!upcoming.length && <p>{t("noMeetings")}</p>}
          {upcoming.slice(0, 3).map(({ r, m }) => (
            <Link className="line item" key={r.id + m.at} to={url(r.id)}>
              {r.id} · {t(m.kind)}
              <small>{date(m.at)}</small>
            </Link>
          ))}
          <h3>
            <Link to="/staff/groups">{t("groups")} →</Link>
          </h3>
          {!g.size && <p>{t("noGroups")}</p>}
          {[...g].map(([q, rs]) => (
            <Link className="line item" key={q} to={"/staff/groups/" + q}>
              {t(topicLabel(q))}
              <b>{rs.length}</b>
            </Link>
          ))}
        </section>
      </div>
      <Charts rows={rows} />
    </div>
  );
}
const updated = (r: Ticket) => r.updatedAt ?? last(r).time;
const matches = (r: Ticket, k: string) =>
  k === "openPool"
    ? workloadStage(r) === "awaitWork"
    : k === "lateList"
      ? overdue(r)
      : k === "soon"
        ? dueSoon(r)
        : k === "unanswered"
          ? !closed(r) && !!r.messages?.length && !r.messages.at(-1)?.sender
          : bucket(r) === k;
const entered = (r: Ticket) =>
  r.history.filter((h) => h.status === 12).at(-1)?.time;
export function Requests({ page }: { page: string }) {
  const { rows, user, t, places, act } = useOffice(),
    [params] = useSearchParams(),
    [f, set] = useState<Record<string, string>>({
      from: params.get("from") || "",
      to: params.get("to") || "",
      kind: params.get("kind") || "",
      status: params.get("status") || "",
      batch: params.get("batch") || "",
      sort: params.get("sort") || "",
      assignee: params.get("owner") || "",
      q: params.get("q") || "",
      bucket: params.get("bucket") || "",
    }),
    [index, go] = useState(0);
  const wait = page === "waiting-list",
    [view, change] = useState("queue");
  const modes = ["queue", "invitedList", "placedList", "oldInvites"];
  const base = rows.filter((r) =>
    wait
      ? placement(r) &&
        (view === "queue"
          ? waiting(r)
          : view === "invitedList"
            ? hasReservation(r)
            : view === "placedList"
              ? last(r).status === 19
              : r.invitations?.some((i) =>
                  [
                    "declinedInvite",
                    "expiredInvite",
                    "cancelledInvite",
                  ].includes(i.state),
                ))
      : page === "archive"
        ? closed(r)
        : page === "lateList"
          ? overdue(r)
          : page === "my-requests"
            ? !closed(r) && r.assignedEmployeeId === user.id
            : true,
  );
  function filter(k: string, value: string) {
    go(0);
    set({ ...f, [k]: value });
  }
  function select(
    k: string,
    values: string[],
    label: (id: string) => string = t,
  ) {
    return (
      <label>
        {t(k)}
        <select value={f[k] || ""} onChange={(e) => filter(k, e.target.value)}>
          <option value="">{t("all")}</option>
          {values.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  const filtered = base.filter(
    (r) =>
      (!f.batch || r.events?.some((e) => e.batch === f.batch)) &&
      (!f.q ||
        [r.id, student(r), r.fields.subject, t("c" + r.cat)]
          .join(" ")
          .toLowerCase()
          .includes(f.q.toLowerCase().trim())) &&
      (!f.kind || f.kind === "c" + r.cat) &&
      (!f.status || f.status === "s" + last(r).status) &&
      (!f.faculty || r.profile?.faculty === f.faculty) &&
      (!f.assignee || f.assignee === (r.assignedEmployeeId || "unassigned")) &&
      (!f.from || day(submitted(r)) >= f.from) &&
      (!f.to || day(submitted(r)) <= f.to) &&
      (!f.bucket || matches(r, f.bucket)),
  );
  if (f.sort === "updated") filtered.sort((a, b) => updated(b) - updated(a));
  if (f.sort === "waitDuration" || (wait && !f.sort))
    filtered.sort(
      (a, b) => (entered(a) ?? Infinity) - (entered(b) ?? Infinity),
    );
  if (f.sort === "oldest") filtered.reverse();
  if (f.sort === "byDeadline")
    filtered.sort(
      (a, b) => (a.deadline || Infinity) - (b.deadline || Infinity),
    );
  if (f.sort === "byName")
    filtered.sort((a, b) => student(a).localeCompare(student(b)));
  const max = Math.max(0, Math.ceil(filtered.length / 10) - 1),
    i = Math.min(index, max);
  const cols = [
    "reference",
    "studentRole",
    "faculty",
    ...(wait
      ? ["academicYear", "waitDate", "waitDuration", "social"]
      : ["kind", "caseTopic"]),
    "status",
    f.sort === "updated" ? "updated" : "sent",
    ...(wait ? [] : ["deadline"]),
    "assignee",
    "details",
  ];
  return (
    <div className="flow">
      {wait && (
        <section className="box">
          <h3>DEMO · {t("inventory")}</h3>
          <div className="capacity">
            {Object.entries(places).map(([k, v]) => (
              <div key={k}>
                <small>{t("place_" + k)}</small>
                <h2>{v}</h2>
              </div>
            ))}
          </div>
          <p>{["pendingInvite","acceptedInvite","otherReserved"].map(k =>
            t(k) + " · " + rows.filter(r => hasReservation(r) && reservationType(r) === k).length
          ).join(" / ")}</p>
          <div className="occupancy">
            <i
              style={{ width: (100 * places.occupied) / places.total + "%" }}
            />
            <i style={{ width: (100 * places.pending) / places.total + "%" }} />
          </div>
          <div className="tools">
            {modes.map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => {
                  change(v);
                  go(0);
                }}
              >
                {t(v)}
              </button>
            ))}
            {import.meta.env.MODE==="demo"&&<button
              onClick={() =>
                act({ id: "", kind: "release" }, t("release") + "?")
              }
            >
              {t("release")}
            </button>}
          </div>
        </section>
      )}
      <section className="box filters">
        {f.batch && <strong>{t("batchLabel")}</strong>}
        <label>
          {t("search")}
          <input
            type="search"
            value={f.q || ""}
            onChange={(e) => filter("q", e.target.value)}
          />
        </label>
        {!wait && select("kind", unique(base.map((r) => "c" + r.cat)))}
        {!wait &&
          select("status", unique(base.map((r) => "s" + last(r).status)))}
        {select(
          "faculty",
          unique(base.map((r) => r.profile?.faculty || "")),
          (v) => v,
        )}
        {select(
          "assignee",
          [
            "unassigned",
            ...people
              .filter((p) => p.department === user.department)
              .map((p) => p.id),
          ],
          (v) => staffById(v)?.name || t(v),
        )}
        {["from", "to"].map((k) => (
          <label key={k}>
            {t(k)}
            <LocalDate
              value={f[k] || ""}
              change={(v) => filter(k, v)}
              min={k === "to" ? f.from : ""}
              max={k === "from" ? f.to : ""}
            />
          </label>
        ))}
        {!wait &&
          select("bucket", [
            "incoming",
            "working",
            "pendingClosure",
            "openPool",
            "lateList",
            "soon",
            "finished",
            "unanswered",
          ])}
        {select("sort", [
          "updated",
          "oldest",
          "byDeadline",
          "byName",
          ...(wait ? ["waitDuration"] : []),
        ])}
        <button
          onClick={() => {
            set({});
            go(0);
          }}
        >
          {t("clearFilters")}
        </button>
      </section>
      <section className="box">
        <div className="line">
          <b>
            {filtered.length} · {t(page)}
          </b>
          <div className="tools">
            <button
              aria-label={t("back")}
              disabled={!i}
              onClick={() => go(i - 1)}
            >
              <ChevronLeft />
            </button>
            {i + 1} / {max + 1}
            <button
              aria-label={t("nextPage")}
              disabled={i >= max}
              onClick={() => go(i + 1)}
            >
              <ChevronRight />
            </button>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              {cols.map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(i * 10, i * 10 + 10).map((r) => (
              <tr key={r.id}>
                {[
                  <Link to={url(r.id)}>{r.id}</Link>,
                  student(r),
                  r.profile?.faculty,
                  ...(wait
                    ? [
                        r.profile?.academicYear,
                        entered(r) ? date(entered(r)!) : "—",
                        entered(r)
                          ? Math.max(
                              0,
                              Math.floor(
                                ((r.invitations
                                  ?.filter((i) => i.sent >= entered(r)!)
                                  .at(0)?.sent ?? Date.now()) -
                                  entered(r)!) /
                                  period,
                              ),
                            ) +
                            " " +
                            t("dayUnit")
                          : "—",
                        socialOf(r)
                          .map((id) => t("pick_" + id))
                          .join(", ") || "—",
                      ]
                    : [
                        t("c" + r.cat),
                        r.fields.subject ||
                          r.fields.topic ||
                          (matcher.topic(r)
                            ? t(topicLabel(matcher.topic(r)!))
                            : t(
                                r.intent === "question"
                                  ? "inquiry"
                                  : r.intent === "followup"
                                    ? "follow"
                                    : "formalType",
                              )),
                      ]),
                  <Badge r={r} />,
                  date(f.sort === "updated" ? updated(r) : submitted(r)),
                  ...(wait
                    ? []
                    : [
                        r.deadline ? (
                          <>
                            {date(r.deadline)}
                            {page === "lateList" && (
                              <small>
                                {t("delayed")} ·{" "}
                                {Math.floor((Date.now() - r.deadline) / 60000)}{" "}
                                {t("minutes")}
                                <br />
                                {t(destLabel(user.department))}
                                <br />
                                {r.escalatedAt && date(r.escalatedAt)} ·{" "}
                                {t(r.acknowledgedAt ? "ackDone" : "escalated")}
                                <br />
                                {t(
                                  !r.assignedEmployeeId
                                    ? "assign"
                                    : !r.acknowledgedAt && manager(user)
                                      ? "ack"
                                      : "review",
                                )}
                              </small>
                            )}
                          </>
                        ) : (
                          "—"
                        ),
                      ]),
                  staffById(r.assignedEmployeeId)?.name || t("unassigned"),
                  <div>
                    <Link to={url(r.id)}>
                      {t(wait ? "viewCase" : "seeDetails")} →
                    </Link>
                    {wait &&
                      waiting(r) &&
                      (manager(user) || r.assignedEmployeeId === user.id) && (
                        <Link to={url(r.id) + "?invite"}>
                          {t("startInvite")} →
                        </Link>
                      )}
                  </div>,
                ].map((value, j) => (
                  <td key={j} data-label={t(cols[j])}>
                    {value || "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && (
          <p>
            {t(
              page === "lateList"
                ? "noLate"
                : f.bucket === "unanswered"
                  ? "noUnanswered"
                  : "noRows",
            )}
          </p>
        )}
      </section>
    </div>
  );
}
export function Team() {
  const { user, t, rows } = useOffice();
  if (!manager(user)) return null;
  const team = people.filter((p) => p.department === user.department);
  return (
    <div className="flow">
      <strong>
        {t(destLabel(user.department))} · {t("allHistory")}
      </strong>
      <Chart
        title="working"
        values={team.map((u) => [u.name, load(u, rows).count])}
      />
      <section className="box" style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              {[
                "assignee",
                "status",
                "working",
                "finished",
                "lateList",
                "average",
              ].map((k) => (
                <th key={k}>{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {team.map((u) => {
              const l = load(u, rows);
              return (
                <tr key={u.id}>
                  {[
                    <Link to={"/staff/requests?owner=" + u.id}>
                      {u.name} →
                    </Link>,
                    t(u.available ? "availableNow" : "away"),
                    l.count,
                    l.finished.length,
                    l.late,
                    avg(l.finished),
                  ].map((value, i) => (
                    <td
                      key={i}
                      data-label={t(
                        [
                          "assignee",
                          "status",
                          "working",
                          "finished",
                          "lateList",
                          "average",
                        ][i],
                      )}
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
      <Compact
        title="incoming"
        rows={rows.filter((r) => matches(r, "incoming"))}
        href="/staff/requests?bucket=incoming"
      />
    </div>
  );
}
export function Analytics() {
  const { rows: all, t, user, ratings } = useOffice(),
    [from, start] = useState(day(Date.now() - 6 * period)),
    [to, end] = useState(day(Date.now()));
  if (!manager(user)) return null;
  const rows = all.filter(
      (r) => day(submitted(r)) >= from && day(submitted(r)) <= to,
    ),
    finished = rows.filter(done),
    timed = finished.filter((r) => r.deadline && !placement(r)),
    topics = distribution(
      rows.filter((r) => historicalTopic(r)),
      (r) => t(topicLabel(historicalTopic(r)!)),
    ),
    cats = distribution(rows, (r) => t("c" + r.cat));
  return (
    <div className="flow">
      <div className="tools">
        <strong>
          {t(destLabel(user.department))} · {t("selectedRange")}
        </strong>
        {[1, 7, 30].map((n) => (
          <button
            key={n}
            onClick={() => {
              start(day(Date.now() - (n - 1) * period));
              end(day(Date.now()));
            }}
          >
            {t("days" + n)}
          </button>
        ))}
        <label>
          {t("from")}
          <LocalDate key={from} value={from} max={to} change={start} required />
        </label>
        <label>
          {t("to")}
          <LocalDate key={to} value={to} min={from} change={end} required />
        </label>
      </div>
      <div className="three">
        {Object.entries({
          totalRows: rows.length,
          finished: finished.length,
          openPool: rows.filter((r) => matches(r, "openPool")).length,
          incoming: rows.filter((r) => matches(r, "incoming")).length,
          pendingClosure: rows.filter(r => matches(r,"pendingClosure")).length,
          working: rows.filter((r) => matches(r, "working")).length,
          soon: rows.filter(dueSoon).length,
          unanswered: rows.filter((r) => matches(r, "unanswered")).length,
          lateRate: timed.length
            ? Math.round(
                (100 * timed.filter((r) => last(r).time > r.deadline!).length) /
                  timed.length,
              ) + "%"
            : "—",
          lateList: rows.filter((r) => overdue(r)).length,
          average: avg(finished),
          onTime: timed.length
            ? Math.round(
                (100 *
                  timed.filter((r) => last(r).time <= r.deadline!).length) /
                  timed.length,
              ) + "%"
            : "—",
        }).map(([k, v]) => (
          <div className="box" key={k}>
            {t(k)}
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      {timed.length > 0 && (
        <section className="box">
          <h3>
            {t("onTime")} ·{" "}
            {timed.filter((r) => last(r).time <= r.deadline!).length} /{" "}
            {timed.length}
          </h3>
          <div className="occupancy" style={{ background: "#edb19a" }}>
            <i
              style={{
                background: "#137b72",
                width:
                  (100 *
                    timed.filter((r) => last(r).time <= r.deadline!).length) /
                    timed.length +
                  "%",
              }}
            />
          </div>
          <small>{t("timedCases")}</small>
        </section>
      )}
      <section className="box">
        <h3>
          {t("satisfaction")} · {t("allHistory")}
        </h3>
        {ratings.length
          ? (ratings.reduce((n, v) => n + v, 0) / ratings.length).toFixed(1) +
            " / 5 · n = " +
            ratings.length
          : t("noRows")}
      </section>
      <Charts rows={rows} from={from} to={to} />
      <div className="two">
        <Chart title="faqHeading" values={topics} />
        <Chart
          title="working"
          values={people
            .filter((p) => p.department === user.department)
            .map((p) => {
              const l = load(p, rows);
              return [
                p.name +
                  " · " +
                  t("lateList") +
                  " " +
                  l.late +
                  " · " +
                  t("finished") +
                  " " +
                  l.finished.length,
                l.count,
              ];
            })}
        />
      </div>
      <div className="box">
        <h3>{t("insight")} · DEMO</h3>
        {cats.length ? t("frequent") + " · " + cats[0].join(" · ") : t("empty")}
        {topics.length > 0 && (
          <p>
            {t("frequentFAQ")} · {topics[0].join(" · ")}
          </p>
        )}
      </div>
      <div className="box">
        <h3>{t("timeline")}</h3>
        {rows
          .flatMap((r) => r.events || [])
          .filter((e) => e.department === user.department)
          .sort((a, b) => b.time - a.time)
          .map((e) => (
            <Link className="item line" key={e.id} to={url(e.requestId)}>
              {e.requestId} ·{" "}
              {staffById(e.actorId)?.name ||
                t(e.role === "student" ? "studentRole" : "system")}{" "}
              · {t(e.action)}
              <small>{date(e.time)}</small>
            </Link>
          ))}
      </div>
    </div>
  );
}
