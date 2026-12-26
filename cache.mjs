import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/index.html",
  "/manifest.webmanifest",
  ...readdirSync("dist")
    .filter((x) => x.endsWith(".png"))
    .map((x) => "/" + x),
  ...readdirSync("dist/assets").map((x) => "/assets/" + x),
];
const hash = createHash("sha256");
const sw = readFileSync("worker.js", "utf8");
hash.update(sw);
for (const f of files) hash.update(readFileSync("dist" + f));
writeFileSync(
  "dist/sw.js",
  'const version="habit-' +
    hash.digest("hex").slice(0, 16) +
    '",files=' +
    JSON.stringify(files) +
    ";\n" +
    sw,
);
