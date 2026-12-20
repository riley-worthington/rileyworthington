// Sorts every list in notes/ alphabetically. Run with: npm run sort
// Capitals and a leading "The" are ignored, and numbers sort by value.
// fun_facts.txt and welcome.txt are left as they were written.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
const key = (line) => line.replace(/^the /i, "");

// Takes a file's text and returns it sorted, one item per line.
export function sortList(text) {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  lines.sort((a, b) => collator.compare(key(a), key(b)));
  return lines.map((line) => `${line}\n`).join("");
}

// Only touch files when run directly, not when a test imports sortList.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = new URL("../notes/", import.meta.url);
  for (const name of readdirSync(folder).filter((n) => n.endsWith(".txt") && n !== "fun_facts.txt" && n !== "welcome.txt")) {
    const file = new URL(name, folder);
    const before = readFileSync(file, "utf8");
    const after = sortList(before);
    if (after !== before) writeFileSync(file, after);
    console.log(`${name}: ${after === before ? "already sorted" : "sorted"}`);
  }
}
