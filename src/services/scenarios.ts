import { exclusive } from "../shared/repository";
import { requests, residenceTicket, last, type Ticket } from "./model";
import { application, demoProfile } from "./university";
import { waitingList } from "./waitingList";

const scenarios = [10, 12, 13, 14, 15, 19, 11, 16, 23, 17, 24, 18, 20, 21, 22];
function example(stage: number): Ticket {
  const now = Date.now(),
    start = now - 30 * 3600000;
  const draft = {
    cat: 2,
    intent: "placement" as const,
    text: "Tələbə evində qalmaq istəyirəm.",
    fields: {
      residence: "Goranboy rayonu",
      phone: "+994 50 000 00 00",
      reason: "Rayondan gəlmişəm.",
      previous: "no",
    },
  };
  let item = residenceTicket(
    draft,
    demoProfile,
    application(draft, demoProfile, start),
    start,
    "UF-DEMO-" + stage,
    start,
  );
  item.scenario = true;
  const steps =
    stage >= 20 && stage <= 22
      ? [11, stage]
      : [
          11,
          ...([12, 13].includes(stage) ? [12] : []),
          13,
          14,
          15,
          16,
          23,
          17,
          24,
          18,
          19,
        ];
  for (const status of steps) {
    if (last(item).status === stage) break;
    const at = last(item).time + 3600000;
    const appointment = {
      at: Date.parse(
        new Date(now + 86400000).toISOString().slice(0, 10) +
          (status === 15 ? "T15:00:00+04:00" : "T10:00:00+04:00"),
      ),
      location: "demoVenue",
      documents: "unspecified",
      instructions: "reviewMeeting",
      state: "s" + status,
    };
    if (status === 21) {
      item = {
        ...item,
        history: [...item.history, { status, time: at }],
        status,
        notice: "s21",
      };
      break;
    }
    item =
      status === 13 && last(item).status === 12
        ? waitingList.offer(item, appointment, at)
        : waitingList.advance(
            item,
            status,
            at,
            [13, 15].includes(status) ? appointment : undefined,
          );
  }
  return item;
}
export function loadScenarios() {
  return exclusive(() => {
    const command = new URLSearchParams(location.search).get("residenceDemo");
    const rows = requests.list();
    if (command === "reset") requests.save(rows.filter((r) => !r.scenario));
    if (command === "load") {
      const examples = scenarios
        .map(example)
        .filter((x) => !rows.some((r) => r.id === x.id));
      requests.save([...examples, ...rows]);
    }
    history.replaceState(null, "", "/requests");
  });
}
