// The command interpreter. No DOM in here: run() returns a list of output
// blocks for terminal.js to draw.

const HELP = [
  ["ls", "look around: list what's in this folder"],
  ["cd favorites", "go into a folder"],
  ["cd ..", "go back one folder"],
  ["cd ~", "go home"],
  ["cat welcome.txt", "read a file"],
  ["open links/github", "open a file or link"],
  ["tree", "see everything at once"],
  ["pwd", "show where you are"],
  ["whoami", "who are you?"],
  ["clear", "clean up the screen"],
  ["help", "show this list"],
];

const ALIASES = new Map([["dir", "ls"], ["type", "cat"]]);
const COMMANDS = ["help", "ls", "cd", "cat", "open", "pwd", "tree", "whoami", "clear"];

export function kindOf(node) {
  if (typeof node === "string" || Array.isArray(node)) return "file";
  return typeof node.url === "string" ? "link" : "dir";
}

const text = (value) => ({ type: "text", text: value });
const error = (value) => ({ type: "error", text: value });

// Where home pretends to be on disk, for pwd.
const HOME = "/Users/riley";

export function createShell(root) {
  let cwd = []; // folder names from home down to the current folder

  // Returns { node, path } or null. Names match regardless of capitals.
  function resolve(input) {
    // Accept the full paths that pwd prints.
    if (input === HOME || input.startsWith(`${HOME}/`)) input = `~${input.slice(HOME.length)}`;
    let path = /^[~/]/.test(input) ? [] : [...cwd];
    const nodeAt = (parts) => parts.reduce((node, name) => node[name], root);
    for (const part of input.replace(/^~/, "").split("/")) {
      if (part === "" || part === ".") continue;
      const node = nodeAt(path);
      if (kindOf(node) !== "dir") return null;
      if (part === "..") {
        path.pop();
        continue;
      }
      const names = Object.keys(node);
      const name = names.includes(part)
        ? part
        : names.find((n) => n.toLowerCase() === part.toLowerCase());
      if (name === undefined) return null;
      path.push(name);
    }
    const node = nodeAt(path);
    if (input.endsWith("/") && kindOf(node) !== "dir") return null;
    return { node, path };
  }

  const display = (path) => ["~", ...path].join("/");

  // The shortest way to refer to a path from the current folder.
  function relative(path) {
    const isParent = path.length === cwd.length - 1 && path.every((name, i) => cwd[i] === name);
    if (isParent) return "..";
    const inside = cwd.every((name, i) => path[i] === name) && path.length > cwd.length;
    return inside ? path.slice(cwd.length).join("/") : display(path);
  }

  const entry = (name, node, path) => ({ name, kind: kindOf(node), path, url: node.url });

  function children(node, path) {
    return Object.entries(node).map(([name, child]) => entry(name, child, [...path, name]));
  }

  function tree(node, path, depth) {
    return children(node, path).flatMap((item) => [
      { ...item, depth },
      ...(item.kind === "dir" ? tree(node[item.name], item.path, depth + 1) : []),
    ]);
  }

  const missing = (name) => error(`There's nothing called "${name}" here. Type ls to look around.`);

  function read(command, arg) {
    if (!arg) return [error(`Which file? For example: ${command} welcome.txt`)];
    const found = resolve(arg);
    if (!found) return [missing(arg)];
    const kind = kindOf(found.node);
    if (kind === "dir") return [error(`"${arg}" is a folder. Try: cd ${arg}`)];
    if (kind === "link") {
      return [{ type: "link", name: found.path.at(-1), url: found.node.url, open: command === "open" }];
    }
    if (Array.isArray(found.node)) return [{ type: "list", items: found.node }];
    return [text(found.node)];
  }

  const commands = {
    help: () => [{ type: "help", rows: HELP }],
    pwd: () => [text([HOME, ...cwd].join("/"))],
    whoami: () => [text("a welcome guest.")],
    clear: () => [{ type: "clear" }],
    tree: () => [{ type: "tree", items: tree(resolve(".").node, cwd, 0) }],
    cat: (arg) => read("cat", arg),
    open: (arg) => read("open", arg),
    ls(arg) {
      const found = resolve(arg || ".");
      if (!found) return [missing(arg)];
      const { node, path } = found;
      const items =
        kindOf(node) === "dir" ? children(node, path) : [entry(path.at(-1), node, path)];
      // Below home, offer a way back up for people who are clicking around.
      if (kindOf(node) === "dir" && path.length) {
        items.unshift({ name: "..", kind: "dir", path: path.slice(0, -1) });
      }
      return [items.length ? { type: "entries", items } : text("This folder is empty.")];
    },
    cd(arg) {
      const found = resolve(arg || "~");
      if (!found) return [missing(arg)];
      if (kindOf(found.node) !== "dir") {
        return [error(`"${arg}" is not a folder. Try: open ${arg}`)];
      }
      cwd = found.path;
      return [];
    },
  };

  function run(line) {
    const [word, ...rest] = line.trim().split(/\s+/);
    if (!word) return [];
    const lower = word.toLowerCase();
    const name = ALIASES.get(lower) ?? lower;
    // Options such as "ls -la" are accepted and ignored.
    const arg = rest.filter((part) => !part.startsWith("-")).join(" ");
    if (name === "cd.." && !arg) return commands.cd("..");
    if (COMMANDS.includes(name)) return commands[name](arg);

    const found = resolve(word);
    if (found) {
      const verb = kindOf(found.node) === "dir" ? "cd" : "open";
      return [error(`To get to "${word}", try: ${verb} ${word}`)];
    }
    return [error(`I don't know the command "${word}". Type help to see what you can do.`)];
  }

  // Tab completion: returns the completed line and the possible matches.
  function complete(line) {
    const [, head, partial] = line.match(/^(.*?)(\S*)$/);
    const command = head.trim().toLowerCase();
    let prefix = "";
    let fragment = partial;
    let options;
    if (!command) {
      options = COMMANDS.map((name) => ({ name, end: " " }));
    } else {
      prefix = partial.slice(0, partial.lastIndexOf("/") + 1);
      fragment = partial.slice(prefix.length);
      const found = resolve(prefix || ".");
      if (!found || kindOf(found.node) !== "dir") return { line, matches: [] };
      options = children(found.node, found.path)
        .filter((item) => command !== "cd" || item.kind === "dir")
        .map((item) => ({ name: item.name, end: item.kind === "dir" ? "/" : " " }));
    }
    const hits = options.filter((o) => o.name.toLowerCase().startsWith(fragment.toLowerCase()));
    if (!hits.length) return { line, matches: [] };
    let common = hits[0].name;
    for (const { name } of hits) {
      while (!name.startsWith(common)) common = common.slice(0, -1);
    }
    const word = hits.length === 1 ? common + hits[0].end : common || fragment;
    return { line: head + prefix + word, matches: hits.map((o) => o.name) };
  }

  // Like the zsh prompt: an arrow and the name of the current folder.
  const prompt = () => `➜  ${cwd.at(-1) ?? "~"}`;

  return { run, complete, relative, prompt };
}
