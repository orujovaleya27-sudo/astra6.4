import {live,invoke,remote} from "../shared/remote";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import { usePortal } from "../state";
import { useText } from "../locales";
import { profileOf } from "../services/model";
import { fullName, type Profile } from "../services/university";
import {
  choices,
  fieldError,
  profileKeys,
  profileComplete,
} from "../services/academics";
export function ProfileEditor() {
  const { user, sign, draft } = usePortal(),
    [p, set] = useState(() => profileOf(user)),
    [message, show] = useState(""),
    t = useText();
  const [custom, other] = useState<Partial<Record<keyof Profile, boolean>>>({});
  const [submitted, validate] = useState(false),
    go = useNavigate(),
    loc = useLocation();
  const back =
    draft.text &&
    (loc.state?.returnTo || (draft.cat === undefined ? "/new" : "/review"));
  function change(k: keyof Profile, v: string, isOther = false) {
    show("");
    set({ ...p, [k]: v, ...(k === "faculty" ? { specialization: "" } : {}) });
    other({
      ...custom,
      [k]: isOther,
      ...(k === "faculty" ? { specialization: false } : {}),
    });
  }
  return (
    <form
      noValidate
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        validate(true);
        const clean = Object.fromEntries(
          profileKeys.map((k) => [k, (p[k] || "").trim()]),
        ) as Profile;
        if (!profileComplete(clean)) {
          e.currentTarget.querySelector<HTMLElement>(":invalid")?.focus();
          return show("profileError");
        }
        try {
          if (live) {
            await invoke("profile", clean);
            const savedUser = remote.user;
            if (!savedUser?.profile || profileKeys.some(k => savedUser.profile?.[k] !== clean[k]))
              return show("profileSaveFailed");
            sign(savedUser);
          } else {
            localStorage.demoProfile = JSON.stringify(clean);
            sign({ profile: clean, name: fullName(clean), email: clean.email });
          }
          show("saved");
          if (loc.state?.returnTo && back)
            go(back, { replace: true, state: { saved: true } });
        } catch (error) {
          if (!live) return show("storage");
          const code = error instanceof Error ? error.message : "";
          show(code === "denied" ? "profileError" : code === "inactive" ? "denied" : "profileSaveFailed");
        }
      }}
    >
      <p>
        {t("profileHint")} {t("catalog")}
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        {profileKeys.map((k) => {
          const options = choices(p)[k],
            v = p[k] || "",
            customField =
              options && (custom[k] || (!!v && !options.includes(v))),
            label = t(k === "email" ? "universityEmail" : k),
            error = submitted && fieldError(k, v);
          const attrs = {
            required: k !== "patronymic",
            "aria-invalid": !!error,
            "aria-describedby": error ? k + "-error" : undefined,
          };
          return (
            <div key={k} className="min-w-0">
              <label htmlFor={k}>{label}</label>
              {options && (
                <select
                  {...attrs}
                  name={k}
                  id={k}
                  value={customField ? "other" : v}
                  onChange={(e) => {
                    const value = e.target.value;
                    change(
                      k,
                      value === "other" ? "" : value,
                      value === "other",
                    );
                  }}
                >
                  <option value="">{t("choose")}</option>
                  {options.map((o) => (
                    <option key={o} value={o}>
                      {k === "academicYear" ? o : t(o)}
                    </option>
                  ))}
                  <option value="other">{t("other")}</option>
                </select>
              )}
              {(!options || customField) && (
                <input
                  {...attrs}
                  aria-label={options ? label + " · " + t("other") : label}
                  id={options ? k + "Other" : k}
                  name={options ? k + "Other" : k}
                  maxLength={
                    k === "faculty" || k === "specialization" ? 160 : 70
                  }
                  readOnly={live&&(k==="email"||k==="studentId"&&!!user?.profile)} type={k === "email" ? "email" : "text"}
                  value={v}
                  onChange={(e) => change(k, e.target.value, !!options)}
                />
              )}
              {error && (
                <small className="fieldError" id={k + "-error"}>
                  {t(error)}
                </small>
              )}
            </div>
          );
        })}
      </div>
      {message && (
        <div
          role="status"
          className={message === "saved" ? "saved" : "fieldError"}
        >
          {message === "saved" && <CheckCircle2 />}
          {t(message)}
        </div>
      )}
      <button className="btn">{t("save")}</button>
      {back && (
        <button type="button" onClick={() => go(back)}>
          {t("resumeDraft")}
        </button>
      )}
    </form>
  );
}
