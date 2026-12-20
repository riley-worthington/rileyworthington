// Draws the terminal and turns typing, clicks and button presses into commands.
import loadFiles from "./filesystem.js";
import { createShell } from "./shell.js";
import showHome from "./home.js";
import showLock from "./lock.js";

const files = await loadFiles(async (path) => {
  const response = await fetch(new URL(path, import.meta.url));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.text();
});
const shell = createShell(files);
// When each list was last edited. Notes go without a date if this is missing.
const dates = await fetch(new URL("notes/edited.json", import.meta.url))
  .then((response) => response.json())
  .catch(() => ({}));
const screen = document.querySelector(".screen");
const output = document.querySelector("#output");
const form = document.querySelector(".prompt");
const input = document.querySelector("#command");
const promptLabel = document.querySelector("#prompt-label");

const history = [];
let historyIndex = 0;
const hasMouse = matchMedia("(pointer: fine)").matches;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function externalLink(url, label) {
  const link = element("a", "entry", label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener";
  return link;
}

// A line from a list. Any https:// address in it becomes a link.
function listItem(text) {
  const item = element("li");
  // Splitting on a captured group puts the addresses at the odd positions.
  text.split(/(https?:\/\/\S*[^\s.,;:!?)])/).forEach((part, i) => {
    item.append(i % 2 ? externalLink(part, part.replace(/^https?:\/\//, "")) : part);
  });
  return item;
}

// A clickable folder, file or link in a listing.
function entryElement(item) {
  const label = item.kind === "dir" ? `${item.name}/` : item.name;
  if (item.kind === "link") {
    const link = externalLink(item.url, `${label} ↗`);
    // The link opens by itself; this only shows the matching command.
    link.addEventListener("click", () => execute([`open ${shell.relative(item.path)}`]));
    return link;
  }
  const button = element("button", "entry", label);
  button.type = "button";
  button.addEventListener("click", () => {
    // Worked out at click time, because the visitor may have moved since.
    const target = shell.relative(item.path);
    // Listing again afterwards puts the next thing to click within reach.
    execute([item.kind === "dir" ? `cd ${target}` : `cat ${target}`, "ls"]);
  });
  return button;
}

function render(block) {
  switch (block.type) {
    case "entries": {
      const list = element("ul", "entries");
      for (const item of block.items) {
        list.appendChild(element("li")).appendChild(entryElement(item));
      }
      return list;
    }
    case "tree": {
      const list = element("ul", "tree");
      for (const item of block.items) {
        const row = list.appendChild(element("li"));
        row.style.paddingLeft = `${item.depth * 2}ch`;
        row.appendChild(entryElement(item));
      }
      return list;
    }
    case "list": {
      const list = element("ul", "list");
      for (const item of block.items) list.appendChild(listItem(item));
      return list;
    }
    case "help": {
      const list = element("dl", "help");
      for (const [command, meaning] of block.rows) {
        list.append(element("dt", "", command), element("dd", "", meaning));
      }
      return list;
    }
    case "link": {
      const line = element("p");
      line.appendChild(externalLink(block.url, `Visit ${block.name} ↗`));
      return line;
    }
    default:
      return element("p", block.type, block.text);
  }
}

function print(content, className) {
  return output.appendChild(element("p", className, content));
}

// Runs commands as if they had been typed, showing each one.
function execute(lines, { typed = false } = {}) {
  let first;
  for (const line of lines) {
    const echo = print(`${shell.prompt()} ${line}`, "echo");
    first ??= echo;
    for (const block of shell.run(line)) {
      if (block.type === "clear") {
        output.replaceChildren();
        first = undefined;
        continue;
      }
      output.appendChild(render(block));
      if (typed && block.open) window.open(block.url, "_blank", "noopener");
    }
  }
  promptLabel.textContent = shell.prompt();
  // Show the start of long output; short output just ends up at the bottom.
  screen.scrollTop = first ? first.offsetTop - 8 : 0;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const line = input.value.trim();
  input.value = "";
  if (line) history.push(line);
  historyIndex = history.length;
  execute([line], { typed: true });
});

input.addEventListener("keydown", (event) => {
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const step = event.key === "ArrowUp" ? -1 : 1;
    historyIndex = Math.min(history.length, Math.max(0, historyIndex + step));
    input.value = history[historyIndex] ?? "";
  } else if (event.key === "Tab" && !event.shiftKey && input.value) {
    // Only take over Tab when there is something to complete, so keyboard
    // users can still move around the page.
    const { line, matches } = shell.complete(input.value);
    if (!matches.length) return;
    event.preventDefault();
    if (line === input.value && matches.length > 1) {
      print(matches.join("   "));
      screen.scrollTop = screen.scrollHeight;
    }
    input.value = line;
  }
});

// A fresh screen in the home folder: how the terminal starts.
function home() {
  output.replaceChildren();
  shell.run("cd ~");
  for (const block of shell.run("ls")) output.appendChild(render(block));
  promptLabel.textContent = shell.prompt();
  screen.scrollTop = 0;
}

for (const button of document.querySelectorAll("[data-run]")) {
  button.addEventListener("click", () => execute([button.dataset.run]));
}

// Clicking empty space on the screen puts the cursor in the command line.
screen.addEventListener("click", (event) => {
  if (hasMouse && !event.target.closest("a, button") && getSelection().isCollapsed) {
    input.focus({ preventScroll: true });
  }
});

home();
showHome(document.querySelector(".home"), files, { element, externalLink, listItem, dates });

const enter = document.querySelector("#enter");
const pane = document.querySelector(".window");

// Milliseconds each progress bar segment takes to load: slow, then fast.
const LOAD_TIMES = [0, 240, 240, 220, 200, 180, 120, 60, 60, 60];

function boot(segments, index = 0) {
  if (index === segments.length) return showTerminal();
  setTimeout(() => {
    segments[index].className = "done";
    boot(segments, index + 1);
  }, LOAD_TIMES[index]);
}

function showTerminal() {
  pane.classList.remove("locked", "booting");
  // Not on touch screens, where this would pop up the keyboard.
  if (hasMouse) input.focus({ preventScroll: true });
}

function start() {
  // No boot animation for people who prefer less motion.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return showTerminal();
  pane.classList.replace("locked", "booting");
  boot(document.querySelectorAll(".progress span"));
}
// Desktop has the button, then the loading bar. Phones have the lock screen,
// which opens straight away.
enter.addEventListener("click", start);
showLock(document.querySelector(".lock"), showTerminal);
// So that pressing the Enter key works right away.
if (hasMouse) enter.focus({ preventScroll: true });
