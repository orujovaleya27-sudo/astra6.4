import type { Ticket } from "../services/model";
export type Role = "employee" | "department_manager";
export interface Employee {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  categories: number[];
  available: boolean;
}
export interface Activity {
  batch?: string;
  count?: number;
  id: string;
  requestId: string;
  actorId: string;
  role: Role | "system" | "student";
  department: string;
  action: string;
  previous: number;
  next: number;
  time: number;
  target?: string;
  visible?: string;
}
export type InternalNote = Activity & { body: string };
export type Schedule = {
  phase?:
    | "planned"
    | "meetingConfirmed"
    | "held"
    | "postponed"
    | "cancelled"
    | "absent";
  at: number;
  kind: string;
  location: string;
  instructions: string;
  documents: string;
  owner: string;
  cancelled?: boolean;
};
export interface Operations {
  semanticTopic?: "fee" | "who" | "start" | "skip";
  warningHours?: number;
  executiveDemo?: boolean;
  staffDemo?: boolean;
  version?: number;
  events?: Activity[];
  escalatedAt?: number;
  acknowledgedAt?: number;
  reservation?: boolean;
  invitations?: {
    state:
      | "pendingInvite"
      | "acceptedInvite"
      | "declinedInvite"
      | "expiredInvite"
      | "cancelledInvite";
    sent: number;
    until: number;
    changed?: number;
  }[];
  healthConfirmed?: boolean;
  feedback?: { rating: number; text: string };

  scheduled?: Schedule[];
  outcome?: string;
  groupRemoved?: boolean;
  resumeStage?: number;
}
export type Message = {
  department?: string;
  time: number;
  text: string;
  file?: Ticket["file"];
  kind?: "official" | "requestInfo" | "message" | "outcome";
  sender?: string;
};
export const created = (r: Ticket) => r.submittedAt ?? r.history[0].time;
