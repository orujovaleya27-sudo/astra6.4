import {live} from "../shared/remote";import {LiveLogin} from "../components/LiveLogin";
import { policy } from "../shared/policy";
import { ProfileEditor } from "../components/Profile";
import { profileOf } from "../services/model";
import { fullName } from "../services/university";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { usePortal } from "../state";
import { useText } from "../locales";
export function Account() {
  const { user, sign } = usePortal(),
    t = useText(),
    go = useNavigate(),
    loc = useLocation();
  const [register, set] = useState(false),
    [error, fail] = useState(false);
  if(live&&!user)return <LiveLogin/>;
  function enter(name = "", email = "") {
    const profile = profileOf(name || email ? { name, email } : null);
    if (policy().students[profile.studentId] === "no") return fail(true);
    sign({ name: fullName(profile), email: profile.email, profile });
    go(
      loc.state?.from ||
        (loc.pathname.startsWith("/requests") ? loc.pathname : "/profile"),
      { replace: true, state: { resume: true } },
    );
  }
  return (
    <section className={user ? "wrap panel stack" : "wrap narrow panel stack"}>
      {user ? (
        <>
          <h1>{t("profile")}</h1>
          <ProfileEditor />

          <Link className="outlineBtn" to="/requests">
            {t("mine")}
          </Link>
          <button
            onClick={() => {
              sign(null);
              go("/");
            }}
          >
            {t("logout")}
          </button>
        </>
      ) : (
        <>
          <h1>{t(register ? "register" : "login")}</h1>
          <p>{t("auth")}</p>
          <form
            className="stack"
            noValidate
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                name = String(f.get("name") || "").trim(),
                email = String(f.get("email")).trim();
              if (
                (register && !name) ||
                !/^\S+@\S+\.\S+$/.test(email) ||
                String(f.get("pass")).length < 6
              )
                return fail(true);
              enter(name, email);
            }}
          >
            {register && (
              <label>
                {t("name")}
                <input name="name" maxLength={60} />
              </label>
            )}
            <label>
              {t("email")}
              <input name="email" type="email" />
            </label>
            <label>
              {t("pass")}
              <input name="pass" type="password" autoComplete="new-password" />
            </label>
            {error && <p role="alert">{t("invalid")}</p>}
            <button className="btn">
              {t(register ? "register" : "login")}
            </button>
          </form>
          <button className="outlineBtn" onClick={() => enter()}>
            {t("demo")}
          </button>
          <button
            onClick={() => {
              set(!register);
              fail(false);
            }}
          >
            {t(register ? "login" : "register")}
          </button>
        </>
      )}
    </section>
  );
}
export function Help() {
  const t = useText();
  return (
    <section className="wrap">
      <h1>{t("help")}</h1>
      {[0, 1, 2, 3, 4].map((i) => (
        <details key={i} className="panel">
          <summary>
            {t("f" + i)}
            <ChevronDown />
          </summary>
          <p>{t("a" + i)}</p>
        </details>
      ))}
    </section>
  );
}
