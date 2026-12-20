import {live,boot} from "./shared/remote";import {LiveLogin} from "./components/LiveLogin";
import { lazy, Suspense } from "react";
import { watch, studentRepository } from "./shared/repository";
const isAdmin = /^\/admin(?:\/|$)/.test(location.pathname);
const Admin = lazy(() => import("./admin/Admin"));
const isStaff = /^\/staff(?:\/|$)/.test(location.pathname);
const Staff = lazy(() => import("./staff/Staff"));
import { ResidenceService } from "./pages/Residence";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { MotionConfig, motion } from "motion/react";
import { Context } from "./state";
import {
  auth,
  blank,
  requests,
  type Ticket,
  type User,
} from "./services/model";
import Header from "./components/Header";
import { Home, Services, Review } from "./pages/Create";
import { List, Details, Receipt } from "./pages/Tracking";
import { Account, Help } from "./pages/Account";
import { useText } from "./locales";
import "@fontsource-variable/inter";
import "./style.css";
function Portal() {
  const [user, setUser] = useState(auth.current),
    [draft, update] = useState(blank),
    [rows, setRows] = useState(studentRepository.list),
    [error, set] = useState(false),
    [blocked, block] = useState(false);
  const { pathname } = useLocation(),
    t = useText();
  useEffect(() => {
    window.scrollTo(0, 0);
    set(!!sessionStorage.scenarioError);
    sessionStorage.removeItem("scenarioError");
    document.querySelector("main")?.focus({ preventScroll: true });
  }, [pathname]);
  useEffect(() => watch(() => setRows(studentRepository.list())), []);
  async function save(r: Ticket[]) {
    try {
      if (
        r.some(
          (next, i) =>
            next.id === rows[i]?.id &&
            (next.checklist !== rows[i]?.checklist ||
              next.mockCertificate !== rows[i]?.mockCertificate),
        )
      )
        setRows(r);
      setRows(await studentRepository.commit(rows, r));
      set(false);
      return true;
    } catch (e) {
      block(e instanceof Error && ["denied", "inactive"].includes(e.message));
      setRows(studentRepository.list());
      set(true);
      return false;
    }
  }
  function sign(u: User | null) {
    if (u) auth.login(u);
    else {
      auth.logout();
      update(blank);
    }
    setUser(u);
    setRows(studentRepository.list());
  }
  return (
    <Context.Provider value={{ user, sign, draft, update, rows, save }}>
      <Header />
      <motion.main
        tabIndex={-1}
        key={pathname}
        initial={{ opacity: 0.75 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      >
        {error && (
          <p
            className="sticky top-2 z-10 bg-white text-center p-3"
            role="alert"
          >
            {t(blocked ? "denied" : "storage")}
          </p>
        )}
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/new" element={<Home standalone />} />
          <Route path="/residence" element={<ResidenceService />} />
          <Route path="/services" element={<Services />} />
          <Route path="/review" element={<Review />} />
          <Route path="/requests" element={user ? <List /> : <Account />} />
          <Route
            path="/requests/:id"
            element={user ? <Details /> : <Account />}
          />
          <Route
            path="/receipt/:id"
            element={user ? <Receipt /> : <Account />}
          />
          <Route path="/help" element={<Help />} />
          <Route path="/login" element={<Account />} />
          <Route path="/profile" element={<Account />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.main>
      <footer>
        <strong>UniFlow</strong> · {t("uni")}
        <br />
        {t("notice")}
      </footer>
    </Context.Provider>
  );
}
async function start() {
  let blocked=false;const reset=live&&(location.hash.includes("type=recovery")||location.search.includes("recover=1"));
  if(live)try{await boot()}catch{blocked=true}
  if (
    !live && !isAdmin &&
    !isStaff &&
    import.meta.env.DEV &&
    new URLSearchParams(location.search).has("residenceDemo")
  )
    await import("./services/scenarios")
      .then((m) => m.loadScenarios())
      .catch(() => {
        history.replaceState(null, "", "/requests");
        sessionStorage.scenarioError = "1";
      });
  const root = createRoot(document.getElementById("root")!);
  if (import.meta.hot) import.meta.hot.dispose(() => root.unmount());
  root.render(
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        {reset||blocked?<LiveLogin reset={reset} blocked={blocked}/>:isAdmin ? (
          <Suspense fallback="UniFlow…">
            <Admin />
          </Suspense>
        ) : isStaff ? (
          <Suspense fallback={<div role="status">UniFlow…</div>}>
            <Staff />
          </Suspense>
        ) : (
          <Portal />
        )}
      </BrowserRouter>
    </MotionConfig>,
  );
}
void start();
