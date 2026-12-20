// Records when each list in lists/ was last edited, in lists/edited.json, which
// the phone view shows at the top of each note. Run with: npm run dates
// (npm run dev also does it whenever a list is saved.)
// A date only moves when the list's contents change.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const folder = new URL("../lists/", import.meta.url);
const record = new URL("edited.json", folder);

// Returns the up-to-date record without writing it.
export function datedLists() {
  const before = existsSync(record) ? JSON.parse(readFileSync(record, "utf8")) : {};
  const after = {};
  for (const name of readdirSync(folder).filter((n) => n.endsWith(".txt")).sort()) {
    const file = new URL(name, folder);
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 12);
    after[name] = before[name]?.hash === hash ? before[name] : { edited: statSync(file).mtime.toISOString(), hash };
  }
  return after;
}

export function stampLists() {
  const text = `${JSON.stringify(datedLists(), null, 2)}\n`;
  if (!existsSync(record) || readFileSync(record, "utf8") !== text) writeFileSync(record, text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) stampLists();
