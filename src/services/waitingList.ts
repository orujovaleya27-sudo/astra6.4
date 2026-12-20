import type { Ticket } from "./model";
import type { Appointment } from "./workflows";
import { placement, closed } from "./workflows";
// Only explicitly requested events change state. No ranking or timers.
export const waitingList = {
  advance(
    r: Ticket,
    status: number,
    at: number,
    appointment?: Appointment,
  ): Ticket {
    const current = r.history.at(-1)!;
    if (current.status === status) return r;
    const transitions: Record<number, number[]> = {
      10: [11],
      11: [12, 13],
      12: [13],
      13: [14],
      14: [15],
      15: [16],
      16: [23],
      23: [17],
      17: [24],
      24: [18],
      18: [19],
      20: [11],
    };
    if (
      !placement(r) ||
      closed(r) ||
      at < current.time ||
      at > Date.now() ||
      (!transitions[current.status]?.includes(status) &&
        ![20, 22].includes(status))
    )
      throw Error("Invalid residence event");
    if ([13, 15].includes(status) && !appointment)
      throw Error("Appointment required");
    const history = [...r.history, { status, time: at }];
    return {
      ...r,
      status,
      appointment,
      history,
      statusHistory: history,
      updatedAt: at,
      read: false,
      notice:
        current.status === 12 && status === 13
          ? "vacancy"
          : ([17, 19, 20, 24].includes(status) ? "n" : "s") + status,
    };
  },
  offer(r: Ticket, appointment: Appointment, at = Date.now()) {
    if (r.history.at(-1)?.status === 13) return r;
    if (r.history.at(-1)?.status !== 12) throw Error("Not waiting");
    return this.advance(r, 13, at, appointment);
  },
};
