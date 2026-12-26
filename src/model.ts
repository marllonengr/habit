import core from "./core.js";
export type RecordData = Record<string, number>;
export type Habit = {
  name: string;
  days: number[];
  color: number;
  icon: string;
  fields: string[];
  once: string;
};
export type Row = Habit & { from: string; id: string; record?: RecordData };
export type State = {
  schema: number;
  rev: number;
  start: string;
  accent: number;
  compact: boolean;
  items: { id: string; end?: string; versions: (Habit & { from: string })[] }[];
  logs: Record<string, Record<string, RecordData>>;
};
export type Action =
  | { type: "save"; data: Habit; id?: string }
  | { type: "record"; day: string; id: string; value: RecordData | null }
  | { type: "delete"; id: string }
  | { type: "move"; id: string; step: number }
  | { type: "prefs"; accent: number; compact: boolean }
  | { type: "reset" }
  | { type: "import"; json: string };
export const C = core as unknown as {
  key: (d: Date) => string;
  today: () => string;
  date: (k: string) => Date;
  add: (k: string, n: number) => string;
  week: (k: string) => string;
  palette: string[];
  units: string[];
  icons: string[];
  initial: (k?: string) => State;
  validate: (s: unknown) => State;
  change: (s: State, a: Action, k?: string) => State;
  list: (s: State, k: string, all?: boolean) => Row[];
  summary: (
    s: State,
    k: string,
  ) => { rows: Row[]; n: number; total: number; pct: number };
  streak: (s: State, k: string) => number;
  stats: (
    s: State,
    a: string,
    b: string,
  ) => {
    n: number;
    total: number;
    pct: number;
    weight: [string, number][];
    sum: Record<string, number>;
  };
};
export function download(data: State, label = "Habit") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  a.download = label + "-" + C.today() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
