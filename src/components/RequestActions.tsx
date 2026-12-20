import { Decision } from "./Outcome";
import { useLocation } from "react-router-dom";
import { date } from "../services/dates";
import { useState, useEffect } from "react";
import { Copy, MessageSquarePlus, Check } from "lucide-react";
import { useText } from "../locales";
import { last, type Ticket, type FileData } from "../services/model";
import { canWithdraw, closed, placement } from "../services/workflows";
import { Attachment, Document } from "./Attachment";
export function Reference({ id }: { id: string }) {
  const t = useText(),
    [copied, set] = useState(false);
  return (
    <button
      className="refCopy"
      title={t("copyRef")}
      aria-label={t("copyRef")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(id);
          set(true);
          setTimeout(() => set(false), 2000);
        } catch {
          window.prompt(t("copyRef"), id);
        }
      }}
    >
      {copied ? (
        <>
          <Check />
          {t("copied")}
        </>
      ) : (
        <Copy />
      )}
    </button>
  );
}
export function RequestActions({
  r,
  commit,
}: {
  r: Ticket;
  commit: (v: Ticket) => Promise<boolean>;
}) {
  const t = useText(),
    [text, set] = useState(""),
    [file, attach] = useState<FileData>(),
    [withdraw, toggle] = useState(false);
  const supplement = useLocation().state?.supplement;
  useEffect(() => {
    if (supplement)
      document
        .querySelector(".messageBox")
        ?.scrollIntoView({ block: "center" });
  }, [supplement]);
  const status = last(r).status,
    requested = [3, 20].includes(status);
  async function submit() {
    const time = Date.now(),
      history = requested
        ? [...r.history, { status: placement(r) ? 11 : 2, time }]
        : r.history;
    if (
      await commit({
        ...r,
        messages: [...(r.messages || []), { text, file, time }],
        history,
        status: history.at(-1)!.status,
        updatedAt: time,
        ...(requested
          ? { notice: placement(r) ? "s11" : "n2", read: false }
          : {}),
      })
    ) {
      set("");
      attach(undefined);
    }
  }
  return (
    <>
      {r.messages?.map((m) =>
        m.kind === "official" ? (
          <div key={m.time}>
            <Decision id={r.id} m={m} />
            <Document file={m.file} />
          </div>
        ) : (
          <article
            key={m.time}
            className={m.sender ? "hint staffReply" : "hint"}
          >
            <small>
              {m.sender
                ? m.sender + " · " + t(m.kind || "message")
                : t("studentRole")}{" "}
              · {date(m.time)}
            </small>
            <p>{m.text}</p>
            <Document file={m.file} />
          </article>
        ),
      )}
      {!closed(r) && status !== 14 && (
        <details open={requested || supplement} className="messageBox">
          <summary>
            <MessageSquarePlus />
            {t("supplement")}
          </summary>
          <div className="stack">
            {requested && (
              <strong>{t(r.sample ? "extra" : "s" + status)}</strong>
            )}
            <p>{t("safeFiles")}</p>
            <textarea
              aria-label={t("added")}
              value={text}
              maxLength={2000}
              onChange={(e) => set(e.target.value)}
            />
            <Attachment file={file} change={attach} />
            <button
              className="btn"
              disabled={!file && !text.trim()}
              onClick={submit}
            >
              {t("send")}
            </button>
          </div>
        </details>
      )}
      {canWithdraw(r) &&
        (withdraw ? (
          <div className="warning">
            <p>{t("withdrawCheck")}</p>
            <div className="formNav">
              <button onClick={() => toggle(false)}>{t("cancel")}</button>
              <button
                className="withdraw"
                onClick={async () => {
                  const time = Date.now(),
                    history = [...r.history, { time, status: 21 }];
                  commit({
                    ...r,
                    history,
                    statusHistory: history,
                    status: 21,
                    updatedAt: time,
                    read: false,
                    notice: "s21",
                  });
                }}
              >
                {t("withdraw")}
              </button>
            </div>
          </div>
        ) : (
          <button className="withdraw" onClick={() => toggle(true)}>
            {t("withdraw")}
          </button>
        ))}
    </>
  );
}
