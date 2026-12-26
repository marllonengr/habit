import { openDB } from "idb";
import { C, type State, type Action } from "./model";
export type Local = {
  data: State;
  base?: State;
  revision: number;
  dirty: boolean;
  token: string;
  previous?: State;
};
export type Remote = { revision: number; payload: State };
export interface Transport {
  read: () => Promise<Remote | null>;
  write: (revision: number, data: State) => Promise<boolean>;
}
const openStorage = () =>
  openDB("habit-web", 1, {
    upgrade(db) {
      db.createObjectStore("accounts");
    },
  });
let db: ReturnType<typeof openStorage> | undefined;
async function atomic(key: string, fn: (v: Local) => Local) {
  const database = await (db ??= openStorage());
  const tx = database.transaction("accounts", "readwrite");
  const old: Local = await tx.store.get(key);
  if (old) C.validate(old.data);
  const current = old || {
    data: C.initial(),
    revision: 0,
    dirty: false,
    token: crypto.randomUUID(),
  };
  const result = fn(current);
  if (result !== old) await tx.store.put(result, key);
  await tx.done;
  return result;
}
export const load = (key: string) => atomic(key, (s) => s);
function check(s: Local, token: string) {
  if (s.token !== token)
    throw Error("Os dados mudaram. Confira o painel e repita a ação.");
}
export const save = (key: string, token: string, a: Action) =>
  atomic(key, (s) => {
    check(s, token);
    return {
      ...s,
      data: C.change(s.data, a),
      dirty: true,
      token: crypto.randomUUID(),
      previous: ["import", "reset"].includes(a.type) ? s.data : s.previous,
    };
  });
// A ordem das chaves do JSONB pode mudar durante o transporte.
function canonical(x: unknown): string {
  if (Array.isArray(x)) return "[" + x.map(canonical).join(",") + "]";
  if (x && typeof x === "object")
    return (
      "{" +
      Object.entries(x)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([k, v]) => JSON.stringify(k) + ":" + canonical(v))
        .join(",") +
      "}"
    );
  return String(JSON.stringify(x));
}
const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
export class Conflict extends Error {
  constructor(public remote: Remote) {
    super("Alterações incompatíveis nos dois dispositivos.");
  }
}
export function merge(base: State | undefined, l: State, r: Remote): State {
  const other = r.payload;
  if (same(l, other)) return l;
  if (!base) throw new Conflict(r);
  function choose<T>(b: T, a: T, c: T) {
    if (same(a, b)) return c;
    if (same(b, c) || same(a, c)) return a;
    throw new Conflict(r);
  }
  const out: State = {
    ...l,
    rev: Math.max(l.rev, other.rev) + 1,
    start: choose(base.start, l.start, other.start),
    items: choose(base.items, l.items, other.items),
    accent: choose(base.accent, l.accent, other.accent),
    compact: choose(base.compact, l.compact, other.compact),
    logs: {},
  };
  const keys = (...objects: object[]) =>
    new Set(objects.flatMap((o) => Object.keys(o)));
  for (const d of keys(base.logs, l.logs, other.logs)) {
    const [b, a, c] = [base, l, other].map((s) => s.logs[d] || {});
    for (const id of keys(b, a, c)) {
      const record = choose(b[id], a[id], c[id]);
      if (record) (out.logs[d] ??= {})[id] = record;
    }
  }
  try {
    return C.validate(out);
  } catch {
    throw new Conflict(r);
  }
}
// CAS no banco e no IndexedDB. Uma resposta atrasada nunca substitui uma edição mais recente.
export async function sync(
  key: string,
  t: Transport,
  decision?: { remote: Remote; useLocal: boolean; token: string },
) {
  const local = await load(key);
  const remote = await t.read();
  if (remote) C.validate(remote.payload);
  if (!remote && local.revision)
    throw Error(
      "Registro remoto ausente. Exporte uma cópia antes de continuar.",
    );
  let data = local.data,
    rev = remote?.revision ?? 0,
    previous = local.previous;
  if (decision) {
    check(local, decision.token);
    if (remote && !same(remote, decision.remote)) throw new Conflict(remote);
    previous = decision.useLocal ? decision.remote.payload : data;
    data = decision.useLocal ? data : decision.remote.payload;
  } else if (remote) {
    if (!local.dirty) data = remote.payload;
    else if (rev !== local.revision) data = merge(local.base, data, remote);
  }
  if (!remote || !same(data, remote.payload)) {
    if (!(await t.write(rev, data)))
      throw Error("Atualização simultânea. Tentando novamente em breve.");
    rev++;
  } else if (!local.dirty && local.revision === rev && same(local.data, data))
    return local;
  return atomic(key, (s) => {
    if (s.token !== local.token) {
      if (s.revision >= rev || !same(data, local.data)) return s;
      return { ...s, base: data, revision: rev, dirty: true };
    }
    return {
      data,
      base: data,
      revision: rev,
      dirty: false,
      previous,
      token: crypto.randomUUID(),
    };
  });
}
