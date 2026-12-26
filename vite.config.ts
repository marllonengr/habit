import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ mode }) => {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
    loadEnv(mode, process.cwd());
  if (
    (url || key) &&
    (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) ||
      !/^sb_publishable_[\w-]+$/.test(key))
  )
    throw Error(
      "Informe apenas URL Supabase e chave publicável sb_publishable_.",
    );
  return {
    plugins: [react()],
    build: { target: "safari16" },
    server: { host: "localhost", strictPort: true },
  };
});
