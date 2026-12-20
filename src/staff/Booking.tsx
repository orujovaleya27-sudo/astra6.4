import { policy } from "../shared/policy";
import { LocalDate } from "./LocalDate";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { last, type Ticket } from "../services/model";
import { closed, placement } from "../services/workflows";
import { date } from "../services/dates";
import { scheduleOf, appointmentTypes } from "./actions";
import { owns, waiting, people, manager, eligible, staffById } from "./people";
import { student, day, url, useOffice } from "./context";
import i18n from "../locales";
import { invitationValidityHours } from "../shared/repository";
export function Booking({ r }: { r: Ticket }) {
  const { user, t, act, places } = useOffice(),
    items = scheduleOf(r),
    [idx, edit] = useState(-1),
    m = items[idx],
    s = last(r).status,
    details = useRef<HTMLDetailsElement>(null);
  const [picked, setPicked] = useState("");
  const kinds = appointmentTypes.filter((k) =>
    k === "initialMeeting"
      ? placement(r) && [11, 12].includes(s)
      : k === "interview"
        ? placement(r) && s === 14 && r.healthConfirmed
        : true,
  );
  const [type, change] = useState(""),
    kind = m?.kind || (kinds.includes(type) ? type : kinds[0]);
  const invite = kind === "initialMeeting" && !m,
    inv = r.invitations?.at(-1),
    disabled = invite && !places.available;
  const base = { id: r.id, version: r.version };
  return (
    <section className="box flow">
      <h3>
        <CalendarDays /> {t("meetings")} · DEMO
      </h3>
      {inv && (
        <p>
          {t(inv.state)}{" "}
          {inv.state === "pendingInvite" && (
            <small>
              {t("validUntil")} · {date(inv.until)}
            </small>
          )}
        </p>
      )}
      {items.map((a, i) => {
        const run = (k: string) =>
          act({ ...base, kind: k, target: String(i) }, t(k) + "?").then(
            (ok) => {
              if (ok) edit(-1);
            },
          );
        const pending =
          a.kind === "initialMeeting" && inv?.state === "pendingInvite";
        return (
          <div key={i} className="bubble">
            <strong>
              {t(a.kind)} ·{" "}
              {t(a.phase || (a.cancelled ? "cancelled" : "planned"))}
            </strong>
            <small>
              {date(a.at)} ·{" "}
              {a.location === "demoVenue" ? t(a.location) : a.location} ·{" "}
              {staffById(a.owner)?.name}
            </small>
            {!a.cancelled && a.phase !== "held" && (
              <div className="tools">
                <button
                  onClick={() => {
                    edit(i);
                    setPicked("");
                    if (details.current) details.current.open = true;
                  }}
                >
                  {t("reschedule")}
                </button>
                <button onClick={() => run("cancelMeeting")}>
                  {t("cancelMeeting")}
                </button>
                {!pending && a.phase !== "absent" && (
                  <>
                    {a.phase !== "meetingConfirmed" && (
                      <button onClick={() => run("meetingConfirmed")}>
                        {t("meetingConfirmed")}
                      </button>
                    )}
                    {a.at <= Date.now() ? (
                      <>
                        <button onClick={() => run("held")}>{t("held")}</button>
                        <button onClick={() => run("absent")}>
                          {t("absent")}
                        </button>
                      </>
                    ) : (
                      import.meta.env.MODE==="demo"&&import.meta.env.DEV && (
                        <button onClick={() => run("simulateHeld")}>
                          {t("simulateHeld")}
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
      {s === 14 && (
        <div className="callout">
          <p>{t("panelInfo")}</p>
          {r.healthConfirmed ? (
            t("healthOk")
          ) : (
            <button
              onClick={() => {
                change("");
                act(
                  { ...base, kind: "confirmHealth" },
                  t("confirmHealth") + "?",
                );
              }}
            >
              {t("confirmHealth")}
            </button>
          )}
        </div>
      )}
      <details
        className="booking"
        ref={details}
        open={location.search === "?invite"}
      >
        <summary>
          {t(m ? "reschedule" : waiting(r) ? "invite" : "schedule")}
        </summary>
        <form
          className="flow"
          key={idx + "-" + s}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              d = new FormData(form),
              get = (k: string) => String(d.get(k) || "").trim();
            const meeting = {
              kind,
              at: Date.parse(
                get("at").split(".").reverse().join("-") +
                  "T" +
                  get("clock") +
                  ":00+04:00",
              ),
              location: get("location"),
              instructions: get("instructions"),
              documents: get("documents"),
              owner: get("owner") || user.id,
            };
            if (!Number.isFinite(meeting.at)) return;
            if (
              await act(
                {
                  ...base,
                  kind: m ? "reschedule" : "schedule",
                  target: m ? String(idx) : undefined,
                  meeting,
                },
                [
                  t(kind),
                  student(r),
                  r.id,
                  date(meeting.at),
                  meeting.location,
                  meeting.instructions,
                  meeting.documents,
                ].join("\n") +
                  "\n" +
                  t("send") +
                  "?",
              )
            ) {
              form.reset();
              setPicked("");
              edit(-1);
              change("");
              if (details.current) details.current.open = false;
            }
          }}
        >
          <strong>
            {r.id} · {student(r)}
          </strong>
          {m ? (
            <b>{t(m.kind)}</b>
          ) : (
            <select
              value={kind}
              onChange={(e) => change(e.target.value)}
              name="kind"
              aria-label={t("meetings")}
            >
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          )}
          <label>
            {t("assignee")}
            <select
              name="owner"
              defaultValue={
                manager(user)
                  ? m?.owner || r.assignedEmployeeId || user.id
                  : user.id
              }
            >
              {people
                .filter(
                  (p) => eligible(p, r) && (manager(user) || p.id === user.id),
                )
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          {invite && (
            <small>
              {t("validUntil")} · DEMO · {invitationValidityHours()}{" "}
              {t("hourUnit")}
            </small>
          )}
          <label>
            {t("when")} · Asia/Baku
            <LocalDate
              name="at"
              required
              value={picked || (m ? day(m.at) : "")}
              change={setPicked}
              min={day(Date.now())}
            />
          </label>
          <label>
            {t("meetingTime")}
            <input
              required
              name="clock"
              placeholder="HH:mm"
              pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
              defaultValue={
                m ? new Date(m.at + 14400000).toISOString().slice(11, 16) : ""
              }
            />
          </label>
          {(["location", "instructions", "documents"] as const).map((k) => (
            <label key={k}>
              {t(k === "location" ? "where" : k)}
              <input
                required={k === "location"}
                name={k}
                defaultValue={
                  m?.[k] &&
                  ["demoVenue", "reviewMeeting", "unspecified"].includes(m[k])
                    ? t(m[k])
                    : m?.[k]
                }
              />
            </label>
          ))}
          {disabled && <p role="alert">{t("noCapacity")}</p>}
          <button disabled={disabled} className="primary">
            {t(m ? "reschedule" : invite ? "invite" : "schedule")}
          </button>
          {m && (
            <button type="button" onClick={() => edit(-1)}>
              {t("cancel")}
            </button>
          )}
        </form>
      </details>
    </section>
  );
}
export function Meetings() {
  const today = day(Date.now()),
    { rows, user, t } = useOffice(),
    [selected, pick] = useState(today),
    [id, set] = useState(""),
    [query, search] = useState(""),
    [kind, filter] = useState("");
  const month = selected.slice(0, 7),
    first = Date.parse(month + "-01"),
    days = new Date(
      Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
    ).getUTCDate();
  const fmt = (n: number, o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(i18n.language, {
      timeZone: "Asia/Baku",
      ...o,
    }).format(n);
  const label = fmt(first, { month: "long", year: "numeric" });
  const options = rows.filter(
      (r) => owns(user, r) && !closed(r) && r.intent !== "question",
    ),
    r = options.find((r) => r.id === id);
  const events = rows
    .flatMap((r) => scheduleOf(r).map((m) => ({ r, m })))
    .filter(
      ({ r, m }) =>
        !m.cancelled &&
        (!kind || kind === m.kind) &&
        (r.id + " " + student(r) + " " + m.location)
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) => a.m.at - b.m.at);
  function choose(value: string) {
    set(value);
    const row = options.find((r) => r.id === value);
    if (row) {
      const list = scheduleOf(row)
          .filter((m) => !m.cancelled)
          .sort((a, b) => a.at - b.at),
        m = list.find((m) => m.at >= Date.now()) || list.at(-1);
      if (m) {
        pick(day(m.at));
        filter("");
        search("");
      }
    }
  }
  function agenda(items: typeof events) {
    return items.length ? (
      items.map(({ m, r }, i) => (
        <Link key={i} className="item" to={url(r.id)}>
          <span className="tag">{t(m.kind)}</span> {r.id} · {student(r)}
          <small>
            {date(m.at)} ·{" "}
            {m.location === "demoVenue" ? t(m.location) : m.location} ·{" "}
            {t(m.phase || "planned")}
          </small>
        </Link>
      ))
    ) : (
      <p>{t("noMeetings")}</p>
    );
  }
  return (
    <div className="two">
      <section className="box flow">
        <div className="tools">
          <button
            aria-label={t("back")}
            onClick={() => pick(day(first - 86400000))}
          >
            ‹
          </button>
          <h2>{label[0].toLocaleUpperCase(i18n.language) + label.slice(1)}</h2>
          <button
            aria-label={t("nextPage")}
            onClick={() => pick(day(first + days * 86400000))}
          >
            ›
          </button>
          <button onClick={() => pick(today)}>{t("days1")}</button>
        </div>
        <label>
          {t("search")}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label={t("meetings")}
          value={kind}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">{t("all")}</option>
          {appointmentTypes.map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <div className="month">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>
              {fmt(Date.UTC(2026, 0, 5 + i), { weekday: "short" })}
            </small>
          ))}
          {Array.from({ length: days }, (_, i) => {
            const d = day(first + i * 86400000),
              n = events.filter((x) => day(x.m.at) === d).length;
            return (
              <button
                key={d}
                aria-label={d + " · " + n}
                aria-pressed={selected === d}
                aria-current={today === d ? "date" : undefined}
                style={
                  i
                    ? {}
                    : {
                        gridColumnStart:
                          ((new Date(first).getUTCDay() + 6) % 7) + 1,
                      }
                }
                className={selected === d ? "primary" : n ? "fresh" : ""}
                onClick={() => pick(d)}
              >
                {i + 1}
                {n > 0 && <b>{n}</b>}
              </button>
            );
          })}
        </div>
        <h3>{date(Date.parse(selected), false)}</h3>
        {agenda(events.filter((x) => day(x.m.at) === selected))}
      </section>
      <div className="flow">
        <label className="box">
          {t("schedule")}
          <select value={id} onChange={(e) => choose(e.target.value)}>
            <option value="">{t("choose")}</option>
            {options.map((r) => (
              <option key={r.id} value={r.id}>
                {r.id} · {student(r)}
              </option>
            ))}
          </select>
        </label>
        {r && <Booking key={r.id} r={r} />}
        <section className="box">
          <h3>{t("upcoming")}</h3>
          {agenda(
            events
              .filter(
                (x) =>
                  !closed(x.r) && x.m.at > Date.now() && x.m.phase !== "held",
              )
              .slice(0, 8),
          )}
        </section>
      </div>
    </div>
  );
}
