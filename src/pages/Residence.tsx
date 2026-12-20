import { previewRoute, policy as sharedPolicy } from "../shared/policy";
import { service, countInfo } from "../services/serviceInfo";
import { validOther, socialOf } from "../services/workflows";
import {
  ServiceActions,
  HousingQuestion,
} from "../components/HousingInformation";
import {
  DuplicateWarning,
  HistoryYears,
  SocialOptions,
} from "../components/ResidenceFields";
import { useRef, useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Building2, Route, ArrowRight } from "lucide-react";
import { usePortal } from "../state";
import { useText } from "../locales";
import { blank, profileOf, residenceTicket } from "../services/model";
import { profileComplete, profileKeys } from "../services/academics";
import { application, department, routing } from "../services/university";
import {
  validPhone,
  closed,
  placement,
  housingValid,
  type Intent,
} from "../services/workflows";
import { Stepper, ApplicationView } from "../components/Application";

export function RoutingCard({
  cat,
  info = false,
}: {
  cat: number;
  info?: boolean;
}) {
  const { user, draft } = usePortal(),
    t = useText();
  return (
    <section className="hint routeCard">
      {sharedPolicy().categories[info ? "question" : "2"]?.documents && (
        <p>
          {t("documents")} · DEMO ·{" "}
          {sharedPolicy().categories[info ? "question" : "2"].documents}
        </p>
      )}
      <h3>
        <Route />
        {t("routeTitle")}
      </h3>
      <p>{t(cat === 2 && !info ? "routeHouse" : "routeOther")}</p>
      <strong>
        {department(
          previewRoute(
            routing(cat, profileOf(user)),
            cat,
            draft.text,
            profileOf(user).faculty,
            info ? "question" : draft.intent,
          ),
          t,
        )}
      </strong>
    </section>
  );
}
export function ResidenceService() {
  const t = useText(),
    go = useNavigate(),
    { update } = usePortal();
  function start(intent: Intent) {
    update({
      ...blank,
      text: "",
      cat: 2,
      intent,
      direct: intent === "question",
    });
    go("/review");
  }
  return (
    <section className="wrap stack panel">
      <Building2 className="houseIcon" />
      <h1>{t(service.title)}</h1>
      <p>{t(service.description)}</p>
      <span className="always">{t("openAlways")}</span>
      <p>{t("openNote")}</p>
      <ServiceActions start={start} />
      <Link to="/requests?category=2">{t("followHousing")}</Link>
    </section>
  );
}
// A shorter form can otherwise clamp the browser's scroll position at the page bottom.
// Reserve only the current viewport extent, releasing it as the reader scrolls back.
function useFormExtent(step: number) {
  useEffect(() => {
    if (step !== 1) return;
    const body = document.body;
    const reset = () => body.style.removeProperty("min-height");
    function release() {
      if (
        body.style.minHeight &&
        scrollY + innerHeight < parseFloat(body.style.minHeight)
      )
        body.style.minHeight = scrollY + innerHeight + "px";
    }
    window.addEventListener("scroll", release, { passive: true });
    window.addEventListener("resize", reset);
    return () => {
      reset();
      window.removeEventListener("scroll", release);
      window.removeEventListener("resize", reset);
    };
  }, [step]);
  return () => {
    document.body.style.minHeight = Math.ceil(scrollY + innerHeight) + "px";
  };
}
export function ResidenceReview() {
  const { draft, user, update, rows, save } = usePortal(),
    go = useNavigate(),
    loc = useLocation(),
    t = useText();
  const p = profileOf(user),
    f = draft.fields,
    intent = draft.intent || "choose";
  const [error, fail] = useState(false),
    [checked, tick] = useState<number>(),
    [ready, mark] = useState(false),
    lock = useRef(false);
  const [time] = useState(Date.now);
  const [editing, edit] = useState(false),
    [body, setBody] = useState("");
  const customValid =
    !socialOf(draft).includes("other") || validOther(f.socialOther);

  const step =
    loc.search === "?preview" && housingValid(f) && customValid
      ? 2
      : loc.search === "?additional"
        ? 1
        : 0;
  const keepExtent = useFormExtent(step);
  const active = rows
    .filter(
      (r) =>
        placement(r) &&
        !closed(r) &&
        r.studentId === p.studentId &&
        !r.scenario,
    )
    .sort((a, b) => b.history[0].time - a.history[0].time);
  function move(n: number) {
    go("/review" + (["", "?additional", "?preview"][n] || ""));
  }
  useEffect(() => {
    tick(undefined);
  }, [draft, user]);
  useEffect(() => {
    tick(undefined);
    fail(false);
    edit(false);
    window.scrollTo(0, 0);
  }, [step]);
  function choose(value: Intent) {
    update({
      ...draft,
      intent: value,
      direct: value === "question",
      analyzedText: value === "question" ? undefined : draft.analyzedText,
    });
    move(0);
  }
  function field(k: string, v: string) {
    fail(false);
    tick(undefined);
    update({
      ...draft,
      manualFields: [...new Set([...(draft.manualFields || []), k])],
      editedBody: undefined,
      fields: {
        ...f,
        [k]: v,
        ...(k === "previous" && v === "no" ? { years: "" } : {}),
      },
    });
  }
  const login = () => go("/login", { state: { from: "/review" + loc.search } });
  const doc =
    step === 2 ? { ...application(draft, p, time), draft: true } : undefined;
  async function submit() {
    if (!user) {
      if (intent === "question") update({ ...draft, direct: true });
      return login();
    }
    if (lock.current) return;
    if (
      intent === "placement" &&
      (!doc ||
        !checked ||
        !ready ||
        editing ||
        !customValid ||
        !housingValid(f))
    )
      return;
    if (intent === "question" && !draft.text.trim()) return fail(true);
    lock.current = true;
    const item = residenceTicket(
      {
        ...draft,
        fields: intent === "question" ? {} : f,
        text: draft.text || f.reason,
      },
      p,
      doc,
      checked || Date.now(),
    );
    if (await save([item, ...rows])) {
      if (intent === "question") countInfo("handoffs");
      go((doc ? "/receipt/" : "/requests/") + item.id, {
        replace: true,
        state: { submitted: true },
      });
    } else lock.current = false;
  }
  const label = (k: string) => t(k === "reason" ? "stayReason" : k);
  const category = (
    <label>
      {t("category")}
      <select
        value="2"
        onChange={(e) => {
          update({ ...blank, text: draft.text, cat: Number(e.target.value) });
          move(0);
        }}
      >
        {Array.from({ length: 7 }, (_, i) => (
          <option key={i} value={i}>
            {t("c" + i)}
          </option>
        ))}
      </select>
    </label>
  );
  const actions = (
    <div className="flex flex-wrap gap-3">
      <button type="button" className="btn" onClick={() => choose("placement")}>
        {t("applyHousing")}
      </button>
      <button
        type="button"
        className="outlineBtn"
        onClick={() => choose("question")}
      >
        {t("askHousing")}
      </button>
    </div>
  );
  return (
    <section className="wrap panel stack residence">
      {intent === "placement" && (
        <Stepper
          step={checked ? 3 : step}
          back={move}
          labels={["info", "added", "preview", "confirmSend"]}
        />
      )}
      <h1>{t("c2")}</h1>
      <p className="hint">{t("demoHousing")}</p>
      {draft.file && <p className="warning">{t("fileNotice")}</p>}
      {step === 0 && category}
      {intent === "choose" || intent === "followup" ? (
        <>
          <p>{draft.text}</p>
          <h2>{t("chooseHousing")}</h2>
          <Link to="/requests?category=2">{t("followHousing")}</Link>
          {actions}
        </>
      ) : intent === "question" ? (
        <HousingQuestion
          choose={choose}
          submit={submit}
          route={<RoutingCard cat={2} info />}
        />
      ) : !user ? (
        <>
          <RoutingCard cat={2} />
          <button type="button" className="btn" onClick={login}>
            {t("login")}
          </button>
          <button type="button" onClick={() => choose("question")}>
            {t("askHousing")}
          </button>
        </>
      ) : !profileComplete(p) ? (
        <>
          <p>{t("incomplete")}</p>
          <button
            type="button"
            className="btn"
            onClick={() =>
              go("/profile", { state: { returnTo: "/review" + loc.search } })
            }
          >
            {t("completeProfile")}
          </button>
        </>
      ) : step === 0 ? (
        <>
          <RoutingCard cat={2} />
          {active.length > 0 && (
            <DuplicateWarning rows={active} next={() => move(1)} />
          )}
          <h2>{t("info")}</h2>
          {draft.text && <p>{draft.text}</p>}
          <dl className="profileSummary">
            {profileKeys.map((k) => (
              <div key={k}>
                <dt>{t(k === "email" ? "universityEmail" : k)}</dt>
                <dd>{p[k] || "—"}</dd>
              </div>
            ))}
          </dl>
          <Link to="/profile" state={{ returnTo: "/review" }}>
            {t("profile")} · {t("edit")}
          </Link>
          {!active.length && (
            <button type="button" className="btn" onClick={() => move(1)}>
              {t("continueForm")} <ArrowRight />
            </button>
          )}
          <button type="button" onClick={() => choose("question")}>
            {t("askHousing")}
          </button>
        </>
      ) : step === 1 ? (
        <form
          onChangeCapture={keepExtent}
          className="stack"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!housingValid(f) || !customValid) {
              fail(true);
              requestAnimationFrame(() => {
                const el = document.querySelector<HTMLElement>(
                  ".residence form [aria-invalid=true],.residence form .fieldError",
                );
                if (el) {
                  const section = el.closest("details");
                  if (section) section.open = true;
                  el.scrollIntoView({ block: "center" });
                }
              });
              return;
            }
            move(2);
          }}
        >
          <h2>{t("added")}</h2>
          <p>{t("privacyHint")}</p>
          {["residence", "phone", "reason"].map((k) => {
            const invalid =
              error &&
              (!f[k]?.trim() || (k === "phone" && !validPhone(f.phone)));
            const props = {
              name: k,
              value: f[k] || "",
              required: true,
              "aria-invalid": invalid,
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
              ) => field(k, e.target.value),
            };
            return (
              <label key={k}>
                {label(k)}
                {k === "reason" ? (
                  <textarea
                    {...props}
                    rows={4}
                    maxLength={3000}
                    placeholder={t("reasonHint")}
                  />
                ) : (
                  <input
                    {...props}
                    maxLength={k === "phone" ? 24 : 120}
                    type={k === "phone" ? "tel" : "text"}
                    placeholder={k === "phone" ? "+994 XX XXX XX XX" : ""}
                  />
                )}
                {invalid && (
                  <small className="fieldError" role="alert">
                    {t(k === "phone" ? "badPhone" : "requiredField")}
                  </small>
                )}
              </label>
            );
          })}
          <fieldset>
            <legend>{t("previous")}</legend>
            <div className="flex gap-6">
              {["yes", "no"].map((k) => (
                <label key={k} className="option">
                  <input
                    name="previous"
                    type="radio"
                    checked={f.previous === k}
                    value={k}
                    onChange={() => field("previous", k)}
                  />
                  {t(k)}
                </label>
              ))}
            </div>
            {error && !f.previous && (
              <small className="fieldError">{t("requiredField")}</small>
            )}
          </fieldset>
          {f.previous === "yes" && (
            <HistoryYears year={p.academicYear} field={field} error={error} />
          )}
          <label>
            {t("additional")}
            <textarea
              name="additional"
              maxLength={3000}
              value={f.additional || ""}
              onChange={(e) => field("additional", e.target.value)}
            />
          </label>
          <SocialOptions error={error} />
          <div className="formNav">
            <button type="button" onClick={() => move(0)}>
              {t("back")}
            </button>
            <button type="submit" className="btn">
              {t("preview")}
              <ArrowRight />
            </button>
          </div>
        </form>
      ) : (
        doc && (
          <>
            <h2>{t("preview")}</h2>
            {editing ? (
              <div className="stack bodyEditor">
                <label>
                  {t("bodyHint")}
                  <textarea
                    rows={12}
                    lang="az"
                    name="body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </label>
                <div className="formNav">
                  <button type="button" onClick={() => edit(false)}>
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    className="outlineBtn"
                    disabled={!body.trim()}
                    onClick={() => {
                      update({ ...draft, editedBody: body.trim() });
                      edit(false);
                    }}
                  >
                    {t("applyBody")}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="outlineBtn editBody"
                onClick={() => {
                  tick(undefined);
                  setBody(doc.body);
                  edit(true);
                }}
              >
                {t("editBody")}
              </button>
            )}
            <ApplicationView doc={doc} onReady={mark} id="Qaralama" cat={2} />
            <label className="confirmation">
              <input
                type="checkbox"
                disabled={!ready || editing}
                checked={!!checked}
                onChange={(e) =>
                  tick(e.target.checked ? Date.now() : undefined)
                }
              />
              {t("verify")}
            </label>
            <div className="formNav">
              <button type="button" onClick={() => move(1)}>
                {t("edit")}
              </button>
              <button
                type="button"
                className="btn"
                disabled={!checked || !ready || editing}
                onClick={submit}
              >
                {t("submitAppeal")}
                <ArrowRight />
              </button>
            </div>
          </>
        )
      )}
    </section>
  );
}
