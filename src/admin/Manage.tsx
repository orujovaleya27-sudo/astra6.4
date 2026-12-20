import {live,remote} from "../shared/remote";
import { useContext, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Session } from "./Admin";
import { Table } from "./Overview";
import { useLabels } from "./text";
import { categories, cat, privateData, unit, units } from "./store";
import { unresolved, workloadStage } from "../staff/people";
import { route, type Fields } from "../shared/policy";
import { matches, day, keyOf, type Summary } from "./metrics";
import { faculties } from "../services/academics";
import { date } from "../services/dates";
import { last } from "../services/model";
import { closed, workflows } from "../services/workflows";
import { fullName } from "../services/university";
import { overdue } from "../shared/repository";
import {
  done,
  dueSoon,
  eligible,
  forwardOptions,
  staffById,
  submitted,
  load,
} from "../staff/people";
import { analyzer } from "../services/analysis";
import i18n from "../locales";
export function Manage({
  page,
  model,
  data,
  filters,
}: {
  page: string;
  model: ReturnType<typeof privateData>;
  data: Summary;
  filters: Fields;
}) {
  const { save } = useContext(Session),
    t = useLabels(),
    { rows, config: c, staff } = model,
    params = new URLSearchParams(useLocation().search);
  const [id, select] = useState(""),
    [query, set] = useState<Fields>({}),
    [sim, result] = useState(""),
    [action, choose] = useState("assign");
  const f = query.clear ? query : { ...Object.fromEntries(params), ...query },
    q = (f.q || "").toLowerCase(),
    match = (...parts: unknown[]) => parts.join(" ").toLowerCase().includes(q);
  const employees = staff.filter((x) => x.available),
    names = faculties.map((x) => x.name),
    dept = units(),
    options: Record<string, string[]> = {
      active: ["yes", "no"],
      role: ["employee", "department_manager"],
      faculty: ["", ...names],
      dept,
      manager: [
        "",
        ...employees.filter((p) => p.department === id).map((p) => p.id),
      ],
      category: categories,
      group: ["yes", "no"],
      language: ["az", "en", "ru"],
      notify: ["yes", "no"],
      escalate: ["yes", "no"],
      state: ["newState", "consider", "acted", "archived"],
      action: ["assign", "forward"],
      type: ["dept", "faculty"],
    };
  function label(k: string, v: string) {
    return !v
      ? "—"
      : ["manager", "owner"].includes(k)
        ? staffById(v)?.name || v
        : k === "category" && v !== "question"
          ? t("c" + v)
          : ["faculty", "language"].includes(k)
            ? v
            : t(v);
  }
  function field(k: string, v = "", items = options[k], filter = false) {
    if (k === "fields") {
      const mandatory = id === "question" ? ["text"] : workflows[cat(id)].required;
      const selected = v.split(",").map(x => x.trim());
      return <fieldset key={k}><legend>{t(k)}</legend>
        {[...new Set([...mandatory, ...(cat(id) === 2 ? [] : ["subject","date","topic"])])].map(x =>
          <label key={x}><input type="checkbox" name="fields" value={x} disabled={mandatory.includes(x)} defaultChecked={mandatory.includes(x) || selected.includes(x)} />{t("field_" + x)}</label>)}
      </fieldset>;
    }
    return (
      <label key={k}>
        {t(k)}
        {items ? (
          <select
            name={k}
            defaultValue={v}
            onChange={(e) =>
              filter
                ? set({ ...f, [k]: e.target.value })
                : k === "action"
                  ? choose(e.target.value)
                  : undefined
            }
          >
            {(filter ? ["", ...items.filter(Boolean)] : items).map((x) => (
              <option value={x} key={x}>
                {x ? label(k, x) : filter ? t("all") : t("fallback")}
              </option>
            ))}
          </select>
        ) : (
          <input
            name={k}
            defaultValue={v}
            maxLength={140}
            required={
              ![
                "description",
                "position",
                "keyword",
                "documents",
                "fields",
                "q",
              ].includes(k)
            }
            type={
              [
                "hours",
                "warning",
                "priority",
                "capacity",
                "validity",
                "limit",
              ].includes(k)
                ? "number"
                : k === "email"
                  ? "email"
                  : "text"
            }
            onChange={(e) => filter && set({ ...f, [k]: e.target.value })}
          />
        )}
      </label>
    );
  }
  function form(key: string, v: Fields) {
    return (
      <form
        key={page + key + c.log.length}
        className="panelA"
        onSubmit={async (e) => {
          e.preventDefault();
          const d = Object.fromEntries(new FormData(e.currentTarget)) as Fields,
            why = d.reason;
          if (page === "categories") {
            const mandatory = key === "question" ? ["text"] : workflows[cat(key)].required;
            d.fields = [...mandatory,...new FormData(e.currentTarget).getAll("fields")].join(", ");
          }
          delete d.reason;
          if (
            await save(page, key === "new" ? crypto.randomUUID() : key, d, why)
          )
            select("");
        }}
      >
        <h2>
          {t(page)}{key === "new" ? " · " + t("add") : ""}
        </h2>
        <div className="filtersA">
          {Object.entries(v).map(([k, x]) => field(k, x))}
          <label>
            {t("reason")}
            <input name="reason" required minLength={3} maxLength={250} />
          </label>
        </div>
        <button className="gold">{t("save")}</button>
        {id && (
          <button type="button" onClick={() => select("")}>
            {t("cancel")}
          </button>
        )}
      </form>
    );
  }
  const search = (
    <input
      type="search"
      placeholder={t("searchAdmin")}
      aria-label={t("searchAdmin")}
      value={q}
      onChange={(e) => set({ ...f, q: e.target.value })}
    />
  );
  const edit = (r: { [key: string]: unknown }) => (
    <button
      onClick={() => {
        select(String(r.id));
        choose("assign");
        window.scrollTo(0, 0);
      }}
    >
      {t(page === "requests" ? "viewCase" : "edit")}
    </button>
  );
  const add = <button onClick={() => select("new")}>+ {t("add")}</button>;
  function auditText(raw: string) {
    return raw.split(/ · | (?=[a-zA-Z]+=)/).map(part => {
      const pos = part.indexOf("=");
      if (pos < 0) return part === "true" ? t("yes") : part === "false" ? t("no") : staffById(part)?.name || t(part);
      const key = part.slice(0,pos), val = part.slice(pos+1);
      const display = key === "fields" ? val.split(",").map(x => t("field_"+x.trim())).join(", ")
        : ["yes","no"].includes(val) || ["role","action","state","type","dept","manager","owner","category"].includes(key) ? label(key,val) : val;
      return t(key) + " · " + display;
    }).join(" / ");
  }
  const logs = [
    ...c.log.map((l) => ({
      ...l,
      id: l.id === l.page ? t(l.page) : l.page === "ai-insights" ? l.id.split("|").map(t).join(" · ") : l.id,
      before: auditText(l.before),
      after: auditText(l.after),
      time: date(l.time),
      role: "super",
      status: "officeSaved",
    })),
    ...rows.flatMap((r) =>
      (r.events || [])
        .filter((e) => e.action === "ack")
        .map((e) => ({
          time: date(e.time),
          id: r.id,
          page: "ack",
          actor: e.actorId,
          role: e.role,
          before: "—",
          after: t("ackDone"),
          reason: "—",
          status: "officeSaved",
        })),
    ),
  ];
  if (page === "audit-logs")
    return (
      <section>
        <div className="filtersA">
          {search}
          {field("page", "", [...new Set(logs.map((x) => x.page))], true)}
        </div>
        <Table
          rows={logs.filter(
            (l) => match(...Object.values(l)) && (!f.page || l.page === f.page),
          )}
        />
      </section>
    );
  if (page === "settings")
    return (
      <>
        {form("settings", {
          university: data.university,
          language: c.settings.language || "az",
          limit: c.settings.limit || "8",
          notify: c.settings.notify || "yes",
        })}
        <section>
          <p>{t("timeZone")} · Asia/Baku · AZ / EN / RU</p>
          <div className="filtersA">
            {["routing", "deadlines", "escalations", "dormitory"].map((k) => (
              <Link key={k} to={"/admin/" + k}>
                {t(k)} →
              </Link>
            ))}
          </div>
        </section>
        {import.meta.env.MODE==="demo"&&import.meta.env.DEV && (
          <section>
            <h2>DEMO · {data.demo}</h2>
            <button onClick={() => save("demo", "load", {})}>
              {t("demoLoad")}
            </button>
            <button
              disabled={!data.demo}
              onClick={() => save("demo", "remove", {})}
            >
              {t("demoRemove")}
            </button>
          </section>
        )}
      </>
    );
  if (page === "dormitory")
    return (
      <>
        {form("dormitory", {
          capacity: String(data.dorm.total),
          validity: c.settings.validity || "48",
        })}
        <section>
          <Table rows={logs.filter((x) => x.page === page)} />
        </section>
      </>
    );
  if (page === "escalations")
    return (
      <>
        {form("escalations", { escalate: c.settings.escalate || "yes" })}
        <section>
          <Table
            rows={rows
              .filter((r) => r.escalatedAt && matches(r, filters))
              .sort((a, b) => b.escalatedAt! - a.escalatedAt!)
              .map((r) => ({
                id: r.id,
                dept: unit(r),
                time: date(r.escalatedAt!),
                status: r.acknowledgedAt ? "ackDone" : "unack",
              }))}
            action={(x) => (
              <Link to={"/admin/requests?q=" + x.id}>{t("viewCase")}</Link>
            )}
          />
        </section>
      </>
    );
  if (page === "ai-insights")
    return (
      <section>
        {data.issues.map((x) => {
          const k = x.dept + "|" + x.topic;
          return (
            <div key={k} className="flexA">
              <span>
                {t(x.dept)} · {t(x.topic)}
              </span>
              <select
                aria-label={t("state")}
                value={x.state}
                onChange={(e) => save(page, k, { state: e.target.value })}
              >
                {options.state.map((a) => (
                  <option value={a} key={a}>
                    {t(a)}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </section>
    );
  if (page === "requests") {
    const r = rows.find((x) => x.id === id);
    const list = rows.filter(
      (x) =>
        matches(x, filters) &&
        match(x.id, x.profile && fullName(x.profile), x.studentId) &&
        (!f.status || "s" + last(x).status === f.status) &&
        (!f.owner || (x.assignedEmployeeId || "unassigned") === f.owner) &&
        (!f.escalated || !!x.escalatedAt === (f.escalated === "yes")) &&
        (!f.date || day(submitted(x)) === f.date) &&
        (!f.bucket ||
          f.bucket === "totalRows" ||
          (f.bucket === "activeRows"
            ? unresolved(x)
            : ["working","awaitWork","pendingClosure"].includes(f.bucket) ? workloadStage(x) === f.bucket
            : f.bucket === "lateList"
              ? overdue(x)
              : f.bucket === "soon"
                ? dueSoon(x)
                : f.bucket === "unanswered"
                  ? !closed(x) &&
                    x.messages?.length &&
                    !x.messages.at(-1)?.sender
                  : done(x))),
    );
    if (r) {
      options.owner = employees
        .filter((p) => eligible(p, r) && p.id !== r.assignedEmployeeId)
        .map((x) => x.id);
      options.dept = forwardOptions(r);
    }
    return (
      <>
        {r && (
          <section>
            <button onClick={() => select("")}>{t("back")}</button>
            <h2>
              {id} · {t(unit(r))}
            </h2>
            <Table
              rows={r.history.map((h) => ({
                time: date(h.time),
                status: "s" + h.status,
                dept: h.department,
              }))}
            />
            <Table
              rows={(r.events || [])
                .filter((e) =>
                  ["assign", "claim", "forward", "ack", "escalated"].includes(
                    e.action,
                  ),
                )
                .map((e) => ({
                  time: date(e.time),
                  action: e.action,
                  dept: e.department,
                  actor: e.actorId,
                  owner: e.target,
                }))}
            />
            {!closed(r) && (
              <form
                key={id}
                className="filtersA"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const v = Object.fromEntries(
                    new FormData(e.currentTarget),
                  ) as Fields;
                  const why = v.reason;
                  delete v.reason;
                  if (
                    await save(
                      page,
                      id,
                      { ...v, version: String(r.version || 0) },
                      why,
                    )
                  )
                    select("");
                }}
              >
                {field("action", action)}
                {field(action === "assign" ? "owner" : "dept")}
                <label>
                  {t("reason")}
                  <input required minLength={3} name="reason" />
                </label>
                <button
                  disabled={
                    !options[action === "assign" ? "owner" : "dept"].length
                  }
                >
                  {t("save")}
                </button>
              </form>
            )}
          </section>
        )}
        <section key={JSON.stringify(params.toString()) + f.clear}>
          <div className="filtersA">
            {search}
            {field(
              "status",
              f.status,
              data.statuses.map((x) => x.status),
              true,
            )}
            {field(
              "owner",
              f.owner,
              ["unassigned", ...staff.map((p) => p.id)],
              true,
            )}
            {field(
              "bucket",
              f.bucket,
              ["activeRows", "working", "awaitWork", "pendingClosure", "finished", "lateList", "soon", "unanswered"],
              true,
            )}
            {field("escalated", f.escalated, ["yes", "no"], true)}
            <Link to="/admin/requests" onClick={() => set({ clear: "yes" })}>
              {t("resetFilter")}
            </Link>
          </div>
          <Table
            rows={list
              .sort((a, b) => submitted(b) - submitted(a))
              .map((x) => ({
                id: x.id,
                category: keyOf(x),
                faculty: x.profile?.faculty,
                dept: unit(x),
                status: "s" + last(x).status,
                owner: staffById(x.assignedEmployeeId)?.name,
                sent: date(submitted(x)),
                deadline: x.deadline ? date(x.deadline) : "—",
                escalated: !!x.escalatedAt,
                type: x.executiveDemo ? "DEMO" : "—",
              }))}
            action={edit}
          />
        </section>
      </>
    );
  }
  if (page === "students") {
    const profiles = live ? (remote.directory||[]).map(p=>[p.studentId,p] as const) : [
      ...new Map(
        rows
          .filter((r) => r.profile && r.studentId)
          .map((r) => [r.studentId!, r.profile!]),
      ).entries(),
    ];
    return (
      <>
        {id && (
          <>
            {form(id, { active: c.students[id] || "yes" })}
            <section>
              <Table
                rows={rows
                  .filter((r) => r.studentId === id)
                  .map((r) => ({
                    id: r.id,
                    status: "s" + last(r).status,
                    dept: unit(r),
                    sent: date(submitted(r)),
                  }))}
              />
            </section>
          </>
        )}
        <section>
          <div className="filtersA">
            {search}
            {field("faculty", "", names, true)}
            {field("active", "", ["yes", "no"], true)}
          </div>
          <Table
            action={edit}
            rows={profiles
              .filter(
                ([k, p]) =>
                  match(k, fullName(p)) &&
                  (!f.faculty || f.faculty === p.faculty) &&
                  (!f.active || f.active === (c.students[k] || "yes")),
              )
              .map(([k, p]) => {
                const a = rows.filter((x) => x.studentId === k);
                return {
                  id: k,
                  name: fullName(p),
                  faculty: p.faculty,
                  specialization: p.specialization,
                  academicYear: p.academicYear,
                  groupNumber: p.groupNumber,
                  educationLevel: p.educationLevel,
                  active: c.students[k] || "yes",
                  totalRows: a.length,
                  activeRows: a.filter(unresolved).length,
                };
              })}
          />
        </section>
      </>
    );
  }
  if (page === "staff") {
    const p = staffById(id),
      [first, ...rest] = p?.name.split(" ") || [];
    return (
      <>
        {live && id==="new" && <p>{t("staffLinkHint")}</p>}
        {id &&
          form(id, {
            first: first || "",
            surname: rest.join(" "),
            email: p?.email || "",
            faculty: c.staff[id]?.faculty || "",
            dept: p?.department || dept[0],
            position: c.staff[id]?.position || "",
            role: p?.role || "employee",
            active: p && !p.available ? "no" : "yes",
          })}
        <section>
          {add}
          {search}
          <Table
            action={edit}
            rows={staff
              .filter((x) => match(x.email, x.name))
              .map((x) => ({
                id: x.id,
                name: x.name,
                email: x.email,
                dept: x.department,
                role: x.role,
                active: x.available,
                activeRows: load(x, rows).count,
                finished: load(x, rows).finished.length,
                lateList: load(x, rows).late,
              }))}
          />
        </section>
      </>
    );
  }
  const translated = (k: string) =>
    Object.fromEntries(
      ["az", "en", "ru"].map((l) => [
        l,
        k ? String(i18n.t(k, { lng: l })) : "",
      ]),
    );
  if (page === "departments") {
    const p = staff.find(
      (p) => p.department === id && p.role === "department_manager",
    );
    return (
      <>
        {id &&
          form(id, {
            ...translated(
              id === "new"
                ? ""
                : id === "dean:applied-math"
                  ? "mathOffice"
                  : id,
            ),
            type: id === "dean:applied-math" ? "faculty" : "dept",
            faculty: id === "dean:applied-math" ? names[0] : "",
            active: "yes",
            ...c.departments[id],
            manager: p?.id || "",
          })}
        <section>
          {add}
          <Table
            action={edit}
            rows={dept.map((k) => {
              const a = data.departments.find((x) => x.dept === k);
              return {
                id: k,
                dept: k,
                faculty:
                  c.departments[k]?.faculty ||
                  (k === "dean:applied-math" ? names[0] : ""),
                type: c.departments[k]?.type || "dept",
                manager: staff.find(
                  (x) => x.department === k && x.role === "department_manager",
                )?.name,
                active: c.departments[k]?.active || "yes",
                staff: a?.staff,
                activeRows: a?.activeRows,
                assignedCount: rows.filter(
                  (x) => unit(x) === k && x.assignedEmployeeId,
                ).length,
                lateList: a?.lateList,
                average: a?.average,
                routing: Object.values(c.routing)
                  .filter((x) => x.dept === k)
                  .map((x) => x.title)
                  .join(", "),
              };
            })}
          />
        </section>
        <section>
          <h2>{t("faculty")}</h2>
          {names.join(" · ")}
        </section>
      </>
    );
  }
  if (page === "routing")
    return (
      <>
        <section>
          <h2>{t("fallback")}</h2>
          <Table
            rows={categories.map((k) => ({
              category: k,
              dept: c.categories[k]?.dept || workflows[cat(k)].route,
              active: c.categories[k]?.active || "yes",
            }))}
          />
        </section>
        {id &&
          form(
            id,
            c.routing[id] || {
              title: "",
              category: "0",
              faculty: names[0],
              keyword: "",
              dept: dept[0],
              priority: "1",
              active: "yes",
            },
          )}
        <section>
          {add}
          <Table
            action={edit}
            rows={Object.entries(c.routing).map(([id, v]) => ({ id, ...v }))}
          />
          <h2>{t("simulate")}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                text = String(f.get("text")),
                faculty = String(f.get("faculty")),
                a = await analyzer.analyze(text),
                k = a.cat ?? 6,
                r = route(k, text, faculty, a.intent || "");
              result(
                [
                  t("c" + k),
                  t(r.dept || workflows[k].route),
                  r.rule || t("fallback"),
                  faculty,
                  ...Object.values(c.routing)
                    .filter((x) => x.title === r.rule)
                    .map(
                      (x) =>
                        t("why") +
                        " · " +
                        t("priority") +
                        " " +
                        x.priority +
                        " · " +
                        x.keyword,
                    ),
                  !employees.some(
                    (p) =>
                      p.department ===
                        (r.dept ||
                          (k === 0
                            ? "dean:applied-math"
                            : workflows[k].route)) && p.categories.includes(k),
                  ) ||
                  k === 6 ||
                  a.intent === "choose"
                    ? t("manual")
                    : t("category"),
                ].join(" · "),
              );
            }}
          >
            {field("faculty", "")}
            <textarea required name="text" aria-label={t("messageBody")} />
            <button>{t("simulate")}</button>
            <output>{sim}</output>
          </form>
        </section>
      </>
    );
  const deadline = page === "deadlines",
    k = cat(id),
    w = workflows[k];
  options.dept = ["", ...dept];
  return (
    <>
      <p>
        {t("future")} {t("notesOnly")}
      </p>
      {id &&
        form(
          id,
          deadline
            ? c.deadlines[id] || {
                hours: "48",
                warning: "12",
                active: id === "question" ? "no" : "yes",
              }
            : {
                ...translated(id === "question" ? "inquiry" : "c" + id),
                description: "",
                dept: "",
                active: "yes",
                fields: id === "question" ? "text" : w.required.join(", "),
                documents: "",
                ...(id === "question" ? { group: "yes" } : {}),
                ...c.categories[id],
              },
        )}
      <section>
        <Table
          rows={categories.map((key) => ({
            id: key,
            category: key,
            dept: c.categories[key]?.dept || workflows[cat(key)].route,
            active:
              (deadline ? c.deadlines[key] : c.categories[key])?.active ||
              (deadline && ["question", "2"].includes(key) ? "no" : "yes"),
            hours:
              key === "2"
                ? t("availability")
                : c.deadlines[key]?.hours || (key === "question" ? "—" : "48"),
            warning: key === "2" ? "—" : c.deadlines[key]?.warning || "12",
            type: key === "question" ? t("inquiry") : t("formalType"),
            SIMA: key === "0",
            group: key === "question" && c.categories.question?.group !== "no",
          }))}
          action={(r) => (deadline && r.id === "2" ? null : edit(r))}
        />
      </section>
    </>
  );
}
