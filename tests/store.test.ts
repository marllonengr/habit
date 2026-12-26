import "fake-indexeddb/auto";
import test from "node:test";
import assert from "node:assert/strict";
import {
  load,
  save,
  sync,
  Conflict,
  type Transport,
  type Remote,
} from "../src/store";
import { C, type State } from "../src/model";
function server() {
  let data: Remote | null = null;
  const t: Transport = {
    read: async () => structuredClone(data),
    write: async (revision, payload) => {
      if ((data?.revision || 0) !== revision) return false;
      data = { revision: revision + 1, payload: structuredClone(payload) };
      return true;
    },
  };
  return t;
}
async function record(k: string, n: number, min?: number) {
  const l = await load(k);
  return save(k, l.token, {
    type: "record",
    id: l.data.items[n].id,
    day: C.today(),
    value: min ? { min } : {},
  });
}
test("dois dispositivos offline, reconexão e repetição sem duplicar", async () => {
  const t = server();
  await sync("a", t);
  await sync("b", t);
  await record("a", 0, 25);
  await record("b", 1);
  await sync("a", t);
  await sync("b", t);
  const copy = await sync("a", t);
  assert.equal(C.summary(copy.data, C.today()).n, 2);
  assert.equal((await sync("b", t)).revision, 3);
  assert.equal((await load("local")).data.rev, 0);
});
test("conflito explícito preserva a outra versão", async () => {
  const t = server();
  await sync("c", t);
  await sync("d", t);
  await record("c", 0, 10);
  await record("d", 0, 20);
  await sync("c", t);
  await assert.rejects(sync("d", t), Conflict);
  const d = await sync("d", t, {
    remote: (await t.read())!,
    useLocal: true,
    token: (await load("d")).token,
  });
  assert.equal(C.list(d.previous!, C.today())[0].record?.min, 10);
  assert.equal(C.list(d.data, C.today())[0].record?.min, 20);
});
test("resposta interrompida, revisão obsoleta e edição durante envio", async () => {
  const t = server();
  await sync("e", t);
  const first = await record("e", 0);
  const value = await sync("e", {
    ...t,
    write: async (r, s) => {
      await record("e", 1);
      return t.write(r, s);
    },
  });
  assert.ok(value.dirty);
  await assert.rejects(save("e", first.token, { type: "reset" }));
  await assert.rejects(
    sync("e", {
      ...t,
      write: async (r, s) => {
        await t.write(r, s);
        throw Error("offline");
      },
    }),
  );
  assert.equal(C.summary((await sync("e", t)).data, C.today()).n, 2);
});
test("importação 1.0.3, restauração e isolamento por perfil", async () => {
  const l = await load("old"),
    old: State = C.initial("2025-12-01");
  old.items[0].id = "abc-123";
  old.logs = { "2025-12-01": { "abc-123": { min: 45 } } };
  const saved = await save("old", l.token, {
    type: "import",
    json: JSON.stringify(old),
  });
  assert.deepEqual(saved.previous, l.data);
  assert.equal(C.stats(saved.data, old.start, old.start).sum.min, 45);
  await assert.rejects(
    save("old", saved.token, { type: "import", json: "{}" }),
  );
  assert.equal((await load("old")).token, saved.token);
  assert.notEqual((await load("different")).data.items[0].id, "abc-123");
});
