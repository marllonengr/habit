import { createClient, type Session } from "@supabase/supabase-js";
import type { Transport } from "./store";
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const client =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
export function transport(session: Session): Transport {
  const user_id = session.user.id;
  const table = () => client!.from("habit_state");
  return {
    async read() {
      const { data, error } = await table()
        .select("revision,payload")
        .eq("user_id", user_id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async write(revision, payload) {
      const entry = { revision: revision + 1, payload };
      const query = revision
        ? table().update(entry).eq("user_id", user_id).eq("revision", revision)
        : table().insert({ ...entry, user_id });
      const { data, error } = await query.select("revision").maybeSingle();
      if (error && error.code !== "23505") throw error;
      return !!data;
    },
  };
}
