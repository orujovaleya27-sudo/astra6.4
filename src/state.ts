import { createContext, useContext } from "react";
import type { Draft, Ticket, User } from "./services/model";
interface State {
  user: User | null;
  sign: (u: User | null) => void;
  draft: Draft;
  update: (d: Draft) => void;
  rows: Ticket[];
  save: (r: Ticket[]) => Promise<boolean>;
}
export const Context = createContext<State>(null!);
export const usePortal = () => useContext(Context);
