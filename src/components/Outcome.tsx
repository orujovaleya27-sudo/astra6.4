import { useState } from "react";
import { last, type Ticket } from "../services/model";
import { date } from "../services/dates";
import type { Message } from "../shared/types";
import { useText } from "../locales";
export const deptName = (id: string) =>
  id === "dean:applied-math" ? "mathOffice" : id;
export function Result({ r }: { r: Ticket }) {
  const t = useText(),
    end = last(r).time;
  if (![5, 19, 22].includes(last(r).status)) return null;
  return (
    <section className="decision">
      <h3>✓ {t("resolvedAt")}</h3>
      {date(end)}
      <p>
        {t("duration")} ·{" "}
        {Math.ceil((end - (r.submittedAt ?? r.history[0].time)) / 60000)}{" "}
        {t("minutes")}
      </p>
      {r.deadline && (
        <>
          <strong>{t(end <= r.deadline ? "inTime" : "afterTime")}</strong>
          <details className="completionDeadline">
            <summary>{t("deadline")}</summary>
            <time dateTime={new Date(r.deadline).toISOString()}>
              {date(r.deadline)}
            </time>
          </details>
        </>
      )}
    </section>
  );
}
export function Decision({ m, id }: { m: Message; id: string }) {
  const t = useText(),
    [busy, set] = useState(false),
    [error, fail] = useState(false);
  const dept = m.department ? t(deptName(m.department)) : t("missingData");
  async function exportResponse(print: boolean) {
    set(true);
    fail(false);
    try {
      const { renderDocument } = await import("../services/pdf");
      const { bytes } = await renderDocument({
        recipient: [id, dept],
        title: t("official") + " · DEMO",
        salutation: "",
        body: m.text,
        signature: m.sender || "—",
        issued: date(m.time),
      });
      const url = URL.createObjectURL(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      );
      if (print) {
        const frame = document.createElement("iframe");
        frame.style.cssText =
          "position:fixed;width:1px;height:1px;bottom:0;left:0";
        frame.title = t("official");
        frame.onload = () => frame.contentWindow?.print();
        frame.src = url;
        document.body.append(frame);
        setTimeout(() => frame.remove(), 120000);
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = "UniFlow_Response_" + id + ".pdf";
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch {
      fail(true);
    } finally {
      set(false);
    }
  }
  return (
    <article className="decision">
      <h3>{t("official")} · DEMO</h3>
      <small>
        {id} · {dept} · {m.sender} · {date(m.time)}
      </small>
      <p style={{ whiteSpace: "pre-wrap" }}>{m.text}</p>
      <button disabled={busy} onClick={() => exportResponse(false)}>
        {t("pdf")}
      </button>{" "}
      <button disabled={busy} onClick={() => exportResponse(true)}>
        {t("print")}
      </button>
      {error && <p role="alert">{t("storage")}</p>}
    </article>
  );
}
export function FollowUp({
  r,
  commit,
}: {
  r: Ticket;
  commit: (r: Ticket) => Promise<boolean>;
}) {
  const t = useText(),
    inv = r.invitations?.at(-1),
    [pending, set] = useState(false);
  async function save(next: Ticket) {
    if (pending) return;
    set(true);
    try {
      await commit(next);
    } finally {
      set(false);
    }
  }
  return (
    <>
      {inv && last(r).status === 13 && (
        <section className="decision">
          <h3>{t(inv.state)}</h3>
          {inv.state === "pendingInvite" && (
            <>
              <p>
                {t("validUntil")} · {date(inv.until)}
              </p>
              {(["acceptedInvite", "declinedInvite"] as const).map((state) => (
                <button
                  disabled={pending || Date.now() >= inv.until}
                  key={state}
                  onClick={() => {
                    if (
                      window.confirm(
                        t(
                          state === "acceptedInvite"
                            ? "acceptPlace"
                            : "declinePlace",
                        ) + "?",
                      )
                    )
                      void save({
                        ...r,
                        invitations: [
                          ...r.invitations!.slice(0, -1),
                          { ...inv, state },
                        ],
                      });
                  }}
                >
                  {t(
                    state === "acceptedInvite" ? "acceptPlace" : "declinePlace",
                  )}
                </button>
              ))}
            </>
          )}
        </section>
      )}
      {r.invitations?.length && last(r).status !== 13 ? (
        <details>
          <summary>{t("inviteLog")}</summary>
          {r.invitations.map((i) => (
            <p key={i.sent}>
              {date(i.sent)} · {t(i.state)} · {date(i.changed || i.sent)}
            </p>
          ))}
        </details>
      ) : null}
      {r.scheduled
        ?.slice()
        .sort(
          (a, b) =>
            Number(!!a.cancelled) - Number(!!b.cancelled) || a.at - b.at,
        )
        .map((m, i) => (
          <div className="hint" key={i}>
            <strong>
              {t(m.kind)} ·{" "}
              {t(m.phase || (m.cancelled ? "cancelled" : "planned"))}
            </strong>
            <p>
              {date(m.at)} ·{" "}
              {m.location === "demoVenue" ? t(m.location) : m.location}
            </p>
            <p>{m.instructions}</p>
            <p>{m.documents}</p>
          </div>
        ))}
      {[5, 19].includes(last(r).status) &&
        (r.feedback ? (
          <p className="saved">{t("thanksRating")}</p>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              void save({
                ...r,
                feedback: {
                  rating: Number(d.get("stars")),
                  text: String(d.get("comment")),
                },
              });
            }}
          >
            <label>
              {t("satisfaction")}
              <select name="stars" required defaultValue="">
                <option value="">—</option>
                {[1, 2, 3, 4, 5].map((i) => (
                  <option key={i} value={i}>
                    {i} ★
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("optionalComment")}
              <textarea name="comment" maxLength={500} />
            </label>
            <button disabled={pending} className="outlineBtn">
              {t("send")}
            </button>
          </form>
        ))}
    </>
  );
}
