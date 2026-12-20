import {live,logout as liveLogout} from "../shared/remote";import {LiveLogin} from "../components/LiveLogin";
import { Notifications } from "./Notifications";
import { overdue } from "../shared/repository";
import { useState, useEffect, useRef } from "react";
import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  Inbox,
  FolderCheck,
  Layers,
  Clock,
  CalendarDays,
  AlarmClock,
  Archive,
  Bell,
  UserRound,
  Users,
  ChartColumn,
  LogOut,
  Menu,
  PanelLeft,
  Search,
  Eye,
  EyeOff,
  Landmark,
  X,
} from "lucide-react";
import i18n, { languages, useText } from "../locales";
import { requests } from "../services/model";
import { watch, exclusive, persist, evaluate } from "../shared/repository";
import { closed } from "../services/workflows";
import { date } from "../services/dates";
import {
  current,
  people,
  manager,
  housing,
  destLabel,
  waiting,
  initial,
} from "./people";
import { office, type Command } from "./actions";
import { Office, notices, byTime } from "./context";
import { Dashboard, Team, Analytics, Requests } from "./Overview";
import { Workspace, Meetings, Groups } from "./Work";
import "./office.css";
const links = [
  ["dashboard", LayoutDashboard],
  ["requests", Inbox],
  ["my-requests", FolderCheck],
  ["groups", Layers],
  ["waiting-list", Clock],
  ["meetings", CalendarDays],
  ["lateList", AlarmClock],
  ["archive", Archive],
  ["notifications", Bell],
  ["profile", UserRound],
  ["staffTeam", Users],
  ["analytics", ChartColumn],
] as const;
const path = (key: string) =>
  "/staff/" +
  (key === "lateList" ? "overdue" : key === "staffTeam" ? "team" : key);
function Language() {
  const t = useText();
  return (
    <select
      className="langPick"
      aria-label={t("lang")}
      value={i18n.language}
      onChange={(e) => {
        localStorage.language = e.target.value;
        void i18n.changeLanguage(e.target.value);
      }}
    >
      {languages.map((l) => (
        <option key={l} value={l}>
          {l.toUpperCase()}
        </option>
      ))}
    </select>
  );
}
function Login() {
  const [, refreshDirectory] = useState(0);
  useEffect(() => {
    const update = () => refreshDirectory((v) => v + 1);
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  const t = useText(),
    nav = useNavigate(),
    [show, toggle] = useState(false),
    [msg, set] = useState("");
  function login(email: string, remember = false) {
    const u = people.find(
      (p) => p.email === email.trim().toLowerCase() && p.available,
    );
    if (!u) return set("denied");
    if (remember) localStorage.officeEmail = u.email;
    else localStorage.removeItem("officeEmail");
    sessionStorage.staffUser = u.id;
    nav("/staff/dashboard", { replace: true });
  }
  return (
    <div className="office entrance">
      <div className="box">
        <div className="line">
          <strong className="brand">
            <img src="/mark.svg" alt="" /> UniFlow
          </strong>
          <Language />
        </div>
        <h1>{t("officeLogin")}</h1>
        <p>{t("officeSubtitle")}</p>
        <p className="callout">{t("demoStaff")}</p>
        <form
          className="flow"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            login(String(data.get("email")), data.has("remember"));
          }}
        >
          <label>
            {t("workEmail")}
            <input
              name="email"
              type="email"
              autoComplete="off"
              required
              defaultValue={localStorage.officeEmail}
            />
          </label>
          <label>
            {t("passwordLabel")}
            <span className="password">
              <input
                type={show ? "text" : "password"}
                required
                autoComplete="new-password"
              />
              <button
                type="button"
                aria-label={t("showPass")}
                aria-pressed={show}
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
          <label>
            <input
              type="checkbox"
              name="remember"
              defaultChecked={!!localStorage.officeEmail}
            />{" "}
            {t("remember")}
          </label>
          <button className="primary">{t("enterOffice")}</button>
        </form>
        {msg && <p role="status">{t(msg)}</p>}
        {import.meta.env.DEV && (
          <details className="demoAccounts">
            <summary>DEMO · {t("accounts")}</summary>
            <div className="lab">
              {[...new Set(people.map((p) => p.department))].map((dept) => (
                <fieldset key={dept}>
                  <legend>{t(destLabel(dept))}</legend>
                  {people
                    .filter((p) => p.department === dept && p.available)
                    .sort((a, b) => Number(manager(b)) - Number(manager(a)))
                    .map((p) => (
                      <button key={p.id} onClick={() => login(p.email)}>
                        <b>{p.name}</b>
                        <small>{t(p.role)}</small>
                      </button>
                    ))}
                </fieldset>
              ))}
              <div className="tools">
                {["seedLoad", "seedReset", "seedRemove"].map((a) => (
                  <button
                    key={a}
                    onClick={async () => {
                      try {
                        if (a !== "seedLoad" && !confirm(t(a) + "?")) return;
                        await (await import("./seed")).seed(a);
                        set("officeSaved");
                      } catch {
                        set("storage");
                      }
                    }}
                  >
                    {t(a)}
                  </button>
                ))}
              </div>
            </div>
          </details>
        )}{" "}
      </div>
    </div>
  );
}
export default function Staff() {
  const loc = useLocation();
  if (!current())
    return loc.pathname === "/staff/login" ? (
      live?<LiveLogin/>:<Login />
    ) : (
      <Navigate replace to="/staff/login" />
    );
  if (["/staff", "/staff/", "/staff/login"].includes(loc.pathname))
    return <Navigate replace to="/staff/dashboard" />;
  return <Layout />;
}
function Layout() {
  const [state, set] = useState(() => office.snapshot()),
    [fold, collapse] = useState(false),
    [open, drawer] = useState(false),
    [msg, toast] = useState(""),
    nav = useNavigate(),
    t = useText(),
    loc = useLocation(),
    busy = useRef(false);
  useEffect(() => {
    if(!live)void exclusive(() => {
      if (!localStorage.tickets) persist(requests.list());
    })
      .then(evaluate)
      .catch(() => toast("storage"));
    return watch(() => {
      if (current()) set(office.snapshot());
      else nav("/staff/login");
    });
  }, []);
  useEffect(() => {
    drawer(false);
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  useEffect(() => {
    if (msg) {
      const timer = setTimeout(() => toast(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [msg]);
  async function act(c: Command, question?: string) {
    if (busy.current || (question && !window.confirm(question))) return false;
    busy.current = true;
    try {
      await office.execute(c);
      set(office.snapshot());
      toast("officeSaved");
      return true;
    } catch (e) {
      toast(
        e instanceof Error && i18n.exists(e.message) ? e.message : "storage",
      );
      return false;
    } finally {
      busy.current = false;
    }
  }
  const { user: u, rows, seen } = state,
    dept = t(destLabel(u.department)),
    list = notices(state),
    unread = list.filter((n) => !seen.includes(n.id)),
    mine = rows.filter((r) => r.assignedEmployeeId === u.id && !closed(r));
  rows.sort(byTime);
  const counts: Record<string, number> = {
    notifications: unread.length,
    requests: rows.filter(initial).length,
    "my-requests": mine.length,
    "waiting-list": rows.filter(waiting).length,
    lateList: rows.filter((r) => overdue(r)).length,
  };
  const allowed = links.filter(([k]) =>
    k === "waiting-list"
      ? u.department === housing
      : ["staffTeam", "analytics"].includes(k)
        ? manager(u)
        : true,
  );
  const [, , section, id, extra] = loc.pathname.split("/"),
    key = allowed.find(([k]) => path(k) === "/staff/" + section)?.[0],
    r = rows.find((x) => x.id === id);
  const logout = () => {
    if(live)return void liveLogout();
    sessionStorage.removeItem("staffUser");
    nav("/staff/login", { replace: true });
  };
  const denied = (
    <div role="alert" className="box">
      {t("denied")}
    </div>
  );
  return (
    <Office.Provider value={{ ...state, t, act }}>
      <div
        className={
          "office shell " + (fold ? "fold " : "") + (open ? "shown" : "")
        }
        onKeyDown={(e) => {
          if (e.key === "Escape") drawer(false);
        }}
      >
        {open && (
          <button
            className="veil"
            aria-label={t("cancel")}
            onClick={() => drawer(false)}
          />
        )}
        <div className="rail">
          <div className="brand">
            <img src="/mark.svg" alt="" />
            <span>
              UniFlow<small>{t("staffPortal")}</small>
            </span>
            <button
              className="mobile"
              onClick={() => drawer(false)}
              aria-label={t("cancel")}
            >
              <X />
            </button>
          </div>
          {allowed.map(([k, Icon]) => (
            <NavLink
              key={k}
              title={t(k === "profile" ? "officeProfile" : k)}
              to={path(k)}
              onClick={() => drawer(false)}
            >
              <Icon />
              <span>{t(k === "profile" ? "officeProfile" : k)}</span>
              {!!counts[k] && <b>{counts[k]}</b>}
            </NavLink>
          ))}
          <button onClick={logout} title={t("logout")}>
            <LogOut />
            <span>{t("logout")}</span>
          </button>
        </div>
        <div className="desk">
          <div className="bar">
            <button
              aria-label={t("menu")}
              onClick={() =>
                matchMedia("(max-width:950px)").matches
                  ? drawer(!open)
                  : collapse(!fold)
              }
            >
              {window.innerWidth <= 950 ? <Menu /> : <PanelLeft />}
            </button>
            <form
              className="quick"
              onSubmit={(e) => {
                e.preventDefault();
                nav(
                  "/staff/requests?q=" +
                    encodeURIComponent(
                      String(new FormData(e.currentTarget).get("q")),
                    ),
                );
              }}
            >
              <Search />
              <input
                name="q"
                placeholder={t("search")}
                aria-label={t("search")}
              />
            </form>
            <Language />
            <Link
              to="/staff/notifications"
              className="bell"
              aria-label={t("notifications")}
            >
              <Bell />
              {!!unread.length && <b>{unread.length}</b>}
            </Link>
            <details className="person">
              <summary>
                <strong>{u.name.split(" ").map((x) => x[0])}</strong>
                <span>
                  {u.name}
                  <small>{t(u.role)}</small>
                </span>
              </summary>
              <div className="box flow">
                <b>{dept}</b>
                <Link to="/staff/profile">{t("officeProfile")}</Link>
                <button onClick={logout}>{t("logout")}</button>
              </div>
            </details>
          </div>
          <div className="work" key={loc.pathname + loc.search}>
            <small>
              <Link to="/staff/dashboard">UniFlow</Link> / {dept}
            </small>
            <h1>{t(key === "profile" ? "officeProfile" : key || "denied")}</h1>
            {!key || extra || (id && key !== "requests" && key !== "groups") ? (
              denied
            ) : key === "dashboard" ? (
              <Dashboard />
            ) : key === "analytics" ? (
              <Analytics />
            ) : key === "staffTeam" ? (
              <Team />
            ) : key === "meetings" ? (
              <Meetings />
            ) : key === "groups" ? (
              <Groups topic={id} />
            ) : key === "profile" ? (
              <div className="box flow">
                <h2>{u.name}</h2>
                {u.email}
                <p>
                  {dept} · {t(u.role)}
                </p>
                <button onClick={logout}>{t("logout")}</button>
              </div>
            ) : key === "notifications" ? (
              <Notifications list={list} />
            ) : id ? (
              r ? (
                <Workspace r={r} />
              ) : (
                denied
              )
            ) : (
              <Requests page={key} />
            )}
          </div>
        </div>
        {msg && (
          <button role="status" className="flash" onClick={() => toast("")}>
            {t(msg)}
          </button>
        )}
      </div>
    </Office.Provider>
  );
}
