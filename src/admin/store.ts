import {live,remote,invoke,logout,refresh} from "../shared/remote";
import { guard } from "./access";
import { policy, type Fields } from "../shared/policy";
import {
  destination,
  exclusive,
  record,
  activity,
  persist,
  evaluate,
} from "../shared/repository";
import { last, requests, type Ticket } from "../services/model";
import { demoProfile } from "../services/university";
import { closed, placement, workflows } from "../services/workflows";
import {
  people,
  syncPeople,
  housing,
  dean,
  eligible,
  staffById,
  forwardOptions,
} from "../staff/people";
import { inventory, scheduleOf } from "../staff/actions";
import { faculties } from "../services/academics";
export const categories = ["0", "1", "2", "question", "3", "4", "5", "6"];
export const cat = (k: string) => (k === "question" ? 2 : +k);
export const units = () => [
  ...new Set([
    dean,
    "p0",
    ...workflows.map((w) => w.route).filter((x) => x !== "dean"),
    ...Object.keys(policy().departments),
  ]),
];
export const unit = (r: Ticket) =>
  units().includes(destination(r)) ? destination(r) : "dean";
export function privateData() {
  guard("requests");
  return {
    config: policy(),
    staff: people,
    rows: requests
      .list()
      .map((r) => ({
        ...r,
        messages: r.messages?.map((m) => ({
          text: "",
          time: m.time,
          sender: m.sender,
        })),
        document: undefined,
        formalApplicationSnapshot: undefined,
        feedback: undefined,
        attachments: undefined,
        file: undefined,
        fields: {},
        text: "",
      })),
  };
}
function check(v: unknown, key = "invalidAdmin"): asserts v {
  if (!v) throw Error(key);
}
const safe = (v: Fields) =>
  Object.entries(v)
    .filter(
      ([k]) =>
        ![
          "email",
          "name",
          "first",
          "surname",
          "reason",
          "description",
          "keyword",
        ].includes(k),
    )
    .map(([k, x]) => k + "=" + x)
    .join(" · ");
export async function change(
  page: string,
  id: string,
  v: Fields,
  reason: string,
) {
  if (live) {
    await invoke("admin", {page,id,v,why:reason});
    if (page === "staff") {
      const saved = remote.config?.staff[id];
      if (!saved || saved.id !== id || saved.email !== v.email.trim().toLowerCase()
          || saved.department !== v.dept || saved.role !== v.role
          || saved.name !== v.first.trim()+" "+v.surname.trim()
          || saved.available !== (v.active === "yes")
          || saved.position !== v.position || saved.faculty !== v.faculty)
        throw Error("staff_save_failed");
    }
    return;
  }
  const actor = guard("settings");
  await exclusive(() => {
    check(guard("settings") === actor && reason.trim().length >= 3);
    const c = policy(),
      rows = requests.list(),
      open = rows.filter((r) => !closed(r));
    const active = (d: string) =>
      units().includes(d) && c.departments[d]?.active !== "no";
    check(!["__proto__", "constructor", "prototype"].includes(id));
    let before = "",
      after = safe(v),
      write = false;
    syncPeople();
    if (page === "demo") {
      if (id === "load") {
        check(import.meta.env.DEV);
        fixtures(rows);
      } else {
        check(id === "remove");
        for (let i = rows.length - 1; i >= 0; i--)
          if (rows[i].executiveDemo) rows.splice(i, 1);
      }
      write = true;
    } else if (page === "requests") {
      const r = rows.find((x) => x.id === id);
      check(
        r && !closed(r) && String(r.version || 0) === v.version,
        "conflict",
      );
      const prev = last(r).status;
      before = destination(r) + " · " + (r.assignedEmployeeId || "—");
      if (v.action === "assign") {
        const p = staffById(v.owner);
        check(p && eligible(p, r) && p.id !== r.assignedEmployeeId);
        r.assignedEmployeeId = p.id;
        if (prev === 0 || prev === 10)
          r.history.push({ status: prev + 1, time: Date.now() });
      } else {
        check(
          v.action === "forward" &&
            active(v.dept) &&
            forwardOptions(r).includes(v.dept) &&
            !scheduleOf(r).some((m) => !m.cancelled && m.at > Date.now()),
        );
        r.department =
          v.dept === dean
            ? { key: "dean", faculty: demoProfile.faculty }
            : { key: v.dept, faculty: "" };
        r.departmentId = v.dept;
        r.assignedEmployeeId = null;
        r.acknowledgedAt = undefined;
        r.history.push({ status: 1, time: Date.now(), department: v.dept });
      }
      record(r, {
        ...activity(
          r,
          v.action,
          "system",
          prev,
          v.owner || v.dept,
          "staffUpdate",
        ),
        actorId: actor.id,
      });
      write = true;
    } else if (page === "staff") {
      const old = staffById(id),
        email = v.email.trim().toLowerCase();
      check(
        (import.meta.env.MODE==='demo' ? /^[^@\s]+@example\.com$/ : /^[^@\s]+@[^@\s]+\.[^@\s]+$/).test(email) &&
          !people.some((p) => p.id !== id && p.email === email) &&
          active(v.dept) &&
          v.first.trim() &&
          v.surname.trim() &&
          ["employee", "department_manager"].includes(v.role),
      );
      const available = v.active === "yes";
      if (
        old &&
        (!available || old.department !== v.dept || v.role !== old.role) &&
        old.role === "department_manager" &&
        open.some((r) => destination(r) === old.department)
      )
        check(
          people.some(
            (p) =>
              p.id !== old.id &&
              p.available &&
              p.role === "department_manager" &&
              p.department === old.department,
          ),
          "orphan",
        );
      if (old && (!available || old.department !== v.dept))
        check(
          ![...Object.values(c.categories), ...Object.values(c.routing)].some(
            (x) => x.dept === old.department && x.active === "yes",
          ) ||
            people.some(
              (p) =>
                p.id !== old.id &&
                p.available &&
                p.department === old.department,
            ),
          "orphan",
        );
      check(
        !open.some(
          (r) =>
            (r.assignedEmployeeId === id ||
              scheduleOf(r).some(
                (m) => m.owner === id && !m.cancelled && m.at > Date.now(),
              )) &&
            (!available || destination(r) !== v.dept),
        ),
        "orphan",
      );
      before = old ? [old.department, old.role, old.available].join(" · ") : "";
      c.staff[id] = {
        id,
        name: v.first.trim() + " " + v.surname.trim(),
        email,
        department: v.dept,
        faculty: v.faculty,
        position: v.position,
        role: v.role as "employee" | "department_manager",
        available,
        categories:
          old?.department === v.dept ? old.categories : [0, 1, 2, 3, 4, 5, 6],
      };
    } else if (page === "departments") {
      check(v.az.trim() && v.en.trim() && v.ru.trim());
      if (v.active === "no")
        check(
          !open.some((r) => destination(r) === id) &&
            !Object.values({ ...c.categories, ...c.routing }).some(
              (x) => x.dept === id && x.active === "yes",
            ) &&
            !workflows.some((w) => w.route === id) &&
            id !== dean,
          "orphan",
        );
      if (v.manager && v.active === "yes") {
        const m = staffById(v.manager);
        check(m?.department === id && m.available);
        for (const p of people.filter(
          (p) =>
            p.department === id &&
            (p.role === "department_manager" || p.id === m.id),
        ))
          c.staff[p.id] = {
            ...p,
            role: p.id === m.id ? "department_manager" : "employee",
          };
      }
      before = safe(c.departments[id] || {});
      c.departments[id] = v;
    } else if (page === "students") {
      check(Object.hasOwn(c.students,id)||rows.some((r) => r.studentId === id));
      before = c.students[id] || "yes";
      c.students[id] = v.active;
    } else if (page === "routing" || page === "categories") {
      const key = page === "routing" ? v.category : id;
      if (page === "categories") {
        const mandatory =
          key === "question" ? ["text"] : workflows[cat(key)].required;
        const configured = (v.fields || "").split(",").map((x) => x.trim());
        check(
          mandatory.every((x) => configured.includes(x)) &&
            configured.every(
              (x) =>
                mandatory.includes(x) ||
                (cat(key) !== 2 && ["subject", "date", "topic"].includes(x)),
            ),
        );
      }
      check(
        categories.includes(key) &&
          ((!v.dept && page === "categories") || active(v.dept)),
      );
      if (v.dept && v.active === "yes") {
        check(key !== "2" || v.dept === housing);
        check(
          v.dept !== dean || (key === "0" && v.faculty === demoProfile.faculty),
        );
        check(
          people.some(
            (p) =>
              p.available &&
              p.department === v.dept &&
              p.categories.includes(cat(key)),
          ),
        );
      }
      if (page === "routing") {
        check(Number.isInteger(+v.priority) && v.title.trim());
        for (const [k, x] of Object.entries(c.routing))
          if (
            k !== id &&
            x.active === "yes" &&
            v.active === "yes" &&
            +x.priority === +v.priority &&
            x.category === key &&
            (!x.faculty || !v.faculty || x.faculty === v.faculty)
          )
            throw Error("conflict");
      }
      before = safe(c[page][id] || {});
      c[page][id] = v;
    } else if (page === "deadlines") {
      check(
        categories.includes(id) &&
          id !== "2" &&
          +v.hours >= 1 &&
          +v.hours <= 8760 &&
          +v.warning >= 0 &&
          +v.warning <= +v.hours,
      );
      before = safe(c.deadlines[id] || {});
      c.deadlines[id] = v;
    } else if (page === "ai-insights") {
      check(["newState", "consider", "acted", "archived"].includes(v.state));
      before = c.states[id] || "newState";
      c.states[id] = v.state;
    } else if (["settings", "dormitory", "escalations"].includes(page)) {
      const keys =
        page === "settings"
          ? ["university", "language", "limit", "notify"]
          : page === "escalations"
            ? ["escalate"]
            : ["capacity", "validity"];
      if (page === "dormitory") {
        const p = inventory(rows);
        check(
          Number.isInteger(+v.capacity) &&
            +v.capacity >= p.occupied + p.pending &&
            +v.validity >= 1 &&
            +v.validity <= 720,
          "noCapacity",
        );
      }
      if (page === "settings")
        check(+v.limit > 0 && ["az", "en", "ru"].includes(v.language));
      for (const k of keys) {
        before += k + "=" + (c.settings[k] || "—") + " ";
        c.settings[k] = v[k];
      }
    } else throw Error("denied");
    c.log.unshift({
      page,
      id,
      time: Date.now(),
      actor: actor.email,
      before,
      after,
      reason: reason.trim().slice(0, 250),
    });
    const prior = localStorage.ufPolicy;
    localStorage.ufPolicy = JSON.stringify(c);
    try {
      if (write) persist(rows);
    } catch (e) {
      if (prior) localStorage.ufPolicy = prior;
      else localStorage.removeItem("ufPolicy");
      throw e;
    }
    syncPeople();
  });
  await evaluate();
}
function fixtures(rows: Ticket[]) {
  const now = Date.now(),
    hour = 3600000;
  for (let i = 0; i < 240; i++) {
    const id = "UNI-DEMO-" + String(i + 1).padStart(3, "0");
    if (rows.some((r) => r.id === id)) continue;
    const bulk = i < 37,
      home = i >= 37 && i < 51,
      category = bulk || home ? 2 : [0, 1, 6, 0, 1, 6, 0][i % 7];
    const profile = {
      ...demoProfile,
      studentId: "UNI-" + i,
      firstName: ["Ayan", "Cavid", "Nərmin", "Rauf"][i % 4],
      lastName: ["Əliyeva", "Quliyev", "Həsənova", "Məmmədov"][i % 4],
      patronymic: "",
      email: "student" + i + "@example.com",
    };
    if (category !== 0) {
      const f = faculties[i % faculties.length];
      profile.faculty = f.name;
      profile.specialization = f.subjects[0];
    }
    const d = category === 0 ? dean : workflows[category].route;
    const person = people.find(
      (p) =>
        p.department === d && p.available && p.categories.includes(category),
    );
    const start =
      now - (bulk ? 96 + i : 8 + ((i * 53) % 90) * 24 + (i % 6)) * hour;
    const finish = !!person && (bulk || (!home && i % 4 !== 0)),
      owner = person && (finish || i % 3 !== 0) ? person : undefined;
    const end = bulk
      ? now - 48 * hour
      : Math.min(now - 3600000, start + (5 + (i % 60)) * hour);
    const r: Ticket = {
      id,
      internalId: id,
      executiveDemo: true,
      staffDemo: true,
      cat: category,
      studentId: profile.studentId,
      profile,
      submittedAt: start,
      assignedEmployeeId: owner?.id,
      department: {
        key: d === dean ? "dean" : d,
        faculty: d === dean ? profile.faculty : "",
      },
      fields:
        category === 0 ? { subject: "Riyazi analiz", date: "01.01.2026" } : {},
      intent: bulk ? "question" : home ? "placement" : undefined,
      text: bulk
        ? "Yataqxananın aylıq qiyməti nə qədərdir?"
        : home
          ? "Tələbə evində qalmaq istəyirəm."
          : category === 0
            ? "Apellyasiya qaydaları"
            : category === 1
              ? "Mübadilə proqramları"
              : "Sənədlərin təqdim edilməsi",
      history: [{ status: home ? 10 : 0, time: start, department: d }],
      deadline: category === 2 ? undefined : start + 48 * hour,
    };
    if (owner)
      r.history.push({
        status: home ? 11 : 1,
        time: start + hour,
        department: d,
      });
    if (home && owner)
      r.history.push({ status: 12, time: start + 2 * hour, department: d });
    if (finish && owner) {
      r.response = bulk ? "75 AZN · DEMO" : "DEMO · UniFlow";
      r.messages = [
        {
          time: end - hour,
          text: r.response,
          kind: "official",
          sender: owner.name,
          department: d,
        },
      ];
      r.history.push(
        { status: 4, time: end - hour, department: d },
        { status: 5, time: end, department: d },
      );
      record(r, {
        ...activity(r, "official", owner, 1, undefined, undefined, end - hour),
        batch: bulk ? "UNI-DEMO-BATCH" : undefined,
        count: bulk ? 37 : undefined,
        next: 4,
      });
      if (i % 3 !== 0)
        r.feedback = {
          rating: [4, 5, 3, 4, 5, 2, 4, 5, 1][Math.floor(i / 2) % 9],
          text: "",
        };
    } else if (!home && i % 8 === 0)
      r.messages = [{ time: start + 3 * hour, text: "Müraciətimin statusu?" }];
    if (owner && home && i === 40)
      r.scheduled = [
        {
          kind: "docReview",
          owner: owner.id,
          location: "DEMO A",
          at: Date.parse(
            new Date(now + 86400000).toISOString().slice(0, 10) +
              "T14:00:00+04:00",
          ),
          documents: "—",
          instructions: "—",
          phase: "planned",
        },
      ];
    if (
      r.deadline &&
      !finish &&
      r.deadline < now &&
      policy().settings.escalate !== "no"
    ) {
      r.escalatedAt = r.deadline;
      record(
        r,
        activity(
          r,
          "escalated",
          "system",
          last(r).status,
          undefined,
          undefined,
          r.deadline,
        ),
      );
    }
    r.updatedAt = Math.max(r.escalatedAt || 0, last(r).time);
    r.status = last(r).status;
    rows.push(r);
  }
}
