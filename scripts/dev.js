// Local server that updates the browser when a file is saved. Run with: npm run dev
// To open it from a phone on the same Wi-Fi: HOST=0.0.0.0 npm run dev
// The reload script is added to pages as they're served, so it never reaches the live site.
import { createServer } from "node:http";
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { stampLists } from "./stamp-lists.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.env.PORT) || 3000;
// Only this computer can connect unless HOST says otherwise.
const host = process.env.HOST || "127.0.0.1";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

// Runs in the browser. CSS is swapped in place; anything else reloads the page.
// It also reloads on reconnect, in case files changed while the server was down.
const client = `<script>
(() => {
  const events = new EventSource("/__reload");
  let dropped = false;
  events.onerror = () => { dropped = true; };
  events.onopen = () => { if (dropped) location.reload(); };
  events.onmessage = ({ data }) => {
    if (data !== "css") return location.reload();
    for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
      const url = new URL(link.href);
      url.searchParams.set("v", Date.now());
      link.href = url;
    }
  };
})();
</script>
`;

const browsers = new Set();

const server = createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (path === "/__reload") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store" });
      res.write("retry: 500\n\n");
      browsers.add(res);
      res.on("close", () => browsers.delete(res));
      return;
    }
    if (path.endsWith("/")) path += "index.html";
    const file = join(root, path);
    if (!file.startsWith(root)) throw new Error("outside the site");
    // .git and the like stay private, which matters when the network can connect.
    if (file.slice(root.length).split(sep).some((part) => part.startsWith("."))) throw new Error("hidden");
    let body = await readFile(file);
    const type = extname(file).toLowerCase();
    if (type === ".html") body = body.toString().replace("</body>", () => `${client}</body>`);
    res.writeHead(200, {
      "Content-Type": types[type] ?? "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
});

// One save can fire several events, so wait for them to settle.
let timer;
let onlyCss = true;
watch(root, { recursive: true }, (_event, name) => {
  if (!name || name.split(sep).some((part) => part.startsWith(".") || part === "node_modules")) return;
  if (!types[extname(name).toLowerCase()]) return;
  if (name.startsWith(`notes${sep}`) && name.endsWith(".txt")) {
    // A list can be missing for a moment while an editor saves it.
    try { stampLists(); } catch (error) { console.error(error.message); }
  }
  onlyCss &&= name.endsWith(".css");
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const res of browsers) res.write(`data: ${onlyCss ? "css" : "reload"}\n\n`);
    onlyCss = true;
  }, 50);
});

server.listen(port, host, () => {
  console.log(`http://localhost:${port} (reloads on save)`);
  if (host !== "0.0.0.0") return;
  for (const { family, internal, address } of Object.values(networkInterfaces()).flat()) {
    if (family === "IPv4" && !internal) console.log(`On your phone: http://${address}:${port}`);
  }
});
