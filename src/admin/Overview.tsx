import {live} from "../shared/remote";
import {requestAI,aiError,type Interpretation} from "../shared/ai";
import { useState, useContext } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Files,
  Clock,
  CheckCircle,
  AlarmClock,
  Timer,
  Star,
} from "lucide-react";
import { Session } from "./Admin";
import i18n from "../locales";
import { useLabels } from "./text";
import { date } from "../services/dates";
import type { Summary } from "./metrics";
import type { Fields } from "../shared/policy";
import { guard } from "./access";
type Cell = string | number | boolean | null | undefined;
type Row = Record<string, Cell>;
export const value = (k: string, v: Cell, t: (s: string) => string) =>
  v == null || v === ""
    ? "—"
    : typeof v === "boolean"
      ? t(v ? "yes" : "no")
      : k === "category" && v !== "question"
        ? t("c" + v)
        : [
              "dept",
              "category",
              "status",
              "topic",
              "priority",
              "trendDirection",
              "advice",
              "state",
              "role",
              "active",
              "page",
              "action",
            ].includes(k)
          ? t(String(v))
          : String(v);
export function Table({
  rows,
  action,
  cols = Object.keys(rows[0] || {}),
}: {
  rows: Row[];
  action?: (r: Row) => React.ReactNode;
  cols?: string[];
}) {
  const t = useLabels(),
    [by, sort] = useState(""),
    [asc, flip] = useState(true),
    [page, set] = useState(0),
    i = Math.min(page, Math.max(0, Math.ceil(rows.length / 10) - 1));
  function sortable(row: Row) {
    const v = value(by, row[by], t);
    return v.replace(/^(\d{2})\.(\d{2})\.(\d{4})/, "$3-$2-$1");
  }
  const list = by
    ? [...rows].sort(
        (a, b) =>
          (asc ? 1 : -1) *
          sortable(a).localeCompare(sortable(b), undefined, { numeric: true }),
      )
    : rows;
  return rows.length ? (
    <>
      <div className="scrollA" tabIndex={0}>
        <table>
          <thead>
            <tr>
              {cols.map((k) => (
                <th key={k}>
                  <button
                    title={t("definitions")}
                    onClick={() => {
                      sort(k);
                      flip(k !== by || !asc);
                      set(0);
                    }}
                  >
                    {t(k)} {by === k ? (asc ? "↑" : "↓") : "↕"}
                  </button>
                </th>
              ))}
              {action && <th />}
            </tr>
          </thead>
          <tbody>
            {list.slice(10 * i, 10 * i + 10).map((r, j) => (
              <tr key={j}>
                {cols.map((k) => (
                  <td key={k}>{value(k, r[k], t)}</td>
                ))}
                {action && <td>{action(r)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 10 && (
        <div className="flexA">
          <button disabled={!i} onClick={() => set(i - 1)}>
            ←
          </button>
          {i + 1} / {Math.ceil(rows.length / 10)} · {rows.length}
          <button
            disabled={(i + 1) * 10 >= rows.length}
            onClick={() => set(i + 1)}
          >
            →
          </button>
        </div>
      )}
    </>
  ) : (
    <p>{t("noRows")}</p>
  );
}
const colors = [
  "#2059ac",
  "#118673",
  "#c68c28",
  "#8053af",
  "#d05b4b",
  "#52637e",
  "#3bacc0",
  "#b84a85",
];
function Trend({ data, rating = false }: { data: Summary; rating?: boolean }) {
  const t = useLabels(),
    nav = useNavigate(),
    { privileged } = useContext(Session),
    [hidden, set] = useState<string[]>([]),
    [point, pick] = useState(-1);
  const keys = rating
    ? (["rating"] as const)
    : (["totalRows", "finished", "lateList"] as const);
  const rows = data.daily,
    idx = rows[point] ? point : rows.length - 1,
    max = Math.max(1, ...rows.flatMap((r) => keys.map((k) => r[k] || 0))),
    x = (i: number) => 32 + (i * 520) / Math.max(1, rows.length - 1),
    y = (n: number) => 184 - (n * 155) / max;
  return (
    <section>
      <h2>{t(rating ? "rating" : "trend")}</h2>
      <div className="legendA">
        {keys.map((k, i) => (
          <button
            key={k}
            aria-pressed={!hidden.includes(k)}
            onClick={() =>
              set(
                hidden.includes(k)
                  ? hidden.filter((h) => h !== k)
                  : [...hidden, k],
              )
            }
          >
            <b style={{ color: colors[i] }}>●</b> {t(k)}
          </button>
        ))}
      </div>
      <svg className="trendA" viewBox="0 0 590 215" aria-label={t("trend")}>
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <path
              d={"M30 " + y(max * v) + "H568"}
              stroke="#d9e2ee"
              strokeDasharray="4 4"
            />
            <text x="0" y={y(max * v) + 4}>
              {+(max * v).toFixed(1)}
            </text>
          </g>
        ))}
        {keys.map(
          (k, j) =>
            !hidden.includes(k) && (
              <g key={k}>
                <polyline
                  fill="none"
                  stroke={colors[j]}
                  strokeWidth="3"
                  points={rows
                    .map((r, i) => (r[k] == null ? "" : x(i) + "," + y(r[k]!)))
                    .join(" ")}
                />
                {rows.map(
                  (r, i) =>
                    r[k] != null && (
                      <circle
                        key={i}
                        cx={x(i)}
                        cy={y(r[k]!)}
                        fill={colors[j]}
                        r={i === idx ? 5 : 2}
                      />
                    ),
                )}
              </g>
            ),
        )}
        {rows.map((r, i) => (
          <g key={i}>
            {i % Math.ceil(rows.length / 6) === 0 && (
              <text textAnchor="middle" x={x(i)} y="207">
                {date(Date.parse(r.date), false).slice(0, 5)}
              </text>
            )}
            <rect
              tabIndex={0}
              role="button"
              aria-label={r.date}
              x={x(i) - 260 / rows.length}
              width={520 / rows.length}
              height="190"
              fill={i === idx ? "#23579912" : "transparent"}
              onMouseEnter={() => pick(i)}
              onFocus={() => pick(i)}
              onClick={() =>
                privileged ? nav("/admin/requests?date=" + r.date) : pick(i)
              }
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  e.currentTarget.dispatchEvent(
                    new MouseEvent("click", { bubbles: true }),
                  );
              }}
            />
          </g>
        ))}
      </svg>
      <small>
        {date(Date.parse(rows[idx].date), false)} ·{" "}
        {keys.map((k) => t(k) + " " + (rows[idx][k] ?? "—")).join(" · ")}
      </small>
    </section>
  );
}
function Bars({
  rows,
  label,
  k = "totalRows",
  ring = false,
}: {
  rows: Row[];
  label: string;
  k?: string;
  ring?: boolean;
}) {
  const t = useLabels(),
    sum = rows.reduce((a, r) => a + Number(r[k]), 0),
    max = Math.max(1, ...rows.map((r) => Number(r[k])));
  let stop = 0;
  return !sum ? (
    <p>{t("noRows")}</p>
  ) : (
    <>
      {ring && (
        <div
          className="donutA"
          style={{
            background:
              "conic-gradient(" +
              rows
                .map(
                  (r, i) =>
                    colors[i % 8] +
                    " " +
                    stop +
                    "% " +
                    (stop += (Number(r[k]) * 100) / sum) +
                    "%",
                )
                .join(",") +
              ")",
          }}
        >
          <strong>{sum}</strong>
        </div>
      )}
      {rows.map((r, i) => (
        <div className="barA" key={i}>
          <div className="flexA">
            <span>
              <b style={{ color: colors[i % 8] }}>●</b>{" "}
              {value(label, r[label], t)}
            </span>
            <strong>
              {r[k]} {ring && " · " + r.share}
            </strong>
          </div>
          {!ring && (
            <div>
              <i
                style={{
                  width: (Number(r[k]) * 100) / max + "%",
                  background: colors[i % 8],
                }}
              />
            </div>
          )}
        </div>
      ))}
    </>
  );
}
function Cards({ row }: { row: Row }) {
  const t = useLabels();
  return (
    <div className="cardsA">
      {Object.entries(row).map(([k, v]) => (
        <section key={k}>
          <small>{t(k)}</small>
          <strong>{v ?? "—"}</strong>
        </section>
      ))}
    </div>
  );
}
type Props = { page: string; data: Summary; filters: Fields };
export function Overview({ page, data: d, filters }: Props) {
  const t = useLabels(),
    { privileged } = useContext(Session),
    s = d.total,
    impact = {
      grouped: s.grouped,
      operations: s.operations,
      reached: s.reached,
      avoided: s.avoided,
      reduction: s.reduction,
    };
  const [analysis,setAnalysis]=useState<{key:string;result:Interpretation}>(),[running,startAI]=useState(false),[problem,setProblem]=useState("")
  const key=JSON.stringify([i18n.language,filters,d.issues,d.departments,d.categories])
  const result=analysis?.key===key?analysis.result:undefined
  const attention = d.departments.filter((x) => x.attention),
    performance = (
      <section>
        <h2>{t("analytics")}</h2>
        <p>{t("definitions")}</p>
        <Table rows={d.departments} />
      </section>
    );
  if (page === "reports")
    return <Reports data={d} filters={filters} page={page} />;
  if (page === "dormitory")
    return (
      <>
        <p>DEMO · {t("allHistory")} · 75 AZN</p>
        <Cards row={d.dorm} />
        {!!d.reservedStages.length && <section><h2>{t("otherReserved")}</h2><Table rows={d.reservedStages} /></section>}
        <section>
          <Bars
            rows={["occupied", "pending", "available"].map((k) => ({
              topic: k,
              totalRows: d.dorm[k as "occupied"],
            }))}
            label="topic"
          />
        </section>
      </>
    );
  if (page === "escalations")
    return (
      <>
        <Cards row={d.escalation} />
        <section>
          <Bars rows={d.departments} k="escalated" label="dept" />
        </section>
      </>
    );
  if (page === "satisfaction")
    return (
      <>
        <Cards
          row={{
            rating: s.rating,
            sample: s.sample,
            responseRate: s.responseRate,
          }}
        />
        <div className="splitA">
          <Trend data={d} rating />
          <section>
            <h2>★</h2>
            <Bars rows={d.ratings} label="rating" />
          </section>
        </div>
        {[d.departments, d.categories].map((rs, i) => (
          <section key={i}>
            <Table
              rows={rs}
              cols={[
                i ? "category" : "dept",
                "rating",
                "sample",
                "responseRate",
              ]}
            />
          </section>
        ))}
        <section>
          <h2>{t("themes")} · DEMO</h2>
          <Table rows={d.themes} />
        </section>
      </>
    );
  const insight = (
    <section>
      <h2>{t("issues")} · {live?t("aiFacts"):"DEMO"}</h2>
      <Table rows={d.issues.slice(0, page === "dashboard" ? 4 : undefined)} />
    </section>
  );
  const focus = (
    <section>
      <h2>{t("attention")}</h2>
      <p>
        {t("rules")} · {t("limit")} {d.limit}
      </p>
      <Table
        rows={attention}
        cols={[
          "dept",
          "activeRows",
          "staff",
          "load",
          "average",
          "lateList",
          "unanswered",
          "awaitWork",
          "pendingClosure",
        ]}
      />
    </section>
  );
  if (page === "ai-insights")
    return (
      <>
        {live&&<section className="flow">
          <button className="gold" disabled={running||!s.totalRows} onClick={async()=>{
            startAI(true);setProblem("")
            try{setAnalysis({key,result:await requestAI("insights",{filters})})}
            catch(e){setProblem(aiError(e))}finally{startAI(false)}
          }}>{t(running?"aiWait":"aiRefresh")}</button>
          {problem&&<p role="alert">{t(problem)}</p>}
          {result&&<div role="status"><small>OpenAI · {date(result.generated)}</small><p>{result.overview}</p>
            {!!result.departments.length&&<small>{t("attention")} · {result.departments.map(t).join(", ")}</small>}
          </div>}
        </section>}
        <h2>{t("topIssues")} · {live?(result?"OpenAI":t("aiFacts")):"DEMO"}</h2>
        {!d.issues.length && <p>{t("noRows")}</p>}
        <div className="issueGrid">
          {d.issues.slice(0,3).map((x,index) => <section key={x.dept + "|" + x.topic}>
            <small>{t(x.dept)}</small>
            <h2>{t(x.topic)}</h2>
            <strong>{x.totalRows} {t("caseCount")} · {t("shareOf")} {x.share?.replace(".",i18n.language === "en" ? "." : ",")}</strong>
            <div><b className="chipA">{t("priority")} · {t(x.priority)}</b></div>
            <span>{t("trendDirection")} · {t(x.trendDirection)} ({x.previous} → {x.totalRows})</span>
            <p>{t(x.priority === "critical" ? "whyLate" : "whyRepeat")}</p>
            <b>{result?.actions[index]||t(x.advice)}</b>
            <small>{t("state")} · {t(x.state)}</small>
          </section>)}
        </div>
        <h2>{t("impact")}</h2>
        <div className="impactA"><Cards row={impact} /></div>
        {d.issues.length > 3 && <section><h2>{t("moreIssues")}</h2><Table rows={d.issues.slice(3)} /></section>}
        {focus}
      </>
    );
  return (
    <>
      <div className="cardsA">
        {(
          [
            "totalRows",
            "activeRows",
            "finished",
            "lateList",
            "average",
            "rating",
          ] as const
        ).map((k, i) => {
          const Icon = [Files, Clock, CheckCircle, AlarmClock, Timer, Star][i],
            a = s[k],
            b = d.prior[k];
          return (
            <Link
              key={k}
              aria-label={t(k) + " · " + (a ?? "—") + " · " + t("definitions")}
              title={t("cohort") + " " + t("definitions")}
              to={
                k === "rating"
                  ? "/admin/satisfaction"
                  : privileged && i < 4
                    ? "/admin/requests?bucket=" + k
                    : "/admin/analytics"
              }
            >
              <Icon style={{ color: colors[i] }} />
              <small>{t(k)}</small>
              <strong>{a ?? "—"}</strong>
              <small>
                {a != null && b != null && d.prior.totalRows > 0
                  ? (a > b ? "↑ " : a < b ? "↓ " : "= ") +
                    t("previous") +
                    " " +
                    b
                  : "—"}
              </small>
            </Link>
          );
        })}
      </div>
      <div className="flexA">
        {(["awaitWork","working","pendingClosure"] as const).map(k =>
          privileged ? <Link key={k} to={"/admin/requests?bucket="+k}>{t(k)} · <b>{s[k]}</b></Link>
            : <span key={k}>{t(k)} · <b>{s[k]}</b></span>)}
      </div>
      <small>{t("cohort")}</small>
      <div className="splitA">
        <Trend data={d} />
        <section>
          <h2>{t("categories")}</h2>
          <Bars label="category" rows={d.categories} ring />
        </section>
      </div>
      <div className="splitA">
        <section>
          <h2>
            {t("departments")} · {t("activeRows")}
          </h2>
          <Bars
            label="dept"
            k="activeRows"
            rows={d.departments.filter((x) => x.activeRows)}
          />
        </section>
        <section>
          <h2>{t("status")}</h2>
          <Bars rows={d.statuses} label="status" />
          <h2>
            {t("onTime")} · {s.onTime || "—"}
          </h2>
        </section>
      </div>
      {page === "analytics" ? (
        performance
      ) : (
        <>
          {insight}
          {focus}
          <section>
            <h2>{t("recentEsc")}</h2>
            <Table rows={d.recent} />
          </section>
          <Cards
            row={{
              escalated: s.escalated,
              soon: s.soon,
              unanswered: s.unanswered,
            }}
          />
        </>
      )}
    </>
  );
}
function Reports({ data: d, filters: f }: Props) {
  const t = useLabels(),
    { privileged } = useContext(Session),
    [kind, set] = useState("dashboard");
  const sets: Record<string, Row[]> = {
    dashboard: [d.total],
    departments: d.departments,
    categories: d.categories,
    lateList: d.departments.map(({ dept, lateList, lateRate }) => ({
      dept,
      lateList,
      lateRate,
    })),
    escalations: [d.escalation],
    staff: privileged
      ? d.workload
      : d.departments.map(({ dept, staff, load }) => ({ dept, staff, load })),
    satisfaction: d.categories.map(
      ({ category, rating, sample, responseRate }) => ({
        category,
        rating,
        sample,
        responseRate,
      }),
    ),
    dormitory: [d.dorm],
    grouped: [
      {
        grouped: d.total.grouped,
        operations: d.total.operations,
        reached: d.total.reached,
        avoided: d.total.avoided,
        reduction: d.total.reduction,
      },
    ],
    issues: d.issues,
  };
  const rows = sets[kind],
    cols = Object.keys(rows[0] || {}),
    head = "UniFlow · DEMO · " + d.university + " · " + t(kind),
    period =
      kind === "dormitory"
        ? t("allHistory")
        : [
            date(Date.parse(f.from), false),
            date(Date.parse(f.to), false),
            ...["faculty", "dept", "category"].map(
              (k) => t(k) + " " + (f[k] ? value(k, f[k], t) : t("all")),
            ),
          ].join(" · ");
  async function output(pdf: boolean, print = false) {
    guard("reports");
    const now = t("reportDate") + " · " + date(Date.now()),
      matrix = [
        cols.map(t),
        ...rows.map((r) => cols.map((k) => value(k, r[k], t))),
      ];
    const csv = [[head], [period], [now], ...matrix]
      .map((row) =>
        row
          .map(
            (x) =>
              '"' +
              (/^[\s]*[=+@-]/.test(x) ? "'" : "") +
              x.replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const blob = pdf
      ? new Blob(
          [
            new Uint8Array(
              (
                await (
                  await import("../services/pdf")
                ).renderDocument({
                  title: head,
                  body: rows
                    .map((row) =>
                      cols
                        .map((k) => t(k) + " · " + value(k, row[k], t))
                        .join("   /   "),
                    )
                    .join("\n"),
                  signature: "UniFlow · DEMO",
                  issued: now,
                  salutation: period,
                  recipient: [],
                })
              ).bytes,
            ),
          ],
          { type: "application/pdf" },
        )
      : new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    if (print) {
      const frame = document.createElement("iframe");
      frame.style.cssText =
        "position:fixed;bottom:0;right:0;width:1px;height:1px";
      frame.title = head;
      frame.src = URL.createObjectURL(blob);
      frame.onload = () => frame.contentWindow?.print();
      document.body.append(frame);
      setTimeout(() => {
        URL.revokeObjectURL(frame.src);
        frame.remove();
      }, 120000);
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "UniFlow-" + kind + (pdf ? ".pdf" : ".csv");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  return (
    <section className="reportA">
      <div className="filtersA">
        <select aria-label={t("reports")} onChange={(e) => set(e.target.value)}>
          {Object.keys(sets).map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
        <button disabled={!rows.length} onClick={() => output(true)}>
          PDF
        </button>
        <button disabled={!rows.length} onClick={() => output(false)}>
          CSV
        </button>
        <button onClick={() => output(true, true)}>{t("print")}</button>
      </div>
      <h2>{head}</h2>
      <p>
        {period} · {date(Date.now())}
      </p>
      <Table key={kind} rows={rows} />
    </section>
  );
}
