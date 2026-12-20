import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "react-router-dom";
import { usePortal } from "../state";
import { useText } from "../locales";
import {
  residence,
  yearOptions,
  sessionEnd,
  socialOf,
  validOther,
} from "../services/workflows";
import type { Ticket } from "../services/model";
export function SocialOptions({ error }: { error: boolean }) {
  const { draft, update } = usePortal(),
    t = useText(),
    selected = socialOf(draft),
    value = draft.fields.socialOther || "";
  function toggle(id: string, on: boolean) {
    const socialSelections = on
      ? id === "private"
        ? ["private"]
        : [...selected.filter((x) => x !== "private"), id]
      : selected.filter((x) => x !== id);
    const fields = { ...draft.fields };
    delete fields.social;
    if (!socialSelections.includes("other")) delete fields.socialOther;
    update({ ...draft, fields, socialSelections, editedBody: undefined });
  }
  return (
    <details className="hint socialOptions">
      <summary>
        {t("social")}
        {!!selected.length && (
          <span>
            {selected.length} {t("selections")}
          </span>
        )}
        <ChevronDown />
      </summary>
      <p>
        {t("socialPrompt")} {t("socialPrint")}
      </p>
      {residence.social.map((id) => (
        <div key={id}>
          <label className="option">
            <input
              type="checkbox"
              name="social"
              value={id}
              checked={selected.includes(id)}
              onChange={(e) => toggle(id, e.target.checked)}
            />
            {t("pick_" + id)}
          </label>
          {id === "other" && selected.includes(id) && (
            <div className="customSocial">
              <label>
                {t("otherSocial")}
                <textarea
                  name="socialOther"
                  maxLength={500}
                  rows={3}
                  aria-invalid={error && !validOther(value)}
                  aria-describedby="customCount"
                  placeholder={t("otherHint")}
                  value={value}
                  onChange={(e) =>
                    update({
                      ...draft,
                      editedBody: undefined,
                      fields: { ...draft.fields, socialOther: e.target.value },
                    })
                  }
                />
              </label>
              <small id="customCount">{value.length} / 500</small>
              {error && !validOther(value) && (
                <p className="fieldError" role="alert">
                  {t("otherError")}
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </details>
  );
}
export function HistoryYears({
  year,
  field,
  error,
}: {
  year: string;
  field: (key: string, value: string) => void;
  error: boolean;
}) {
  const { draft } = usePortal(),
    t = useText(),
    choices = yearOptions(year);
  const selected = draft.fields.years?.split(",").filter(Boolean) || [];
  const extras = selected.filter((y) => !choices.includes(y));
  const [expanded, set] = useState(extras.length > 0);
  const toggle = (y: string, on: boolean) =>
    field(
      "years",
      (on ? [...selected, y] : selected.filter((x) => x !== y))
        .sort()
        .join(","),
    );
  const option = (y: string) => (
    <label key={y} className="option">
      <input
        type="checkbox"
        name="years"
        value={y}
        checked={selected.includes(y)}
        onChange={(e) => toggle(y, e.target.checked)}
      />
      {y}
    </label>
  );
  return (
    <fieldset>
      <legend>{t("years")}</legend>
      <div className="yearGrid">{choices.map(option)}</div>
      <details
        open={expanded}
        onToggle={(e) => set(e.currentTarget.open)}
        className="older"
      >
        <summary>
          {t("otherYear")}
          <ChevronDown />
        </summary>
        <select
          aria-label={t("otherYear")}
          value=""
          onChange={(e) => {
            if (e.target.value) toggle(e.target.value, true);
          }}
        >
          <option value="">{t("choose")}</option>
          {Array.from(
            { length: sessionEnd() - 1919 - choices.length },
            (_, i) => sessionEnd() - choices.length - i,
          )
            .map((end) => end - 1 + "–" + end)
            .filter((y) => !selected.includes(y))
            .map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
        </select>
      </details>
      <div className="yearGrid">{extras.map(option)}</div>
      {error && !selected.length && (
        <small className="fieldError">{t("requiredField")}</small>
      )}
    </fieldset>
  );
}
export function DuplicateWarning({
  rows,
  next,
}: {
  rows: Ticket[];
  next: () => void;
}) {
  const t = useText();
  function links(r: Ticket) {
    return (
      <div key={r.id} className="duplicateRow">
        <strong>{r.id}</strong>
        <Link to={"/requests/" + r.id} state={{ returnDraft: true }}>
          {t("track")}
        </Link>
        <Link
          to={"/requests/" + r.id}
          state={{ returnDraft: true, supplement: true }}
        >
          {t("sendMore")}
        </Link>
      </div>
    );
  }
  return (
    <section className="warning">
      <h3>{t("existingTitle")}</h3>
      <p>{t("existingNote")}</p>
      {links(rows[0])}
      {rows.length > 1 && (
        <details>
          <summary>
            {t("showOthers")}
            <ChevronDown />
          </summary>
          {rows.slice(1).map(links)}
        </details>
      )}
      <button type="button" className="outlineBtn" onClick={next}>
        {t("createAgain")}
      </button>
    </section>
  );
}
