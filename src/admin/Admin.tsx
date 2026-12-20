import {live,remote,invoke,logout,refresh} from "../shared/remote";
import {LiveLogin} from "../components/LiveLogin";
import { LocalDate } from "../staff/LocalDate";
import { useState, useEffect, createContext, useContext } from "react";
import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  Menu,
  Bell,
  Eye,
  EyeOff,
  LogOut,
  LayoutDashboard,
  BrainCircuit,
  Files,
  Building2,
  Users,
  GraduationCap,
  Bed,
  Layers,
  Workflow,
  Clock,
  AlarmClock,
  ChartColumn,
  Star,
  FileDown,
  History,
  Settings,
  Search,
} from "lucide-react";
import { accounts, allowed, identity, login, sections } from "./access";
import { watch } from "../shared/repository";
import { useLabels } from "./text";
import i18n, { languages } from "../locales";
import { change, privateData } from "./store";
import { summary, day, period } from "./metrics";
import type { Fields } from "../shared/policy";
import { Overview } from "./Overview";
import { Manage } from "./Manage";
import "./style.css";
const icons = [
  LayoutDashboard,
  BrainCircuit,
  Files,
  Building2,
  Users,
  GraduationCap,
  Bed,
  Layers,
  Workflow,
  Clock,
  AlarmClock,
  ChartColumn,
  Star,
  FileDown,
  History,
  Settings,
];
export const Session = createContext<{
  privileged: boolean;
  save: (page: string, id: string, v: Fields, why?: string) => Promise<boolean>;
}>(null!);
const paths = sections.flat();
function Lang() {
  return (
    <select
      aria-label="AZ EN RU"
      value={i18n.language}
      onChange={(e) => {
        sessionStorage.adminLanguage = e.target.value;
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
  const nav = useNavigate(),
    t = useLabels(),
    [show, set] = useState(false),
    [err, error] = useState(false);
  return (
    <div className="executive entry">
      <form
        className="panelA"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          if (
            login(
              String(f.get("email")),
              String(f.get("password") ?? ""),
              f.has("remember"),
            )
          )
            nav("/admin/dashboard", { replace: true });
          else error(true);
        }}
      >
        <div className="flexA">
          <h2>UniFlow</h2>
          <Lang />
        </div>
        <h1>{t("admin")}</h1>
        <p>{t("demo")}</p>
        <label>
          {t("workEmail")}
          <input
            type="email"
            required
            name="email"
            defaultValue={localStorage.ufRemember || ""}
          />
        </label>
        <label>
          {t("passwordLabel")}
          <div className="flexA">
            <input
              type={show ? "text" : "password"}
              name="password"
              autoComplete="off"
              minLength={6}
              required
            />
            <button
              type="button"
              aria-label={t("showPass")}
              onClick={() => set(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        <label>
          <input name="remember" type="checkbox" /> {t("remember")}
        </label>
        {err && <p role="alert">{t("denied")}</p>}
        <button className="gold">{t("login")}</button>
        <details>
          <summary>DEMO</summary>
          {accounts.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                sessionStorage.ufAdmin = u.id;
                nav("/admin/dashboard", { replace: true });
              }}
            >
              {t(u.id)} · {live?remote.email:u.email}
            </button>
          ))}
        </details>
      </form>
    </div>
  );
}
function range(id: string) {
  const now = Date.now(),
    to = day(now),
    m = +to.slice(5, 7);
  return {
    from:
      id === "month"
        ? to.slice(0, 8) + "01"
        : id === "semester"
          ? (m === 1 ? Number(to.slice(0, 4)) - 1 : to.slice(0, 4)) +
            (m === 1 || m >= 9 ? "-09-01" : "-02-01")
          : day(now - (Number(id.slice(4)) - 1) * period),
    to,
  };
}
export default function Admin() {
  const loc = useLocation(),
    u = identity(),
    page = loc.pathname.split("/")[2] || "dashboard";
  useEffect(() => {
    if (sessionStorage.adminLanguage)
      void i18n.changeLanguage(sessionStorage.adminLanguage);
  }, []);
  if (!u)
    return loc.pathname === "/admin/login" ? (
      live?<LiveLogin/>:<Login />
    ) : (
      <Navigate replace to="/admin/login" />
    );
  if (!allowed(page) || loc.pathname !== "/admin/" + page)
    return <Navigate replace to="/admin/dashboard" />;
  return <Shell key={u.id} page={page} />;
}
function Shell({ page }: { page: string }) {
  const loc = useLocation(),
    t = useLabels(),
    nav = useNavigate(),
    u = identity()!,
    privileged = u.id === "super";
  const [fold, toggle] = useState(false),
    [msg, toast] = useState(""),
    [, update] = useState(0),
    [q, search] = useState(""),
    [alerts, open] = useState(false);
  const [filters, set] = useState<Fields>({
    ...range("days30"),
    preset: "days30",
  });
  useEffect(() => watch(() => update((i) => i + 1)), []);
  useEffect(() => {
    if (msg) {
      const id = setTimeout(() => toast(""), 4500);
      return () => clearTimeout(id);
    }
  }, [msg]);
  useEffect(() => {
    open(false);
    search("");
    if (innerWidth <= 960) toggle(false);
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(()=>{if(live)void refresh(filters).catch(()=>toast(t("storage")))},[filters]);
  const data = live? remote.summary! : summary(filters);
  async function save(p: string, id: string, v: Fields, why = "DEMO") {
    if (
      !confirm(
        t(p === "demo" ? (id === "load" ? "demoLoad" : "demoRemove") : p) +
          " · " +
          t("save") +
          "?",
      )
    )
      return false;
    try {
      await change(p, id, v, why);
      update((i) => i + 1);
      toast(t("officeSaved"));
      return true;
    } catch (e) {
      toast(
        t(
          e instanceof Error && i18n.exists(e.message)
            ? e.message
            : e instanceof Error &&
                ["invalidAdmin", "orphan"].includes(e.message)
              ? e.message
              : live && p==="staff" ? "staff_save_failed" : "storage",
        ),
      );
      return false;
    }
  }
  const hits = q
    ? paths.filter(
        (k) => allowed(k) && t(k).toLowerCase().includes(q.toLowerCase()),
      )
    : [];
  const global = [
    "dashboard",
    "analytics",
    "satisfaction",
    "ai-insights",
    "reports",
    "requests",
    "escalations",
  ].includes(page);
  return (
    <Session.Provider value={{ privileged, save }}>
      <div
        className={"executive shellA " + (fold ? "foldA" : "")}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            toggle(false);
            search("");
            open(false);
          }
        }}
      >
        <nav>
          <div className="logoA">
            <img src="/mark.svg" alt="" />
            UniFlow
          </div>
          {sections.map(
            (group, i) =>
              group.some(allowed) && (
                <div key={i}>
                  <small>
                    {t(
                      ["general", "management", "process", "reports", "system"][
                        i
                      ],
                    )}
                  </small>
                  {group.filter(allowed).map((k) => {
                    const Icon = icons[paths.indexOf(k)];
                    return (
                      <NavLink
                        key={k}
                        title={t(k)}
                        to={"/admin/" + k}
                        onClick={() => {
                          if (innerWidth <= 960) toggle(false);
                        }}
                      >
                        <Icon />
                        <span>{t(k)}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ),
          )}
        </nav>
        <div className="deskA">
          <header>
            <button onClick={() => toggle(!fold)} aria-label={t("menu")}>
              <Menu />
            </button>
            <div className="searchA">
              <Search />
              <input
                aria-label={t("searchAdmin")}
                placeholder={t("searchAdmin")}
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              {q && (
                <div className="popA">
                  {hits.map((k) => (
                    <Link key={k} to={"/admin/" + k}>
                      {t(k)}
                    </Link>
                  ))}
                  {privileged && (
                    <Link to={"/admin/requests?q=" + encodeURIComponent(q)}>
                      {t("requests")} →
                    </Link>
                  )}
                  {!hits.length && !privileged && t("noRows")}
                </div>
              )}
            </div>
            <Lang />
            {data.notify && (
              <button
                aria-label={t("notifications")}
                onClick={() => open(!alerts)}
              >
                <Bell />
                {data.total.lateList}
              </button>
            )}
            {alerts && (
              <div className="popA">
                {["lateList", "unanswered", "soon"].map((k) => (
                  <Link
                    key={k}
                    to={
                      privileged
                        ? "/admin/requests?bucket=" + k
                        : "/admin/analytics"
                    }
                  >
                    {t(k)} · {data.total[k as "lateList"]}
                  </Link>
                ))}
              </div>
            )}
            <details>
              <summary>{privileged ? "SA" : "UL"}</summary>
              <div className="popA">
                {t(u.id)}
                <br />
                {live?remote.email:u.email}
              </div>
            </details>
            <button
              aria-label={t("logout")}
              onClick={() => {
                if(live)return void logout();
                sessionStorage.removeItem("ufAdmin");
                nav("/admin/login", { replace: true });
              }}
            >
              <LogOut />
            </button>
          </header>
          <main key={page}>
            <small>
              {data.university} / {t(u.id)} / {t(page)}
            </small>
            <div className="flexA">
              <h1>{t(page)}</h1>
              {data.demo > 0 && (
                <span className="chipA">
                  DEMO · {t("demoCount")} {data.demo}
                </span>
              )}
            </div>
            {page === "dashboard" && <p>{t("subtitle")}</p>}
            {page === "ai-insights" && <p>{t("aiSub")}</p>}
            {global && (
              <div className="filtersA">
                <select
                  aria-label={t("dateRange")}
                  value={filters.preset}
                  onChange={(e) =>
                    set({
                      ...filters,
                      ...(e.target.value === "custom"
                        ? {}
                        : range(e.target.value)),
                      preset: e.target.value,
                    })
                  }
                >
                  {[
                    "days1",
                    "days7",
                    "days30",
                    "month",
                    "semester",
                    "custom",
                  ].map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
                {["from", "to"].map((k) => (
                  <label className="adminDate" key={k + filters[k]}>
                    {t(k)}
                    <LocalDate
                      required
                      value={filters[k]}
                      change={(v) => {
                        const next = { ...filters, [k]: v };
                        const span =
                          (Date.parse(next.to) - Date.parse(next.from)) /
                          period;
                        if (span >= 0 && span < 3660)
                          set({ ...next, preset: "custom" });
                        else toast(t("dateError"));
                      }}
                    />
                  </label>
                ))}
                {Object.entries({
                  faculty: faculties.map((x) => x.name),
                  dept: data.units,
                  category: categories,
                }).map(([k, items]) => (
                  <select
                    key={k}
                    aria-label={t(k)}
                    value={filters[k] || ""}
                    onChange={(e) => set({ ...filters, [k]: e.target.value })}
                  >
                    <option value="">
                      {t(k)} · {t("all")}
                    </option>
                    {items.map((id) => (
                      <option key={id} value={id}>
                        {k === "faculty"
                          ? id
                          : t(
                              k === "category" && id !== "question"
                                ? "c" + id
                                : id,
                            )}
                      </option>
                    ))}
                  </select>
                ))}
                <button
                  onClick={() => set({ ...range("days30"), preset: "days30" })}
                >
                  {t("resetFilter")}
                </button>
              </div>
            )}
            {[
              "dashboard",
              "analytics",
              "ai-insights",
              "satisfaction",
              "reports",
              "dormitory",
              "escalations",
            ].includes(page) && (
              <Overview page={page} data={data} filters={live?remote.filters||filters:filters} />
            )}
            {privileged &&
              !["dashboard", "analytics", "satisfaction", "reports"].includes(
                page,
              ) && (
                <Manage
                  key={loc.search}
                  page={page}
                  data={data}
                  filters={filters}
                  model={privateData()}
                />
              )}
          </main>
        </div>
        {msg && (
          <div role="status" className="toastA">
            {msg}
          </div>
        )}
      </div>
    </Session.Provider>
  );
}
import { faculties } from "../services/academics";
import { categories } from "./store";
