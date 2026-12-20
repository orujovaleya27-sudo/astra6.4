import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Wallet,
  GraduationCap,
  CalendarDays,
  ChevronDown,
  ExternalLink,
  Users,
  BookOpen,
  MessagesSquare,
  FilePenLine,
  CheckCircle2,
} from "lucide-react";
import { Link } from "react-router-dom";
import i18n, { useText } from "../locales";
import {
  service,
  matchInfo,
  countInfo,
  type Source,
  type Faq,
} from "../services/serviceInfo";
import { foldHousing, type Intent } from "../services/workflows";
import { usePortal } from "../state";
type Start = (intent: Intent) => void;
const fee = service.monthlyFee + " " + service.currency;
function displayDate(from = false) {
  const { day, month } = service.start;
  const d = new Date(Date.UTC(2024, month - 1, day));
  if (i18n.language === "az") {
    const months =
      "yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr".split(
        " ",
      );
    if (from && month === 9 && day === 1) return "sentyabrın 1-dən";
    return day + " " + months[month - 1] + (from ? " tarixindən" : "");
  }
  return new Intl.DateTimeFormat(i18n.language === "en" ? "en-GB" : "ru", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(d);
}
function Attribution({ source }: { source: Source }) {
  const t = useText();
  return (
    <div className="source">
      {source !== "team" && (
        <a href={service.sourceUrl} target="_blank" rel="noopener noreferrer">
          {t("officialRules")}
          <ExternalLink />
        </a>
      )}
      {source !== "published" && <small>{t("team")}</small>}
    </div>
  );
}
function Overview() {
  const t = useText();
  const values = [
    fee,
    t(service.eligibility),
    t("startSeptember").replace("{date}", displayDate()),
    t("depends"),
  ];
  return (
    <div className="facts">
      {[Wallet, GraduationCap, CalendarDays, Building2].map((Icon, i) => (
        <div key={i}>
          <Icon />
          <small>
            {t(["monthly", "eligibility", "startLabel", "placementLabel"][i])}
          </small>
          <strong>{values[i]}</strong>
        </div>
      ))}
    </div>
  );
}
function Priority() {
  const t = useText();
  return (
    <section className="stack priority">
      <h2>{t("priorityHeading")}</h2>
      <p>{t("publishedPriority")}</p>
      {service.priority.map((g) => (
        <div className="groupLine" key={g.label}>
          <Users />
          {t(g.label)}
        </div>
      ))}
      <p className="warning">{t("noGuarantee")}</p>
      <Attribution source="published" />
    </section>
  );
}
function Answer({ item }: { item: Faq }) {
  const t = useText();
  return (
    <>
      <p>
        {t(item.answer)
          .replace("{fee}", fee)
          .replace("{fromDate}", displayDate(true))}
      </p>
      <Attribution source={item.source} />
    </>
  );
}
export function FaqAccordion({ items }: { items: Faq[] }) {
  const t = useText();
  return (
    <section className="faqList">
      <h2>{t("faqHeading")}</h2>
      {items.map((item) => (
        <details key={item.id}>
          <summary>
            {t(item.question)}
            <ChevronDown />
          </summary>
          <Answer item={item} />
        </details>
      ))}
    </section>
  );
}
export function ServiceActions({ start }: { start: Start }) {
  const t = useText(),
    [open, set] = useState(false);
  return (
    <>
      <div className="serviceActions">
        <button
          type="button"
          className="btn"
          onClick={() => start("placement")}
        >
          <FilePenLine />
          {t("applyHousing")}
        </button>
        <button
          type="button"
          className="rulesToggle"
          aria-expanded={open}
          aria-controls="conditions"
          onClick={() => set(!open)}
        >
          <BookOpen />
          {t("viewRules")}
        </button>
        <button
          type="button"
          className="outlineBtn"
          onClick={() => start("question")}
        >
          <MessagesSquare />
          {t("askDirect")}
        </button>
      </div>
      <section hidden={!open} id="conditions">
        <h2>{t("ruleTitle")}</h2>
        <Overview />
        <Attribution source="combined" />
        <Priority />
        <FaqAccordion items={service.faq} />
        <h3>{t("moreQuestions")}</h3>
        <div className="serviceActions">
          <button type="button" onClick={() => start("question")}>
            {t("askDirect")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => start("placement")}
          >
            {t("applyHousing")}
          </button>
        </div>
      </section>
    </>
  );
}
export function HousingQuestion({
  choose,
  submit,
  route,
}: {
  choose: Start;
  submit: () => void;
  route: React.ReactNode;
}) {
  const { draft, update, user } = usePortal(),
    t = useText();
  const match = matchInfo(foldHousing(draft.text));
  const [helpful, resolve] = useState(false),
    [confirmed, set] = useState(false);
  const recorded = useRef(false);
  const original = draft.analyzedText || "";
  const answers = !!original && !draft.direct && match.matched;
  useEffect(() => {
    if (recorded.current || !original || draft.direct) return;
    recorded.current = true;
    if (answers)
      countInfo(
        "displayed",
        match.hits.length + Number(match.overview || match.priority),
      );
    else countInfo("unmatched");
  }, []);
  if (helpful)
    return (
      <>
        <div className="saved" role="status">
          <CheckCircle2 />
          {t("resolvedLocal")}
        </div>
        <Link to="/">{t("returnHome")}</Link>
        <button className="btn" onClick={() => choose("placement")}>
          {t("applyHousing")}
        </button>
      </>
    );
  return (
    <>
      {answers ? (
        <section className="stack faqAnswer">
          <blockquote>{draft.text}</blockquote>
          {match.overview && (
            <>
              <h2>{t("ruleTitle")}</h2>
              <Overview />
              <Answer item={service.faq.find((x) => x.id === "initial")!} />
            </>
          )}
          {(match.overview || match.priority) && <Priority />}
          {match.hits.map((q) => (
            <section key={q.id}>
              <h3>{t(q.question)}</h3>
              <Answer item={q} />
            </section>
          ))}
          {match.direct && <p className="hint">{t("noLive")}</p>}
          <h3>{t("answeredQuestion")}</h3>
          <div className="serviceActions">
            <button
              type="button"
              className="btn helpful"
              onClick={() => {
                countInfo("helpful");
                resolve(true);
              }}
            >
              {t("helpfulYes")}
            </button>
            <button
              type="button"
              className="outlineBtn handoff"
              onClick={() => update({ ...draft, direct: true })}
            >
              {t("helpfulNo")}
            </button>
          </div>
        </section>
      ) : (
        <>
          {original && !match.matched && <p className="hint">{t("noLive")}</p>}
          {route}
          <label>
            {t("questionHint")}
            <textarea
              name="question"
              rows={3}
              maxLength={2000}
              readOnly={!!original}
              value={draft.text}
              onChange={(e) => {
                set(false);
                update({ ...draft, text: e.target.value });
              }}
            />
          </label>
          <label>
            {t("additional")}
            <textarea
              name="questionExtra"
              maxLength={1500}
              value={draft.questionExtra || ""}
              onChange={(e) => {
                set(false);
                update({ ...draft, questionExtra: e.target.value });
              }}
            />
          </label>
          {user && (
            <label className="confirmation">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => set(e.target.checked)}
              />
              {t("employeeConfirm")}
            </label>
          )}
          <button
            type="button"
            className="btn"
            disabled={!draft.text.trim() || (!!user && !confirmed)}
            onClick={submit}
          >
            {t(user ? "confirm" : "login")}
          </button>
        </>
      )}
      <button type="button" onClick={() => choose("placement")}>
        {t("applyHousing")}
      </button>
    </>
  );
}
