import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Inbox,
  MessageSquare,
  UserCheck,
  Forward,
  CalendarDays,
  AlarmClock,
  AlertTriangle,
  Layers,
} from "lucide-react";
import { day, useOffice, notices } from "./context";
import { date } from "../services/dates";
const kinds = [
  "newTicket",
  "message",
  "assign",
  "forward",
  "meetings",
  "overdue",
  "escalated",
  "bulk",
  "system",
];
const labels = [
  "categoryNew",
  "categoryMessage",
  "categoryAssign",
  "categoryForward",
  "categoryMeeting",
  "categoryLate",
  "categoryEscalation",
  "batchLabel",
  "categorySystem",
];
const icons = [
  Inbox,
  MessageSquare,
  UserCheck,
  Forward,
  CalendarDays,
  AlarmClock,
  AlertTriangle,
  Layers,
  Bell,
];
function category(k: string) {
  return k === "newTicket"
    ? 0
    : /message|studentReply|official|requestInfo/.test(k)
      ? 1
      : /assign|claim/.test(k)
        ? 2
        : k === "forward"
          ? 3
          : /schedule|Meeting|Invite|held|absent|meetingConfirmed/.test(k)
            ? 4
            : k === "overdue"
              ? 5
              : /escalated|ack/.test(k)
                ? 6
                : /bulk|group/.test(k)
                  ? 7
                  : 8;
}
export function Notifications({ list }: { list: ReturnType<typeof notices> }) {
  const { t, act, seen } = useOffice(),
    [filter, set] = useState(""),
    [limit, more] = useState(15);
  const unread = list.filter((n) => !seen.includes(n.id)),
    matches = list.filter(
      (n) => !filter || kinds[category(n.label)] === filter,
    );
  const today = day(Date.now()),
    yesterday = day(Date.now() - 86400000);
  return (
    <section className="box">
      <div className="tools">
        <select
          aria-label={t("notifications")}
          value={filter}
          onChange={(e) => {
            set(e.target.value);
            more(15);
          }}
        >
          <option value="">{t("all")}</option>
          {kinds.map((k, i) => (
            <option key={k} value={k}>
              {t(labels[i])}
            </option>
          ))}
        </select>
        <button
          disabled={!unread.length}
          onClick={() =>
            act({ kind: "seen", id: "", ids: unread.map((n) => n.id) })
          }
        >
          {t("read")} · {unread.length}
        </button>
      </div>
      {!matches.length && <p>{t("noRows")}</p>}
      {["todayLabel", "yesterday", "earlier"].map((key, i) => {
        const items = matches
          .slice(0, limit)
          .filter(
            (n) =>
              (day(n.time) >= today ? 0 : day(n.time) === yesterday ? 1 : 2) ===
              i,
          );
        return items.length ? (
          <div key={key}>
            <h3>{t(key)}</h3>
            {items.map((n) => {
              const k = category(n.label),
                Icon = icons[k];
              return (
                <Link
                  className={
                    "item line " + (!seen.includes(n.id) ? "fresh" : "")
                  }
                  key={n.id}
                  to={n.link}
                  onClick={() => act({ kind: "seen", id: "", ids: [n.id] })}
                >
                  <Icon color={k === 5 || k === 6 ? "#af2929" : "#22598f"} />
                  <span>
                    {n.label === "bulkDone"
                      ? n.ref + " " + t(n.label)
                      : t(n.label) + " · " + n.ref}
                  </span>
                  <small>{date(n.time)}</small>
                </Link>
              );
            })}
          </div>
        ) : null;
      })}
      {limit < matches.length && (
        <button onClick={() => more(limit + 15)}>{t("moreRows")}</button>
      )}
    </section>
  );
}
