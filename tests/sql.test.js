import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import C from "../src/core.js";
test("PostgreSQL: convites, RLS, revisões e validação", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role authenticated; create role anon;create schema auth;
 create table auth.users(id uuid primary key,email text,raw_app_meta_data jsonb);
 create function auth.uid() returns uuid language sql as $$ select current_setting('app.uid')::uuid $$;
 create function auth.jwt() returns jsonb language sql as $$ select current_setting('app.jwt')::jsonb $$;
 grant usage on schema auth to authenticated;`);
    for (const f of ["202612260001_habit", "202612260002_invites"])
      await db.exec(readFileSync("supabase/migrations/" + f + ".sql", "utf8"));
    const a = crypto.randomUUID(),
      b = crypto.randomUUID();
    await assert.rejects(
      db.exec(
        `insert into auth.users values ('${a}','other@example.test',null)`,
      ),
    );
    await db.exec(`insert into habit_private.invites values('a@example.test'),('b@example.test');
 insert into auth.users values ('${a}','a@example.test',null),('${b}','b@example.test',null);
 set role anon;`);
    await assert.rejects(db.exec("select * from public.habit_state"));
    await db.exec(
      `reset role;set role authenticated;set app.uid='${a}';set app.jwt='{"app_metadata":{"habit_access":true}}'`,
    );
    await assert.rejects(db.exec("select * from habit_private.invites"));
    const insert = (id, payload) =>
      db.query(
        "insert into public.habit_state(user_id,payload) values ($1,$2)",
        [id, JSON.stringify(payload)],
      );
    await assert.rejects(insert(b, C.initial()));
    await assert.rejects(insert(a, {}));
    await insert(a, C.initial());
    await assert.rejects(db.exec("update public.habit_state set revision=5"));
    await db.exec("update public.habit_state set revision=2");
    await db.exec(`set app.uid='${b}'`);
    assert.equal(
      (await db.query("select * from public.habit_state")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("update public.habit_state set revision=3 returning *"))
        .rows.length,
      0,
    );
    await db.exec(`set app.jwt='{}'`);
    await assert.rejects(insert(b, C.initial()));
  } finally {
    await db.close();
  }
});
