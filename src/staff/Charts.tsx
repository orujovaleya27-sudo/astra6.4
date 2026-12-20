import { useState } from "react";
import { Link } from "react-router-dom";
import { last, type Ticket } from "../services/model";
import { date } from "../services/dates";
import { day, useOffice } from "./context";
import { submitted } from "./people";
const colors = [
  "#1b5798",
  "#098579",
  "#a86b18",
  "#7056ac",
  "#ac4765",
  "#0476a8",
  "#5c6f87",
];
const period = 86400000;
export function Charts({
  rows,
  from,
  to,
}: {
  rows: Ticket[];
  from?: string;
  to?: string;
}) {
  const { t } = useOffice(),
    [days, set] = useState(7),
    [hover, show] = useState<number>();
  const a = from ?? day(Date.now() - (days - 1) * period),
    b = to ?? day(Date.now());
  const data = new Map<string, number>();
  for (const r of rows) {
    const d = day(submitted(r));
    data.set(d, (data.get(d) || 0) + 1);
  }
  const count = Math.round((Date.parse(b) - Date.parse(a)) / period) + 1;
  const points =
    Number.isFinite(count) && count > 0 && count <= 3660
      ? Array.from({ length: count }, (_, i) => day(Date.parse(a) + i * period))
      : [...data.keys()].filter((d) => d >= a && d <= b).sort();
  const max = Math.max(1, ...points.map((d) => data.get(d) || 0)),
    w = Math.max(520, points.length * 22),
    x = (i: number) => 28 + (i * (w - 56)) / Math.max(points.length - 1, 1),
    y = (d: string) => 143 - (115 * (data.get(d) || 0)) / max;
  const path = points
    .map((d, i) => (i ? "L" : "M") + x(i) + " " + y(d))
    .join(" ");
  const index =
    hover !== undefined && points[hover] ? hover : points.length - 1;
  function distribution(field: "kind" | "status") {
    const entries = new Map<number, number>();
    for (const r of rows) {
      const key = field === "kind" ? r.cat : last(r).status;
      entries.set(key, (entries.get(key) || 0) + 1);
    }
    const category = field === "kind";
    let offset = 0;
    const parts = [...entries]
      .sort((a, b) => b[1] - a[1])
      .map(([id, n]) => {
        const pct = (n / rows.length) * 100,
          start = offset;
        offset += pct;
        const color = category
          ? colors[id % 7]
          : [5, 19].includes(id)
            ? colors[1]
            : [21, 22].includes(id)
              ? colors[4]
              : [3, 12, 20].includes(id)
                ? colors[2]
                : colors[0];
        return { id, n, pct, start, color, label: (category ? "c" : "s") + id };
      });
    return (
      <section className="box">
        <h3>{t(field)}</h3>
        {!parts.length ? (
          <p>{t("noRows")}</p>
        ) : (
          <div className={category ? "ringLayout" : "bars"}>
            {category && (
              <div
                aria-hidden
                className="ring"
                style={{
                  background:
                    "conic-gradient(" +
                    parts
                      .map(
                        (p) =>
                          p.color +
                          " " +
                          p.start +
                          "% " +
                          (p.start + p.pct) +
                          "%",
                      )
                      .join(",") +
                    ")",
                }}
              >
                <strong>{rows.length}</strong>
              </div>
            )}
            <div>
              {parts.map((p) => (
                <div className="meter" key={p.id}>
                  <Link
                    to={
                      "/staff/requests?" +
                      new URLSearchParams({
                        [field]: p.label,
                        from: from || "",
                        to: to || "",
                      })
                    }
                  >
                    <span style={{ color: p.color }}>●</span> {t(p.label)}{" "}
                    {category ? " · " + p.pct.toFixed(1) + "%" : ""}
                  </Link>
                  <b>{p.n}</b>
                  {!category && (
                    <div>
                      <i
                        style={{
                          background: p.color,
                          width: (p.n / parts[0].n) * 100 + "%",
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    );
  }
  return (
    <>
      <section className="box">
        <div className="line">
          <h3>{t("volume")}</h3>
          {!from && (
            <div className="tools">
              {[7, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={days === n}
                  onClick={() => set(n)}
                >
                  {t("days" + n)}
                </button>
              ))}
            </div>
          )}
        </div>
        {points.length > 0 && points.some((d) => data.has(d)) ? (
          <>
            <small>
              {date(Date.parse(a), false)} – {date(Date.parse(b), false)} ·{" "}
              {t("sent")}
            </small>
            <div style={{ overflowX: "auto" }}>
              <svg
                role="group"
                aria-label={t("volume")}
                viewBox={"0 0 " + w + " 176"}
                style={{
                  height: "auto",
                  width: "100%",
                  minWidth: points.length > 10 ? w : 310,
                  maxHeight: 225,
                }}
              >
                {[28, 85, 143].map((h) => (
                  <path
                    key={h}
                    d={"M20 " + h + " H" + (w - 16)}
                    stroke="#d7e1ed"
                    strokeDasharray="4 4"
                  />
                ))}
                <path
                  d={path + " L" + x(points.length - 1) + " 143 H28Z"}
                  fill="#e2effc"
                />
                <path d={path} stroke="#195d9d" strokeWidth="3" fill="none" />
                {points.map((d, i) => {
                  const title =
                    date(Date.parse(d), false) + " · " + (data.get(d) || 0);
                  return (
                    <g key={d}>
                      <Link
                        to={"/staff/requests?from=" + d + "&to=" + d}
                        aria-label={title}
                        onMouseEnter={() => show(i)}
                        onFocus={() => show(i)}
                      >
                        <title>{title}</title>
                        <circle
                          cx={x(i)}
                          cy={y(d)}
                          r={index === i ? 7 : 5}
                          fill={index === i ? "#997025" : "#174c86"}
                          stroke="white"
                          strokeWidth="2"
                        />
                        <circle cx={x(i)} cy={y(d)} r="11" fill="transparent" />
                      </Link>
                      {i % Math.ceil(points.length / 9) === 0 && (
                        <text
                          x={x(i)}
                          y="165"
                          fontSize="12"
                          textAnchor="middle"
                        >
                          {title.slice(0, 5)}
                        </text>
                      )}
                    </g>
                  );
                })}
                <text
                  x={Math.max(64, Math.min(w - 64, x(index)))}
                  y={y(points[index]) - 12}
                  fontSize="13"
                  textAnchor="middle"
                  fill="#123456"
                >
                  {date(Date.parse(points[index]), false)} ·{" "}
                  {data.get(points[index]) || 0}
                </text>
              </svg>
            </div>
          </>
        ) : (
          <p>{t("noRows")}</p>
        )}
      </section>
      <div className="two">
        {distribution("kind")}
        {distribution("status")}
      </div>
    </>
  );
}
