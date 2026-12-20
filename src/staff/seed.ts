import { requests, residenceTicket, type Ticket } from "../services/model";
import { application, demoProfile, routing } from "../services/university";
import {
  exclusive,
  persist,
  activity,
  record,
  evaluate,
} from "../shared/repository";
export async function seed(mode: string) {
  if (!import.meta.env.DEV) return;
  await exclusive(() => {
    const all = requests.list(),
      rows =
        mode === "seedLoad"
          ? all
          : all.filter((r) => !r.staffDemo || r.executiveDemo);
    if (mode !== "seedLoad") {
      const ids = all
        .filter((r) => r.staffDemo && !r.executiveDemo)
        .map((r) => r.id);
      localStorage.officeNotes = JSON.stringify(
        JSON.parse(localStorage.officeNotes || "[]").filter(
          (n: { requestId: string }) => !ids.includes(n.requestId),
        ),
      );
    }
    if (mode !== "seedRemove")
      for (let i = 1; i <= 51; i++) {
        const id = "LAB-" + String(i).padStart(3, "0");
        if (rows.some((r) => r.id === id)) continue;
        const time =
          Date.now() -
          (i === 38 ? 75 : i === 39 ? 43 : ((i * 3) % 36) + 1) * 3600000;
        const p = {
          ...demoProfile,
          studentId: "TEST-" + i,
          firstName: ["Ayan", "Cavid", "Günel", "Namiq", "Sevda"][i % 5],
          lastName: ["İmanlı", "Abbaslı", "Əhmədli"][i % 3],
          patronymic: "",
          email: "demo" + i + "@example.com",
        };
        let r: Ticket;
        if (i <= 37) {
          const text = [
            "Yataqxana aylıq neçə manatdır?",
            "Tələbə evində qalmaq neçəyədir?",
            "Yataqxananın aylıq qiyməti nə qədərdir?",
          ][i % 3];
          r = residenceTicket(
            { cat: 2, text, intent: "question", fields: {} },
            p,
            undefined,
            time,
            id,
            time,
          );
        } else if (i >= 46) {
          const d = {
            cat: 2,
            text: "Tələbə evində qalmaq istəyirəm.",
            intent: "placement" as const,
            fields: {
              residence: "Şəki",
              phone: "+994 50 000 00 00",
              reason: "Rayondan gəlmişəm.",
              previous: "no",
            },
          };
          r = residenceTicket(d, p, application(d, p, time), time, id, time);
          if (i < 50)
            r.history.push(
              { status: 11, time: time + 1000 },
              { status: 12, time: time + 2000 },
            );
          if (i === 49) {
            r.reservation = true;
            r.assignedEmployeeId = "leyla";
            r.history.push({ status: 13, time: time + 3000 });
            r.appointment = {
              at: new Date(
                new Date(Date.now() + 86400000).toISOString().slice(0, 10) +
                  "T11:00:00+04:00",
              ).getTime(),
              location: "DEMO A",
              documents: "—",
              instructions: "—",
              state: "s13",
              custom: true,
            };
          }
        } else {
          const cat = i <= 43 ? 0 : 1,
            fields = {
              subject: cat ? "" : "Riyazi analiz",
              topic: "Mübadilə proqramları",
              date: dateBefore(time),
            };
          const text = cat
            ? "Mübadilə proqramları barədə məlumat istəyirəm."
            : "Riyazi analiz imtahanıma yenidən baxılmasını xahiş edirəm.";
          const history = (
            [41, 42, 45].includes(i)
              ? [0, 1, 2, 4, 5]
              : [39, 40].includes(i)
                ? [0, 1, 2]
                : [0]
          ).map((status, j) => ({ time: time + j * 600000, status }));
          r = {
            cat,
            id,
            text,
            fields,
            history,
            profile: p,
            studentId: p.studentId,
            submittedAt: time,
            department: routing(cat, p),
            document: {
              ...application({ cat, fields, text }, p, time),
              draft: false,
            },
            assignedEmployeeId:
              history.length > 1 ? (cat ? "aysel" : "nigar") : null,
          };
          if (i === 40)
            r.messages = [
              {
                time: time + 1400000,
                text: "Müraciətimlə bağlı yenilik varmı?",
              },
            ];
          if (history.length === 5) {
            r.response = "Demo müraciətinizə baxıldı.";
            r.messages = [
              {
                time: time + 1800000,
                text: r.response,
                sender: cat ? "Aysel İbrahimova" : "Nigar Əliyeva",
                kind: "official",
              },
            ];
          }
        }
        r.staffDemo = true;
        r.internalId = crypto.randomUUID();
        r.status = r.history.at(-1)!.status;
        r.statusHistory = r.history;
        r.updatedAt = r.history.at(-1)!.time;
        rows.push(r);
      }
    persist(rows);
  });
  await evaluate();
}
function dateBefore(n: number) {
  return new Date(n - 86400000)
    .toISOString()
    .slice(0, 10)
    .split("-")
    .reverse()
    .join(".");
}
