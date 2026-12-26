import C from "../src/core.js";
import test from "node:test";
import assert from "node:assert/strict";
const k = "2026-12-25",
  sat = C.add(k, 1),
  mon = C.add(k, 3);
const init = () => C.initial(k);
const record = (s, i, value = {}, day = k) =>
  C.change(s, { type: "record", day, id: s.items[i].id, value }, day);
test("calendário local e segunda-feira", () => {
  assert.equal(C.add("2024-02-28", 1), "2024-02-29");
  assert.equal(C.add("2026-12-31", 1), "2027-01-01");
  assert.equal(C.week(k), "2026-12-21");
  assert.equal(C.add("2026-03-08", 1), "2026-03-09");
});
test("recorrências padrão e IDs", () => {
  let s = init();
  assert.equal(new Set(s.items.map((x) => x.id)).size, 4);
  assert.deepEqual(
    [k, sat, C.add(k, 2), mon].map((d) => C.list(s, d).map((x) => x.icon)),
    [
      ["bolt", "book"],
      ["bolt", "book", "run"],
      ["bolt", "book", "run"],
      ["bolt", "book", "scale"],
    ],
  );
});
test("virada, sequência e desmarcação", () => {
  let s = record(record(init(), 0), 1);
  assert.equal(C.summary(s, k).pct, 100);
  assert.equal(C.summary(s, sat).n, 0);
  assert.equal(C.streak(s, sat), 1);
  assert.equal(C.streak(s, mon), 0);
  assert.equal(C.summary(record(s, 1, null), k).pct, 50);
});
test("pontual e alteração sem apagar o passado", () => {
  let s = init(),
    data = { ...s.items[0].versions[0], once: sat, days: [] };
  s = C.change(s, { type: "save", data }, k);
  assert.equal(C.list(s, sat).length, 4);
  assert.equal(C.list(s, mon).length, 3);
  s = C.change(
    s,
    { type: "save", id: s.items[0].id, data: { ...data, name: "Teste" } },
    sat,
  );
  assert.equal(C.list(s, k)[0].name, "Exercícios físicos");
  assert.equal(C.list(s, sat)[0].name, "Teste");
});
test("ordenação e exclusão preservam registro", () => {
  let s = record(init(), 0),
    id = s.items[0].id;
  s = C.change(s, { type: "move", step: 1, id }, k);
  assert.equal(s.items[1].id, id);
  s = C.change(s, { type: "delete", id }, k);
  assert.equal(C.summary(s, k).n, 1);
  assert.equal(C.list(s, sat).length, 2);
});
test("totais e peso", () => {
  let s = record(
    record(
      record(record(init(), 0, { min: 12 }), 1, { pág: 25 }),
      2,
      { km: 3.2, min: 20 },
      sat,
    ),
    3,
    { kg: 75.6 },
    mon,
  );
  let r = C.stats(s, k, mon);
  assert.deepEqual(r.sum, { min: 12, pág: 25, km: 3.2, run: 20, runs: 1 });
  assert.deepEqual(r.weight, [[mon, 75.6]]);
  assert.equal(r.pct, 36);
});
test("dados inválidos e controle de ações", () => {
  let s = init();
  assert.throws(() => record(s, 1, { pág: 1.2 }));
  assert.throws(() => record(s, 2));
  assert.throws(() => C.change(s, { type: "eval" }));
  for (let x of [
    { schema: 2 },
    { items: [s.items[0], s.items[0]] },
    { start: "2026-02-30" },
    { logs: { oops: {} } },
  ])
    assert.throws(() =>
      C.change(s, { type: "import", json: JSON.stringify({ ...s, ...x }) }),
    );
});
test("restauração e redefinição", () => {
  let s = record(init(), 0),
    reset = C.change(s, { type: "reset" }, k);
  assert.equal(C.summary(reset, k).n, 0);
  assert.equal(
    C.summary(
      C.change(reset, { type: "import", json: JSON.stringify(s) }, k),
      k,
    ).n,
    1,
  );
});
