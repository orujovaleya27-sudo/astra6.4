import {live} from "../shared/remote";
import {aiError,requestAI} from "../shared/ai";
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { groups, writer } from "./assistant";
import { destLabel, submitted } from "./people";
import { topicLabel, url, useOffice } from "./context";
import type { Ticket } from "../services/model";
import { date } from "../services/dates";
const recipients = (rows: Ticket[]) =>
  new Set(rows.map((r) => r.studentId || r.profile?.studentId || r.id)).size;
export function Groups({ topic }: { topic?: string }) {
  const { t, rows, user, act } = useOffice(),
    map = groups(rows, user),
    removed = groups(
      rows
        .filter((r) => r.groupRemoved)
        .map((r) => ({ ...r, groupRemoved: false })),
      user,
    );
  const [selected, pick] = useState(
      () => new Set((map.get(topic || "") || []).map((r) => r.id)),
    ),
    [q, search] = useState(""),
    [page, move] = useState(0),
    [draft, set] = useState<string>(),
    [pending, confirm] = useState<{
      ids: string[];
      n: number;
      body: string;
      finish: boolean;
    }>();
  const [loading,wait]=useState(false),[message,show]=useState("");
  const modal = useRef<HTMLDialogElement>(null);
  if (!topic)
    return (
      <div className="two">
        {live&&<section className="box flow"><button disabled={loading} onClick={async()=>{
          wait(true);show("")
          try{const x=await requestAI("groups");show(t("aiMatched")+" · "+x.matched+" / "+x.checked)}
          catch(e){show(t(aiError(e)))}finally{wait(false)}
        }}>{t(loading?"aiWait":"aiGroup")}</button><span role="status">{message}</span></section>}
        {!map.size && !removed.size && <p>{t("noGroups")}</p>}
        {[...new Set([...map.keys(), ...removed.keys()])].map((k) => {
          const g = map.get(k) || [];
          return (
            <section key={k} className="box flow">
              <h2>{t(topicLabel(k))}</h2>
              <div className="tools">
                <span className="tag">
                  {g.length} · {t("requests")}
                </span>
                <span className="tag">
                  {recipients(g)} · {t("uniqueStudents")}
                </span>
              </div>
              <small>
                {t(destLabel(user.department))}{" "}
                {g.length > 0 && (
                  <>
                    {" "}
                    · {t("updated")}{" "}
                    {date(
                      Math.max(...g.map((r) => r.updatedAt || submitted(r))),
                    )}
                  </>
                )}
              </small>
              {[...new Set(g.map((r) => r.text))].slice(0, 3).map((x) => (
                <div key={x}>{x}</div>
              ))}
              <div className="callout">
                <small>{live?(g.some(x=>x.semanticTopic===k)?"OpenAI":t("aiRules")):"DEMO"} · {t("faqHeading")}</small><p>{t("rq_"+k)}</p>
                {writer.draft("suggest", "", t, k)}
              </div>
              <Link to={"/staff/groups/" + k}>{t("seeDetails")} →</Link>
            </section>
          );
        })}
      </div>
    );
  const g = map.get(topic) || [],
    matches = g.filter((r) =>
      (r.id + " " + r.text).toLowerCase().includes(q.trim().toLowerCase()),
    ),
    max = Math.max(0, Math.ceil(matches.length / 10) - 1),
    i = Math.min(page, max),
    visible = matches.slice(i * 10, i * 10 + 10);
  const chosen = g.filter((r) => selected.has(r.id)),
    answer = draft ?? writer.draft("suggest", "", t, topic);
  function select(items: Ticket[], on = true) {
    const next = new Set(selected);
    for (const r of items) on ? next.add(r.id) : next.delete(r.id);
    pick(next);
  }
  function open(finish: boolean) {
    confirm({
      ids: chosen.map((r) => r.id),
      n: recipients(chosen),
      body: answer.trim(),
      finish,
    });
    modal.current?.showModal();
  }
  return (
    <div className="two">
      <section className="box flow">
        <h2>
          {t(topicLabel(topic))} · {g.length}
        </h2>
        <label>
          {t("search")}
          <input
            type="search"
            value={q}
            onChange={(e) => {
              search(e.target.value);
              move(0);
            }}
          />
        </label>
        <small>{t("groupSelection")}</small>
        <div className="tools">
          <button onClick={() => select(visible)}>{t("selectPage")}</button>
          <button onClick={() => select(matches)}>
            {t("selectMatches")} ({matches.length})
          </button>
          <button onClick={() => pick(new Set())}>{t("selectNone")}</button>
        </div>
        {!visible.length && <p>{t("noRows")}</p>}
        {visible.map((r) => (
          <div className="item" key={r.id}>
            <label>
              <input
                type="checkbox"
                checked={selected.has(r.id)}
                onChange={(e) => select([r], e.target.checked)}
              />{" "}
              {r.text}
            </label>
            <div className="line">
              <Link to={url(r.id)} target="_blank" rel="opener">
                {r.id} ↗
              </Link>
              <button
                onClick={() =>
                  act(
                    { kind: "exclude", topic, ids: [r.id], id: "" },
                    t("exclude") + "?",
                  )
                }
              >
                {t("exclude")}
              </button>
            </div>
          </div>
        ))}
        <div className="line">
          <button disabled={!i} onClick={() => move(i - 1)}>
            {t("back")}
          </button>
          {i + 1} / {max + 1}
          <button disabled={i === max} onClick={() => move(i + 1)}>
            {t("nextPage")}
          </button>
        </div>
        {removed.get(topic)?.map((r) => (
          <button
            key={r.id}
            onClick={() =>
              act({ kind: "restoreMatch", topic, id: "", ids: [r.id] })
            }
          >
            {t("restoreMatch")} · {r.id}
          </button>
        ))}
      </section>
      <section className="box flow">
        <strong>
          {chosen.length} / {g.length} · {recipients(chosen)}{" "}
          {t("uniqueStudents")}
        </strong>
        <label>
          {t("sharedReply")}
          <textarea
            rows={7}
            maxLength={3000}
            value={answer}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        {[false, true].map((f) => (
          <button
            key={String(f)}
            className={f ? "" : "primary"}
            disabled={!chosen.length || !answer.trim()}
            onClick={() => open(f)}
          >
            {t(f ? "bulkFinish" : "bulkSend")}
          </button>
        ))}
      </section>
      <dialog ref={modal} aria-labelledby="bulkTitle" className="bulkModal">
        <h2 id="bulkTitle">{t(pending?.finish ? "bulkFinish" : "bulkSend")}</h2>
        <strong>
          {pending?.ids.length} {t("requests")} · {pending?.n}{" "}
          {t("uniqueStudents")}
        </strong>
        <p style={{ whiteSpace: "pre-wrap" }}>{pending?.body}</p>
        <div className="tools">
          <button autoFocus onClick={() => modal.current?.close()}>
            {t("cancel")}
          </button>
          <button
            className="primary"
            onClick={async () => {
              if (
                pending &&
                (await act({
                  kind: "bulk",
                  topic,
                  id: "",
                  ids: pending.ids,
                  body: pending.body,
                  finish: pending.finish,
                }))
              ) {
                modal.current?.close();
                pick(new Set());
              }
            }}
          >
            {t("confirmSend")}
          </button>
        </div>
      </dialog>
    </div>
  );
}
