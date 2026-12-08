// Copies the creature rules (src/05d_crcore.js) into the game-action Edge Function, between its markers,
// so the website and the server always run the same code. Run: node tools/sync-core.mjs
import { readFileSync, writeFileSync } from "node:fs";
const core = readFileSync(new URL("../src/05d_crcore.js", import.meta.url), "utf8").trim();
const fnPath = new URL("../supabase/functions/game-action/index.ts", import.meta.url);
const fn = readFileSync(fnPath, "utf8");
const A = "// ==== BEGIN CREATURE CORE", B = "// ==== END CREATURE CORE ====";
const i = fn.indexOf(A), j = fn.indexOf(B);
if (i < 0 || j < 0) throw new Error("markers not found in index.ts");
const head = fn.slice(0, fn.indexOf("\n", i) + 1);
writeFileSync(fnPath, head + core + "\n" + fn.slice(j));
console.log("creature core synced into game-action/index.ts");
