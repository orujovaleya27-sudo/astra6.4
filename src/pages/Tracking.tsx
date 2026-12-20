import { Result, FollowUp, deptName } from "../components/Outcome";
import { future, closed, placement, residence } from "../services/workflows";
import { RequestActions, Reference } from "../components/RequestActions";
import { ResidenceStatus } from "../components/ResidenceStatus";
import { Verified } from "../components/SimaConfirmationModal";
import { ShieldCheck } from "lucide-react";
import { blank } from "../services/model";
import { useState, useEffect } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import i18n, { useText } from "../locales";
import { usePortal } from "../state";
import { last, type Ticket } from "../services/model";
import { Document } from "../components/Attachment";
import { ApplicationView } from "../components/Application";
import { date, deadlineDate } from "../services/dates";
import { department, routing } from "../services/university";
import { sampleDocument } from "../services/model";
function CompletionDeadline({
  deadline,
  completedAt,
}: {
  deadline: number;
  completedAt?: number;
}) {
  const t = useText(),
    [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (completedAt !== undefined) return;
    let timer: number;
    function refresh() {
      const time = Date.now();
      setNow(time);
      if (time < deadline)
        timer = window.setTimeout(
          refresh,
          Math.min(deadline - time, 2147483647),
        );
    }
    refresh();
    return () => window.clearTimeout(timer);
  }, [deadline, completedAt]);
  const late =
    completedAt === undefined ? now >= deadline : completedAt > deadline;
  return (
    <section
      className={"completionDeadline" + (late ? " late" : "")}
      aria-live="polite"
    >
      <h3>{t("deadline")}</h3>
      <time dateTime={new Date(deadline).toISOString()}>
        {deadlineDate(deadline, i18n.language)}
      </time>
      {late ? (
        <strong>{t("overdue")}</strong>
      ) : (
        completedAt === undefined && <p>{t("deadlineNote")}</p>
      )}
    </section>
  );
}
function Timeline({ r }: { r: Ticket }) {
  const t = useText(),
    stage = last(r).status;
  const events: { department?: string; time?: number; status: number }[] = [
    ...r.history,
    ...future(r).map((status) => ({ status })),
  ];
  return (
    <ol className="timeline">
      {events.map(({ time, status, department }, i) => {
        const current = i === r.history.length - 1;
        return (
          <li
            key={i}
            aria-current={current ? "step" : undefined}
            className={
              current
                ? status === 12
                  ? "current waiting"
                  : "current"
                : time
                  ? "done"
                  : "future"
            }
          >
            <span>
              {(!current || [5, 19, 22].includes(status)) && time ? (
                <Check />
              ) : null}
            </span>
            {t("s" + status)} {department && <> · {t(deptName(department))}</>}
            {time !== undefined && <small>{date(time)}</small>}
          </li>
        );
      })}
    </ol>
  );
}
function Badge({ item }: { item: Ticket }) {
  const t = useText(),
    s = last(item).status;
  return (
    <span className={"badge tone" + (s === 12 ? 2 : closed(item) ? 5 : 0)}>
      {t("s" + s)}
    </span>
  );
}
export function List() {
  const { rows } = usePortal(),
    t = useText();
  const [query, set] = useState(""),
    [status, filter] = useState(""),
    [category, choose] = useState(
      new URLSearchParams(useLocation().search).get("category") || "",
    );
  const lower = (v: string) => v.toLocaleLowerCase(i18n.language);
  const shown = rows.filter(
    (r) =>
      (!status || String(last(r).status) === status) &&
      (!category || String(r.cat) === category) &&
      lower(
        [
          r.id,
          r.cat === 2 ? t("c2") : r.text || t("missingData"),
          t("c" + r.cat),
          department(r.department ?? routing(r.cat, r.profile), t),
          t("d" + r.cat),
        ].join(" "),
      ).includes(lower(query.trim())),
  );
  return (
    <section className="wrap wide">
      <h1>{t("mine")}</h1>
      <div className="grid md:grid-cols-3 gap-3 mb-6">
        <input
          type="search"
          placeholder={t("search")}
          aria-label={t("search")}
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {["s", "c"].map((key, i) => (
          <select
            key={key}
            aria-label={t(i ? "category" : "status")}
            value={i ? category : status}
            onChange={(e) => (i ? choose : filter)(e.target.value)}
          >
            <option value="">
              {t(i ? "services" : "status")} · {t("all")}
            </option>
            {(i
              ? [0, 1, 2, 3, 4, 5, 6]
              : [0, 1, 2, 3, 4, 5, ...residence.stages, 20, 21, 22, 23, 24]
            ).map((n) => (
              <option key={n} value={n}>
                {t(key + n)}
              </option>
            ))}
          </select>
        ))}
      </div>
      {!shown.length && <p>{t(category === "2" ? "noHousing" : "empty")}</p>}
      {shown.map((r) => (
        <article className="panel row" key={r.id}>
          <div>
            <small>
              {r.id} · {t("c" + r.cat)}
            </small>
            {r.scenario && <small>{t("fiction")}</small>}
            <h3 className="line-clamp-2">
              {r.cat === 2
                ? t(placement(r) ? "applyHousing" : "askHousing")
                : t("d" + r.cat)}
            </h3>
          </div>
          <div>
            {department(r.department ?? routing(r.cat, r.profile), t)}
            <small>{date(r.history[0].time)}</small>
          </div>
          <Badge item={r} />
          <Link to={"/requests/" + r.id}>
            {t("details")}
            <ArrowRight />
          </Link>
        </article>
      ))}
    </section>
  );
}
export function Details() {
  const submitted = useLocation().state?.submitted;
  const { id } = useParams(),
    { rows, save, update } = usePortal(),
    r = rows.find((x) => x.id === id),
    t = useText();
  const resume = useLocation().state?.returnDraft;
  useEffect(() => {
    if (submitted) update(blank);
  }, [submitted, update]);
  if (!r)
    return (
      <section className="wrap">
        {t("empty")} <Link to="/requests">{t("mine")}</Link>
      </section>
    );
  const commit = (v: Ticket) => save(rows.map((x) => (x.id === v.id ? v : x)));
  const doc = r.document ?? sampleDocument(r);
  const status = last(r).status,
    original = r.text || t("ex" + r.cat);
  return (
    <section className="wrap wide">
      <Link to="/requests">← {t("mine")}</Link>
      <h1>
        {r.id} · {t("c" + r.cat)}
        <Reference id={r.id} />
      </h1>
      {resume && <Link to="/review">{t("resumeDraft")}</Link>}
      {r.scenario && <div className="hint mb-4">{t("fiction")}</div>}
      <div className="grid lg:grid-cols-[1fr_2fr] gap-6 items-start">
        <div className="panel stack">
          <Badge item={r} />
          <strong>
            {t("dept")} ·{" "}
            {department(r.department ?? routing(r.cat, r.profile), t)}
          </strong>
          {placement(r) && !closed(r) && (
            <div className="availability">
              <h3>{t("timing")}</h3>
              <p>{t("availability")}</p>
            </div>
          )}
          <Result r={r} />
          {!closed(r) &&
            !placement(r) &&
            status !== 21 &&
            r.deadline != null && (
              <CompletionDeadline
                deadline={r.deadline}
                completedAt={status === 5 ? last(r).time : undefined}
              />
            )}
          <h2>{t("timeline")}</h2>
          <Timeline r={r} />
        </div>
        <div className="panel stack">
          {placement(r) && <ResidenceStatus r={r} commit={commit} />}
          <FollowUp r={r} commit={commit} />
          <RequestActions r={r} commit={commit} />
          <details>
            <summary>{t("original")} +</summary>
            <p>{original}</p>
            {r.questionExtra && <p>{r.questionExtra}</p>}
          </details>
          <Document file={r.file} />
          {(r.extra || r.extraFile) && (
            <>
              <h3>{t("added")}</h3>
              <p>{r.extra}</p>
              <Document file={r.extraFile} />
            </>
          )}
          {r.intent !== "question" && <h2>{t("finalTitle")}</h2>}
          {r.confirmationMethod === "SIMA_DEMO" &&
            r.confirmationStatus === "CONFIRMED" && (
              <div className="simBadge">
                <ShieldCheck />
                {t("simBadge")}
              </div>
            )}
          {r.intent === "question" ? null : doc ? (
            <>
              {!r.document && <p>{t("missingData")}</p>}
              {r.storedPdf&&<a href={r.storedPdf.url} target="_blank" rel="noreferrer">{r.storedPdf.name}</a>}
              <ApplicationView doc={doc} cat={r.cat} id={r.id} />
            </>
          ) : (
            <p>{t("legacy")}</p>
          )}
          {!placement(r) && status < 4 && (
            <>
              <h2>{t("reply")}</h2>
              <p>{t("pending")}</p>
            </>
          )}
          {!r.messages?.some((m) => m.kind === "official") &&
            !placement(r) &&
            [4, 5].includes(status) && (
              <>
                <h2>{t("reply")}</h2>
                <p>{r.response || t("missingData")}</p>
              </>
            )}
        </div>
      </div>
    </section>
  );
}
export function Receipt() {
  const { id } = useParams(),
    { rows, update } = usePortal(),
    t = useText(),
    r = rows.find((x) => x.id === id);
  const submitted = useLocation().state?.submitted;
  useEffect(() => {
    if (submitted) update(blank);
  }, [submitted, update]);
  if (!r?.document || !r.submittedAt || !r.department)
    return <section className="wrap">{t("empty")}</section>;
  return (
    <section className="wrap panel stack receipt">
      <Verified />
      <h1>{t("receiptTitle")}</h1>
      <p>{t("receiptText")}</p>
      <strong className="receiptId">
        {r.id}
        <Reference id={r.id} />
      </strong>
      <dl>
        <div>
          <dt>{t("kind")}</dt>
          <dd>{t("c" + r.cat)}</dd>
        </div>
        <div>
          <dt>{t("status")}</dt>
          <dd>{t("s" + last(r).status)}</dd>
        </div>
        <div>
          <dt>{t("dept")}</dt>
          <dd>{department(r.department, t)}</dd>
        </div>
        <div>
          <dt>{t("sent")}</dt>
          <dd>{date(r.submittedAt)}</dd>
        </div>
      </dl>
      {r.confirmationMethod === "SIMA_DEMO" && (
        <div className="simBadge">
          <ShieldCheck />
          {t("simBadge")}
        </div>
      )}
      <p>{t("localOnly")}</p>
      <Link className="btn" to={"/requests/" + id} replace>
        {t("track")}
        <ArrowRight />
      </Link>
      <ApplicationView downloadOnly doc={r.document} id={r.id} cat={r.cat} />
      <Link to="/">{t("returnHome")}</Link>
    </section>
  );
}
