import {live} from "../shared/remote";
import { previewRoute, policy as sharedPolicy } from "../shared/policy";
import { ResidenceReview, RoutingCard } from "./Residence";
import { ShieldCheck } from "lucide-react";
import { SimaConfirmationModal } from "../components/SimaConfirmationModal";
import { profileComplete } from "../services/academics";
import { date } from "../services/dates";
import { fullName } from "../services/university";
import { confirmationInput, createAppeal } from "../services/model";
import { Stepper, ApplicationView } from "../components/Application";
import {
  university,
  application,
  department,
  routing,
} from "../services/university";
import { useState, useRef, useEffect } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Scale,
  Globe2,
  Building2,
  FileText,
  Wallet,
  GraduationCap,
  LoaderCircle,
  Sparkles,
} from "lucide-react";
import { useNavigate, Navigate, useLocation } from "react-router-dom";
import { usePortal } from "../state";
import { useText } from "../locales";
import {
  blank,
  createTicket,
  complete,
  required,
  newId,
  profileOf,
} from "../services/model";
import { classify } from "../shared/ai";
import { Attachment, Document } from "../components/Attachment";
const icons = [Scale, Globe2, Building2, FileText, Wallet, GraduationCap];
export function Services() {
  const { update } = usePortal(),
    go = useNavigate(),
    t = useText();
  return (
    <section className="services">
      <h2>{t("services")}</h2>
      <div className="grid md:grid-cols-2 lg:grid-cols-3">
        {icons.map((Icon, i) => (
          <button
            key={i}
            className={"service tone" + i}
            onClick={() => {
              if (i === 2) return go("/residence");
              update({ ...blank, text: t("ex" + i) });
              go("/new");
            }}
          >
            <span>
              <Icon />
            </span>
            <div>
              <h3>{t("c" + i)}</h3>
              <p>{t("d" + i)}</p>
              {i === 2 && <small className="always">{t("openAlways")}</small>}
            </div>
            <ArrowUpRight />
          </button>
        ))}
      </div>
    </section>
  );
}
export function Home({ standalone = false }) {
  const { draft, update,user } = usePortal(),
    t = useText(),
    go = useNavigate(),
    ref = useRef<HTMLTextAreaElement>(null);
  const [busy, set] = useState(false),
    [error, fail] = useState(false),
    alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  async function run() {
    if (busy) return;
    if (draft.text.trim().length < 10) {
      fail(true);
      ref.current?.focus();
      return;
    }
    set(true);
    const result = await classify(draft.text,!!user);
    if (alive.current) {
      if (
        draft.cat === 2 &&
        draft.intent === "placement" &&
        result.intent === "placement" &&
        draft.manualFields
      ) {
        for (const k of draft.manualFields) result.fields[k] = draft.fields[k];
        if (draft.fields.socialOther)
          result.fields.socialOther = draft.fields.socialOther;
        result.socialSelections = draft.socialSelections;
        result.manualFields = draft.manualFields;
        if (result.fields.previous === "no") delete result.fields.years;
      }
      update(
        !live && draft.cat !== undefined && draft.analyzedText === draft.text
          ? draft
          : { ...result, analyzedText: draft.text, file: draft.file },
      );
      go("/review");
    }
  }
  return (
    <>
      {standalone && <Stepper step={0} />}
      <section className="hero">
        <div className="composer">
          <h1>{t(standalone ? "new" : "heading")}</h1>
          <p>{t("intro")}</p>
          {live&&user&&<small>{t("aiSafe")}</small>}
          <fieldset disabled={busy} className="paper">
            <textarea
              ref={ref}
              maxLength={2000}
              placeholder={t("placeholder")}
              aria-label={t("original")}
              value={draft.text}
              onChange={(e) => {
                update({ ...draft, text: e.target.value });
                fail(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) run();
              }}
            />
            {error && <p role="alert">{t("short")}</p>}
            <div className="actions">
              <Attachment
                file={draft.file}
                change={(file) => update({ ...draft, file })}
              />
              <small>{draft.text.length} / 2000</small>
              <button
                className="btn"
                disabled={!draft.text.trim() || busy}
                onClick={run}
                aria-live="polite"
              >
                {busy ? (
                  <>
                    {t("analyze")}
                    <LoaderCircle className="animate-spin" />
                  </>
                ) : (
                  <>
                    {t("send")}
                    <ArrowRight />
                  </>
                )}
              </button>
            </div>
          </fieldset>
          {!standalone && draft.text.trim() && (
            <div className="heroProgress">
              <Stepper step={0} />
            </div>
          )}
          <div className="quick">
            {icons.slice(0, 3).map((Icon, i) => (
              <button
                disabled={busy}
                key={i}
                onClick={() => {
                  update({ ...blank, file: draft.file, text: t("ex" + i) });
                  fail(false);
                  ref.current?.focus();
                }}
              >
                <Icon />
                {t("q" + i)}
              </button>
            ))}
          </div>
        </div>
      </section>
      {!standalone && <Services />}
    </>
  );
}
export function Review() {
  const { draft, update, user, rows, save } = usePortal(),
    go = useNavigate(),
    t = useText();
  const loc = useLocation();
  const [modal, open] = useState(false);
  const [ready, mark] = useState(false);
  useEffect(() => {
    check(undefined);
    open(false);
  }, [loc.key, draft, user]);
  const [error, fail] = useState(false),
    [confirmed, check] = useState<number>(),
    [id] = useState("Qaralama"),
    [start] = useState(Date.now);
  const { cat, fields } = draft,
    known = draft.detected ?? [];
  const info=live&&<div role="status" className="hint">
    {draft.aiWarning ? t(draft.aiWarning)+" "+t("aiManual") : draft.aiExplanation ? t("aiAnalysis")+" · "+(cat===0?t("aiAppeal"):t("aiDetected")+" · "+t("c"+cat)) : t("aiRules")}
  </div>;
  if(live&&draft.aiUncertain&&cat!==undefined)return <section className="wrap panel stack">{info}
    <h2>{t("aiClarify")}</h2><p>{draft.text}</p>
    <label>{t("category")}<select value={cat} onChange={e=>update({...draft,cat:+e.target.value,fields:{},intent:undefined,detected:[],editedBody:undefined,aiExplanation:undefined})}>
    {Array.from({length:7},(_,k)=><option key={k} value={k}>{t("c"+k)}</option>)}</select></label>
    <button className="btn" onClick={()=>update({...draft,aiUncertain:false,intent:cat===2?"choose":undefined})}>{t("aiCheck")}</button>
    <button onClick={()=>go("/new")}>{t("edit")}</button></section>
  if (cat === 2) return <>{info&&<div className="wrap">{info}</div>}<ResidenceReview /></>;
  if (cat === undefined) return <Navigate to="/new" replace />;
  const profile = profileOf(user),
    preview =
      (loc.search === "?preview" || loc.state?.resume) && complete(cat, fields);
  const requiredDocument =
    sharedPolicy().categories[String(cat)]?.documents?.trim();
  const incomplete = user && (live||cat === 0) && !profileComplete(profile);
  const doc =
    preview && !incomplete
      ? { ...application(draft, profile, start), draft: cat === 0 }
      : undefined;

  const dept = department(
    previewRoute(
      routing(cat, profile),
      cat,
      draft.text,
      profile.faculty,
      draft.intent,
    ),
    t,
  );
  function move(n: number) {
    if (n !== 2) mark(false);
    check(undefined);
    fail(false);
    if (!n) go("/new");
    else if (n === 1) go("/review");
    else go("/review?preview");
    window.scrollTo(0, 0);
  }
  return (
    <section className="wrap panel stack">
      <Stepper step={preview ? (confirmed ? 3 : 2) : 1} back={move} />
      <h1>{t(preview ? "preview" : "new")}</h1>
      {live?info:<div className="hint">
        <Sparkles />
        {t("simulation")}
      </div>}
      <RoutingCard cat={cat} />
      {loc.state?.saved && (
        <div role="status" className="saved">
          {t("saved")}
        </div>
      )}
      {incomplete ? (
        <>
          <p>{t("incomplete")}</p>
          <button
            className="btn"
            onClick={() =>
              go("/profile", { state: { returnTo: loc.pathname + loc.search } })
            }
          >
            {t("completeProfile")}
          </button>
        </>
      ) : doc ? (
        <>
          {!user && <p>{t("demoName")}</p>}
          {live&&user&&<details><summary>{t("aiEdit")}</summary>
            <textarea maxLength={2500} aria-label={t("aiEdit")} defaultValue={doc.body}
              onBlur={e=>{if(e.target.value.trim()!==doc.body)update({...draft,editedBody:e.target.value.trim()})}}/>
          </details>}
          <ApplicationView doc={doc} onReady={mark} id={id} cat={cat} />
          <Document file={draft.file} />
          {modal && confirmed && user && cat === 0 && (
            <SimaConfirmationModal
              snapshot={confirmationInput(draft, profile, doc)}
              details={[
                ["studentFull", fullName(profile)],
                ["kind", t("c0")],
                ["subject", fields.subject],
                ["dept", dept],
                ["applicationDate", date(start, false)],
              ]}
              cancel={() => open(false)}
              submit={async (service) => {
                const item = createAppeal(draft, profile, doc, service);
                if (!(await save([item, ...rows]))) return false;
                go("/receipt/" + item.id, {
                  replace: true,
                  state: { submitted: true },
                });
                return true;
              }}
            />
          )}
          {user && (
            <label className="confirmation">
              <input
                type="checkbox"
                disabled={!ready}
                checked={!!confirmed}
                onChange={(e) =>
                  check(e.target.checked ? Date.now() : undefined)
                }
              />
              {t("verify")}
            </label>
          )}
          <div className="flex flex-wrap gap-3 justify-between">
            <button onClick={() => move(1)}>{t("edit")}</button>
            <button
              className="btn"
              disabled={!!user && (!confirmed || !ready)}
              onClick={async () => {
                if (!user)
                  return go("/login", { state: { from: "/review?preview" } });
                if (!confirmed) return;
                if (cat === 0) {
                  open(true);
                  return;
                }
                const item = createTicket(
                  draft,
                  profile,
                  doc,
                  newId(),
                  confirmed,
                );
                if (await save([item, ...rows]))
                  go("/requests/" + item.id, {
                    replace: true,
                    state: { submitted: true },
                  });
              }}
            >
              {user && cat === 0 && <ShieldCheck />}
              {t(user ? (cat === 0 ? "simaButton" : "confirm") : "login")}
              <ArrowRight />
            </button>
          </div>
        </>
      ) : (
        <>
          <label>
            {t("category")}
            <select
              value={cat}
              onChange={(e) =>
                update({
                  ...draft,
                  cat: Number(e.target.value),aiExplanation:undefined,aiWarning:undefined,editedBody:undefined,
                  intent: undefined,
                  fields: {},
                  detected: [],
                })
              }
            >
              {Array.from({ length: 7 }, (_, i) => (
                <option key={i} value={i}>
                  {t("c" + i)}
                </option>
              ))}
            </select>
          </label>
          <h2>{t("info")}</h2>
          {requiredDocument && (
            <div className="hint">
              <p>
                {t("documents")} · DEMO · {requiredDocument}
              </p>
              <p>{t("safeFiles")}</p>
              <Attachment
                file={draft.file}
                change={(file) => update({ ...draft, file })}
              />
            </div>
          )}
          <p>{draft.text}</p>
          {known.map((k) => (
            <div key={k}>
              <strong>{t(k)}</strong> · {fields[k]}
            </div>
          ))}
          {known.length > 0 && (
            <button
              className="outlineBtn"
              onClick={() => update({ ...draft, detected: [] })}
            >
              {t("edit")}
            </button>
          )}
          {!complete(cat, fields) && <p>{t("missing")}</p>}
          {required(cat)
            .filter((k) => !known.includes(k))
            .map((k) => (
              <label key={k}>
                {t(k)}
                <input
                  name={k}
                  placeholder={k === "date" ? t("format") : undefined}
                  inputMode={k === "date" ? "numeric" : "text"}
                  maxLength={k === "date" ? 10 : 300}
                  value={fields[k] || ""}
                  onChange={(e) => {
                    let v = e.target.value;
                    if (k === "date") {
                      v = v
                        .replace(/\D/g, "")
                        .slice(0, 8)
                        .replace(/^(\d\d)(\d)/, "$1.$2")
                        .replace(/^(\d\d\.\d\d)(\d)/, "$1.$2");
                    }
                    fail(false);
                    update({ ...draft, editedBody:undefined, fields: { ...fields, [k]: v } });
                  }}
                />
              </label>
            ))}
          {error && <p role="alert">{t("valid")}</p>}
          <div className="flex flex-wrap gap-3 justify-between">
            <button onClick={() => move(0)}>{t("back")}</button>
            <button
              className="btn"
              onClick={() =>
                complete(cat, fields) && (!requiredDocument || draft.file)
                  ? move(2)
                  : fail(true)
              }
            >
              {t("preview")}
              <ArrowRight />
            </button>
          </div>
        </>
      )}
    </section>
  );
}
