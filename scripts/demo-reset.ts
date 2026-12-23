import { rmSync } from "node:fs";
// Next.js remembers catalogue lookups on disk, so those copies have to go as well.
for (const p of [".data/db", ".data/db.ready", ".data/media", ".next/cache/fetch-cache", ".next/dev/cache/fetch-cache"]) rmSync(p, { recursive: true, force: true });
console.log("Demo data cleared. It is rebuilt the next time the app starts.");
