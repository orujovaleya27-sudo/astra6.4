import { Link } from "react-router-dom";
import {
  CalendarDays,
  ClipboardList,
  Clock3,
  Building2,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { date } from "../services/dates";
import { useText } from "../locales";
import { last, type Ticket } from "../services/model";
import { residence, type Appointment } from "../services/workflows";
export function AppointmentCard({
  data,
  interview,
}: {
  data: Appointment;
  interview: boolean;
}) {
  const t = useText();
  return (
    <section className="hint stack">
      <h3>
        <CalendarDays />
        {t(interview ? "interview" : "appointment")}
      </h3>
      <dl className="profileSummary">
        {[
          ["when", date(data.at)],
          ["where", data.custom ? data.location : t(data.location)],
          [
            "documents",
            data.custom
              ? data.documents || t("unspecified")
              : t(data.documents),
          ],
          [
            "instructions",
            data.custom
              ? data.instructions || t("unspecified")
              : t(data.instructions),
          ],
          ["status", t(data.state)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt>{t(k)}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {interview && (
        <>
          <strong>{t("participants")}</strong>
          {["psychology", "head", "youth"].map((k) => (
            <p key={k}>{t(k)}</p>
          ))}
        </>
      )}
    </section>
  );
}
export function ResidenceStatus({
  r,
  commit,
}: {
  r: Ticket;
  commit: (value: Ticket) => void;
}) {
  const t = useText(),
    s = last(r).status,
    checks = r.checklist || [];
  if (s === 12)
    return (
      <section className="warning stack">
        <h2>
          <Clock3 />
          {t("waitingTitle")}
        </h2>
        <p>{t("waitText")}</p>
        <strong>
          {r.id} · {t("s12")}
        </strong>
        <p>
          {t("waitDate")} · {date(last(r).time)}
        </p>
        <details>
          <summary>{t("contactReview")}</summary>
          <p>
            {r.fields.phone} · {r.profile?.email}
          </p>
          <Link to="/profile">{t("profile")}</Link>
        </details>
      </section>
    );
  if (
    (s === 13 || s === 15) &&
    r.appointment &&
    !r.scheduled?.some((m) => m.at === r.appointment?.at)
  )
    return (
      <>
        {r.notice === "vacancy" && <div className="saved">{t("vacancy")}</div>}
        <AppointmentCard data={r.appointment} interview={s === 15} />
      </>
    );
  if (s === 14)
    return (
      <section className="hint">
        <h2>
          <ClipboardList />
          {t("health")}
        </h2>
        <p>{t("healthInfo")}</p>
        {residence.checks.map((k) => (
          <label className="option" key={k}>
            <input
              type="checkbox"
              checked={checks.includes(k)}
              onChange={(e) =>
                commit({
                  ...r,
                  checklist: e.target.checked
                    ? [...checks, k]
                    : checks.filter((c) => c !== k),
                })
              }
            />
            {t(k)}
          </label>
        ))}
        <label className="option">
          <input
            type="checkbox"
            checked={!!r.mockCertificate}
            onChange={(e) =>
              commit({ ...r, mockCertificate: e.target.checked })
            }
          />
          <FileText />
          {t("placeholderDoc")}
        </label>
      </section>
    );
  return (
    <section className="hint">
      <h3>
        {s === 19 ? <CheckCircle2 /> : <Building2 />}
        {t("s" + s)}
      </h3>
      {![20, 21, 22].includes(s) && (
        <p>
          {t(
            s === 16
              ? "positive"
              : [17, 23].includes(s)
                ? "accountNext"
                : [18, 24].includes(s)
                  ? "contractNext"
                  : s === 19
                    ? "placedNext"
                    : "reviewNext",
          )}
        </p>
      )}
    </section>
  );
}
