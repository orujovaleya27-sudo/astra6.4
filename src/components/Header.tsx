import { date } from "../services/dates";
import {
  Bell,
  ChevronDown,
  Globe2,
  Menu,
  X,
  UserRound,
  LogOut,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import i18n, { languages, useText } from "../locales";
import { usePortal } from "../state";
import { last } from "../services/model";
const nav = [
  ["/", "home"],
  ["/new", "new"],
  ["/requests", "mine"],
  ["/services", "services"],
  ["/help", "help"],
];
export default function Header() {
  const { user, sign, rows, save } = usePortal(),
    t = useText(),
    [open, set] = useState(""),
    loc = useLocation(),
    go = useNavigate(),
    box = useRef<HTMLElement>(null);
  useEffect(() => {
    set("");
  }, [loc]);
  useEffect(() => {
    document.documentElement.lang = i18n.language;
    function close(e: Event) {
      if (!box.current?.contains(e.target as Node)) set("");
    }
    document.addEventListener("pointerdown", close);
    document.addEventListener("focusin", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("focusin", close);
    };
  }, [i18n.language]);
  const toggle = (k: string) => ({
    "aria-expanded": open === k,
    "aria-label": t(k),
    onClick: () => {
      set(open === k ? "" : k);
      if (k === "menu" && open !== k)
        requestAnimationFrame(() =>
          box.current?.querySelector<HTMLAnchorElement>("nav a")?.focus(),
        );
    },
  });
  return (
    <header
      ref={box}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          box.current
            ?.querySelector<HTMLButtonElement>("[aria-expanded=true]")
            ?.focus();
          set("");
        }
      }}
    >
      <div className="bar">
        <Link to="/" className="brand">
          <img src="/mark.svg" alt="" />
          <div>
            UniFlow<small>{t("uni")}</small>
          </div>
        </Link>
        <nav className={open === "menu" ? "show" : ""}>
          {nav.map(([p, k]) => (
            <NavLink key={p} to={p}>
              {t(k)}
            </NavLink>
          ))}
        </nav>
        <div className="tools">
          <label className="language">
            <Globe2 />
            <select
              aria-label={t("lang")}
              value={i18n.language}
              onChange={(e) => {
                localStorage.language = e.target.value;
                i18n.changeLanguage(e.target.value);
              }}
            >
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l.toUpperCase()}
                </option>
              ))}
            </select>
            <ChevronDown />
          </label>
          {user ? (
            <>
              <button className="relative" {...toggle("notifications")}>
                <Bell />
                {rows.some((r) => !r.read) && <i />}
              </button>
              <button className="avatar" {...toggle("profile")}>
                {(user.name || t("student")).charAt(0).toUpperCase()}
                <ChevronDown />
              </button>
            </>
          ) : (
            <Link className="btn login" to="/login">
              <UserRound />
              {t("login")}
            </Link>
          )}
          <button className="burger" {...toggle("menu")}>
            {open === "menu" ? <X /> : <Menu />}
          </button>
        </div>
        {open === "profile" && (
          <aside>
            <Link to="/profile">
              <UserRound />
              {t("profile")}
            </Link>
            <button
              onClick={() => {
                sign(null);
                go("/");
              }}
            >
              <LogOut />
              {t("logout")}
            </button>
          </aside>
        )}
        {open === "notifications" && (
          <aside>
            <strong>{t("notifications")}</strong>
            <button
              onClick={() => save(rows.map((r) => ({ ...r, read: true })))}
            >
              {t("read")}
            </button>
            {rows.map((r) => (
              <Link
                className={r.read ? "" : "unread"}
                key={r.id}
                to={"/requests/" + r.id}
                onClick={() =>
                  save(rows.map((x) => (x === r ? { ...r, read: true } : x)))
                }
              >
                {r.id} ·{" "}
                <span>
                  {r.scenario && (
                    <small className="block">{t("fiction")}</small>
                  )}
                  {t(
                    r.notice ||
                      (last(r).status >= 10 ? "s" : "n") + last(r).status,
                  )}
                  {r.notice === "vacancy" && (
                    <small className="block">{t("vacancyText")}</small>
                  )}
                  {r.cat === 2 && (
                    <small className="block">{t("seeDetails")}</small>
                  )}
                  <small className="block">{date(r.events?.filter(e=>e.visible).at(-1)?.time??r.updatedAt??last(r).time)}</small>
                </span>
              </Link>
            ))}
          </aside>
        )}
      </div>
    </header>
  );
}
