import {live} from "../shared/remote";
import {aiError,requestAI} from "../shared/ai";
import { Decision, Result } from "../components/Outcome";
import { socialOf } from "../services/workflows";
export { Groups } from "./Groups";
import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  ShieldCheck,
  Send,
  Sparkles,
  LockKeyhole,
} from "lucide-react";
import { date } from "../services/dates";
import {
  last,
  sampleDocument,
  type Ticket,
  type FileData,
} from "../services/model";
import { closed, placement } from "../services/workflows";
import { ApplicationView } from "../components/Application";
import { Reference } from "../components/RequestActions";
import { Attachment, Document } from "../components/Attachment";
import { destination, overdue } from "../shared/repository";
import {
  suggest,
  people,
  eligible,
  manager,
  staffById,
  destLabel,
  submitted,
  owns,
  forwardOptions,
  waiting,
} from "./people";
import { scheduleOf, stages } from "./actions";
import { matcher, groups, writer } from "./assistant";
import { Badge, student, topicLabel, url, useOffice, day } from "./context";
import { Booking } from "./Booking";
export { Meetings } from "./Booking";
function Assignment({ r }: { r: Ticket }) {
  const { user, rows, act, t } = useOffice(),
    rec = suggest(r, rows),
    [target, set] = useState("");
  const id = target || rec?.u.id;
  return (
    <div className="box flow">
      <h3>
        {t("assignee")} ·{" "}
        {staffById(r.assignedEmployeeId)?.name || t("unassigned")}
      </h3>
      {!closed(r) && !r.assignedEmployeeId && (
        <button
          className="primary"
          onClick={() => act({ ...cmd(r), kind: "claim" })}
        >
          {t("claim")}
        </button>
      )}
      {!closed(r) && manager(user) && (
        <>
          {rec && (
            <div className="callout">
              <b>
                {t("suggested")} · {rec.u.name}
              </b>
              <p>
                {t("leastLoad")} · {t("availableNow")}
              </p>
              <details>
                <summary>{t("loadInfo")}</summary>
                {t("workRule")}
              </details>
              <meter
                aria-label={t("working")}
                max={Math.max(1, rows.filter((r) => !closed(r)).length)}
                value={rec.count}
              />
              {rec.count} · {t("working")} / {rec.late} · {t("lateList")} /{" "}
              {rec.soon} · {t("soon")}
            </div>
          )}
          <select
            aria-label={t("assignee")}
            value={id || ""}
            onChange={(e) => set(e.target.value)}
          >
            <option value="">{t("choose")}</option>
            {people
              .filter((a) => eligible(a, r))
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </select>
          <button
            disabled={!id || r.assignedEmployeeId === id}
            onClick={() =>
              act(
                { ...cmd(r), kind: "assign", target: id },
                t("assign") + " · " + staffById(id)?.name + "?",
              )
            }
          >
            {t("assign")}
          </button>
          {r.acknowledgedAt && <strong>{t("ackDone")}</strong>}
          {overdue(r) && !r.acknowledgedAt && (
            <button onClick={() => act({ ...cmd(r), kind: "ack" })}>
              {t("ack")}
            </button>
          )}
        </>
      )}
    </div>
  );
}
const cmd = (r: Ticket) => ({ id: r.id, version: r.version });
function FileInfo({ file, time }: { file?: FileData; time: number }) {
  if (
    !file ||
    !/^data:(image\/(jpeg|png)|application\/pdf);base64,/.test(file.url)
  )
    return null;
  return (
    <div>
      <small>
        {file.url.split(";")[0].slice(5)} ·{" "}
        {Math.ceil(atob(file.url.split(",")[1]).length / 1024)} KB ·{" "}
        {date(time)}
      </small>
      <Document file={file} />
    </div>
  );
}
function Conversation({ r }: { r: Ticket }) {
  const { t, act, user } = useOffice(),
    [body, set] = useState(""),
    [file, attach] = useState<FileData>(),
    s = last(r).status;
  const [preview, propose] = useState<string>(),
    [original, remember] = useState<string>();
  const [generating,generate]=useState(false),[aiMessage,notifyAI]=useState(""),[variant,cycle]=useState(0);
  const canReply = !placement(r) && [0, 1, 2].includes(s);
  const kinds = [
    "message",
    ...(canReply ? ["official"] : []),
    ...([3, 4, 13, 14, 15, 20].includes(s) ? [] : ["requestInfo"]),
  ];
  const [mode, choose] = useState("message"),
    kind = kinds.includes(mode) ? mode : "message";
  return (
    <section className="box flow">
      <h3>{t("conversation")}</h3>
      {r.messages?.map((m, i) =>
        m.kind === "official" ? (
          <div key={i}>
            <Decision id={r.id} m={m} />
            <FileInfo file={m.file} time={m.time} />
          </div>
        ) : (
          <div className={m.sender ? "callout" : "bubble"} key={i}>
            <b>
              {m.sender || t("studentRole")} · {t(m.kind || "message")}
            </b>
            <small>{date(m.time)}</small>
            <p>{m.text}</p>
            <FileInfo file={m.file} time={m.time} />
          </div>
        ),
      )}
      {!r.messages?.length && <p>{t("noMail")}</p>}
      {!closed(r) && owns(user, r) && (
        <>
          <label>
            {t("replyType")}
            <select value={kind} onChange={(e) => choose(e.target.value)}>
              {kinds.map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t(kind === "official" ? "officialBody" : "messageBody")}
            <textarea
              rows={4}
              maxLength={3000}
              value={body}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <details>
            <summary>
              <Sparkles /> {t("assistant")} · {live?"OpenAI":"DEMO"}
            </summary>
            {live&&<>
              <button type="button" disabled={generating} onClick={async()=>{
                generate(true);notifyAI("");propose(undefined)
                try{
                  const result=await requestAI("reply",{id:r.id,variant:variant%2})
                  propose(result.draft);cycle(variant+1)
                  if(result.needsClarification)notifyAI("aiReview")
                }catch(e){notifyAI(aiError(e))}finally{generate(false)}
              }}>{t(generating?"aiWait":variant?"aiAgain":"assistant")}</button>
              {aiMessage&&<p role="status">{t(aiMessage)}</p>}
              <small>{t("aiRules")}</small>
            </>}
            <div className="tools">
              {["formalize", "shorten", "clarify", "suggest"].map((k) => (
                <button
                  key={k}
                  onClick={() =>
                    propose(writer.draft(k, body, t, matcher.topic(r)))
                  }
                >
                  {t(k)}
                </button>
              ))}
            </div>
            {preview !== undefined && (
              <div className="callout">
                <p>{preview}</p>
                <button
                  onClick={() => {
                    remember(body);
                    set(preview);
                    propose(undefined);
                  }}
                >
                  {t("useDraft")}
                </button>
                <button onClick={() => propose(undefined)}>
                  {t("discardDraft")}
                </button>
              </div>
            )}
            {original !== undefined && (
              <button
                onClick={() => {
                  set(original);
                  remember(undefined);
                }}
              >
                {t("undoDraft")}
              </button>
            )}
          </details>
          {s !== 14 && (
            <>
              <small>{t("safeFiles")}</small>
              <Attachment file={file} change={attach} />
            </>
          )}
          <button
            className="primary"
            disabled={!body.trim()}
            onClick={async () => {
              if (
                await act(
                  { ...cmd(r), kind, body, file: s === 14 ? undefined : file },
                  t(kind) + " · " + r.id + "?",
                )
              ) {
                set("");
                propose(undefined);
                remember(undefined);
                attach(undefined);
                choose("message");
              }
            }}
          >
            <Send />
            {t("send")}
          </button>
        </>
      )}
    </section>
  );
}
function Actions({ r }: { r: Ticket }) {
  const { t, act } = useOffice(),
    [body, set] = useState(""),
    s = last(r).status;
  const forward = forwardOptions(r);
  return (
    <div className="box flow">
      <h3>{t("review")}</h3>
      {placement(r) && (
        <label>
          {t("outcome")}
          <textarea
            value={body}
            maxLength={2000}
            onChange={(e) => set(e.target.value)}
          />
        </label>
      )}
      {stages(r)
        .filter(
          (stage) =>
            ![14, 16].includes(stage) ||
            scheduleOf(r).some(
              (m) => m.phase === "held" && m.at === r.appointment?.at,
            ),
        )
        .map((stage) => (
          <button
            key={stage}
            className="primary"
            disabled={stage === 16 && !body.trim()}
            onClick={async () => {
              if (
                await act(
                  { ...cmd(r), kind: "review", stage, body },
                  r.id + " · " + t("s" + stage) + "?",
                )
              )
                set("");
            }}
          >
            {t("s" + stage)} →
          </button>
        ))}
      {s === 4 && (
        <button
          className="primary"
          onClick={() =>
            act(
              { ...cmd(r), kind: "complete" },
              r.id + " · " + t("complete") + "?",
            )
          }
        >
          {t("complete")}
        </button>
      )}
      {placement(r) && (
        <button
          className="danger"
          disabled={!body.trim()}
          onClick={() =>
            act(
              { ...cmd(r), kind: "reject", body },
              t("reject") + " · " + body + "?",
            )
          }
        >
          {t("reject")}
        </button>
      )}
      {forward.map((target) => (
        <button
          key={target}
          onClick={() =>
            act(
              { ...cmd(r), kind: "forward", target },
              r.id + " → " + t(destLabel(target)) + "?",
            )
          }
        >
          {t("forward")} · {t(destLabel(target))}
        </button>
      ))}
      {[3, 20].includes(s) && <small>{t("awaitReply")}</small>}
      {!placement(r) && [0, 1, 2].includes(s) && (
        <small>{t("officialHint")}</small>
      )}
    </div>
  );
}
export function Workspace({ r }: { r: Ticket }) {
  const { user, notes, act, t } = useOffice(),
    [note, write] = useState(""),
    allowed = owns(user, r),
    edit = allowed && !closed(r),
    doc = r.document ?? sampleDocument(r),
    p = r.profile ?? r.studentProfileSnapshot;
  const internal = notes.filter((n) => n.requestId === r.id);
  return (
    <div className="flow">
      <div className="box line caseHead">
        <div>
          <h2>
            {r.id} <Reference id={r.id} />
          </h2>
          <small>
            {t("c" + r.cat)} · {t(destLabel(destination(r)))} ·{" "}
            {staffById(r.assignedEmployeeId)?.name || t("unassigned")} ·{" "}
            {t("sent")} {date(submitted(r))}
          </small>
          {!closed(r) && r.deadline && (
            <b>
              {t("deadline")} · {date(r.deadline)}
            </b>
          )}
        </div>
        <Badge r={r} />
      </div>
      <Result r={r} />
      <div className="workspace">
        <div className="flow">
          <Assignment r={r} />
          {!edit && (
            <p className="callout">{t(closed(r) ? "locked" : "claimHint")}</p>
          )}
          {edit && (
            <>
              <Actions r={r} />
              {r.intent !== "question" && <Booking r={r} />}
            </>
          )}
          <div className="box flow">
            <h3>{t("routeInfo")}</h3>
            <strong>{t(destLabel(destination(r)))}</strong>
            {t("c" + r.cat)} · {t("routeDemo")}
          </div>
          <details className="box">
            <summary>{t("timeline")}</summary>
            {r.history.map((e, i) => (
              <div className="item" key={i}>
                {t("s" + e.status)}{" "}
                {closed(r) && i === r.history.length - 1 ? "✓" : ""}{" "}
                {e.department && t(destLabel(e.department))}
                <small>{date(e.time)}</small>
              </div>
            ))}
            {[
              ...(r.events || []).filter(
                (e) =>
                  e.action !== "created" &&
                  (e.previous === e.next ||
                    ["assign", "claim"].includes(e.action)),
              ),
              ...internal,
            ]
              .sort((a, b) => a.time - b.time)
              .map((e) => (
                <div className="item" key={e.id}>
                  {t(e.action)} ·{" "}
                  {staffById(e.actorId)?.name ||
                    t(e.role === "student" ? "studentRole" : "system")}{" "}
                  {staffById(e.target)?.name}
                  <small>{date(e.time)}</small>
                </div>
              ))}
            {r.invitations?.map((i) => (
              <p key={i.sent}>
                {date(i.sent)} · {t(i.state)} · {date(i.changed || i.sent)}
              </p>
            ))}
          </details>
        </div>
        <div className="flow">
          {!placement(r) || allowed ? (
            <>
              <section className="box">
                <h3>{t("studentInfo")}</h3>
                <h2>{p ? student(r) : t("missingData")}</h2>
                {placement(r) &&
                  socialOf(r).map((k) => (
                    <span className="tag" key={k}>
                      {t("pick_" + k)} {k === "other" && r.fields.socialOther}
                    </span>
                  ))}
                {p && (
                  <p>
                    {p.studentId} · {p.faculty} · {p.specialization}
                    <br />
                    {p.academicYear} · {p.groupNumber} · {p.educationLevel}
                    <br />
                    {p.email} {r.fields.phone}
                  </p>
                )}
                {r.cat === 0 && r.fields.subject && (
                  <p>
                    {r.fields.subject} · {r.fields.date}
                  </p>
                )}
                {r.confirmationMethod === "SIMA_DEMO" && (
                  <span className="tag green">
                    <ShieldCheck />
                    {t("simBadge")}
                  </span>
                )}
                <h3>{t("original")}</h3>
                <p>
                  {r.text || t("missingData")} {r.questionExtra}
                </p>
                {r.extra && <p>{r.extra}</p>}
                {r.mockCertificate && <p>{t("placeholderDoc")} · DEMO</p>}
                {r.checklist?.map((c) => (
                  <span key={c} className="tag">
                    {t(c)}
                  </span>
                ))}
                {[
                  ...(r.attachments?.length ? r.attachments : [r.file]),
                  r.extraFile,
                ].map((f, i) => (
                  <FileInfo key={i} file={f} time={submitted(r)} />
                ))}
              </section>
              {doc && r.intent !== "question" && (
                <details className="box appDoc">
                  <summary>{t("finalTitle")}</summary>
                  {!r.document && <p>{t("missingData")}</p>}
                  <ApplicationView doc={doc} cat={r.cat} id={r.id} />
                </details>
              )}
              <details className="box mailDoc">
                <summary>
                  {t("conversation")} · {r.messages?.length || 0}
                </summary>
                <Conversation key={r.id} r={r} />
              </details>
              {allowed && (
                <details className="box noteDoc">
                  <summary>
                    <LockKeyhole /> {t("internal")}
                  </summary>
                  {internal.map((n) => (
                    <div className="bubble" key={n.id}>
                      <small>
                        {staffById(n.actorId)?.name} · {date(n.time)}
                      </small>
                      {n.body}
                    </div>
                  ))}
                  {edit && (
                    <>
                      <textarea
                        aria-label={t("internal")}
                        value={note}
                        onChange={(e) => write(e.target.value)}
                      />
                      <button
                        disabled={!note.trim()}
                        onClick={async () => {
                          if (
                            await act({ ...cmd(r), kind: "note", body: note })
                          )
                            write("");
                        }}
                      >
                        {t("note")}
                      </button>
                    </>
                  )}
                </details>
              )}
            </>
          ) : (
            <div className="box">{t("claimHint")}</div>
          )}
        </div>
      </div>
    </div>
  );
}
