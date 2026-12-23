import { rmSync } from "node:fs";
for (const p of [".data/db", ".data/db.ready", ".data/media"]) rmSync(p, { recursive: true, force: true });
console.log("Demo data cleared. It is rebuilt the next time the app starts.");
