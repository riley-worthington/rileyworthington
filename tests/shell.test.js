import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import loadFiles, { parseList } from "../filesystem.js";
import { createShell, kindOf } from "../shell.js";

const fixture = {
  "welcome.txt": "hello",
  music: { "artists.txt": ["A", "B"], deep: { "x.txt": "x" } },
  movies: {},
  links: { github: { url: "https://example.com/" } },
};
const shell = () => createShell(fixture);
const errorOf = (blocks) => (assert.equal(blocks[0].type, "error"), blocks[0].text);

test("moving around: nested, .., ~, /, cd.., capitals", () => {
  const s = shell();
  for (const [command, prompt] of [
    ["cd music/deep", "➜  deep"],
    ["cd ..", "➜  music"],
    ["cd..", "➜  ~"],
    ["cd ..", "➜  ~"],
    ["CD Music", "➜  music"],
    ["cd ~/links", "➜  links"],
    ["cd /music", "➜  music"],
    ["cd", "➜  ~"],
  ]) {
    assert.deepEqual(s.run(command), [], command);
    assert.equal(s.prompt(), prompt, command);
  }
});

test("bad paths are explained and don't move you", () => {
  const s = shell();
  for (const command of ["cd nope", "cd constructor", "cd __proto__", "cat welcome.txt/", "ls nope", "cat welcome.txt/x"]) {
    assert.match(errorOf(s.run(command)), /nothing called/, command);
  }
  assert.match(errorOf(s.run("cd welcome.txt")), /not a folder/);
  assert.match(errorOf(s.run("cat music")), /Try: cd music/);
  assert.match(errorOf(s.run("cat")), /Which file/);
  assert.match(errorOf(s.run("music")), /try: cd music/);
  assert.match(errorOf(s.run("dance")), /Type help/);
  assert.match(errorOf(s.run("constructor")), /Type help/);
  assert.equal(s.prompt(), "➜  ~");
});

test("ls, dir, options and empty folders", () => {
  const s = shell();
  const [listing] = s.run("ls -la");
  assert.deepEqual(listing.items.map((i) => [i.name, i.kind]), [
    ["welcome.txt", "file"], ["music", "dir"], ["movies", "dir"], ["links", "dir"],
  ]);
  assert.deepEqual(s.run("dir"), [listing]);
  assert.equal(s.run("ls welcome.txt")[0].items.length, 1);
});

test("reading files and links", () => {
  const s = shell();
  assert.deepEqual(s.run("cat welcome.txt"), [{ type: "text", text: "hello" }]);
  assert.deepEqual(s.run("type music/artists.txt"), [{ type: "list", items: ["A", "B"] }]);
  assert.equal(s.run("open links/github")[0].open, true);
  assert.equal(s.run("cat links/github")[0].open, false);
  assert.equal(s.run("open welcome.txt")[0].text, "hello");
});

test("other commands", () => {
  const s = shell();
  assert.equal(s.run("help")[0].type, "help");
  assert.equal(s.run("pwd")[0].text, "/Users/riley");
  s.run("cd /Users/riley/music");
  assert.equal(s.run("pwd")[0].text, "/Users/riley/music");
  s.run("cd /Users/riley");
  assert.match(s.run("whoami")[0].text, /guest/);
  assert.deepEqual(s.run("clear"), [{ type: "clear" }]);
  assert.deepEqual(s.run("   "), []);
  s.run("cd music");
  assert.deepEqual(s.run("tree")[0].items.map((i) => [i.name, i.depth]), [
    ["artists.txt", 0], ["deep", 0], ["x.txt", 1],
  ]);
});

test("folders below home list ../ to go back up", () => {
  const s = shell();
  const names = (command) => s.run(command)[0].items.map((i) => i.name);
  assert.ok(!names("ls").includes(".."));
  assert.equal(names("ls music")[0], "..");
  assert.deepEqual(names("ls movies"), [".."]);
  s.run("cd music/deep");
  const [up] = s.run("ls")[0].items;
  assert.deepEqual([up.name, up.path, s.relative(up.path)], ["..", ["music"], ".."]);
});

test("relative paths work from wherever you are", () => {
  const s = shell();
  assert.equal(s.relative(["music", "artists.txt"]), "music/artists.txt");
  s.run("cd music");
  assert.equal(s.relative(["music", "artists.txt"]), "artists.txt");
  assert.equal(s.relative(["links"]), "~/links");
  assert.equal(s.relative(["music"]), "~/music");
  assert.equal(s.relative([]), "..");
});

test("tab completion", () => {
  const s = shell();
  const line = (value) => s.complete(value).line;
  assert.equal(line("he"), "help ");
  assert.equal(line("cd mu"), "cd music/");
  assert.equal(line("cd MU"), "cd music/");
  assert.equal(line("cat music/a"), "cat music/artists.txt ");
  assert.equal(line("cat wel"), "cat welcome.txt ");
  assert.equal(line("cd wel"), "cd wel");
  assert.equal(line("cat nope/a"), "cat nope/a");
  assert.deepEqual(s.complete("cd m").matches, ["music", "movies"]);
  assert.equal(line("cd m"), "cd m");
});

const readSiteFile = async (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("lists are one item per line", () => {
  assert.deepEqual(parseList("A\r\n\n  B b  \nC\n"), ["A", "B b", "C"]);
  assert.deepEqual(parseList(""), []);
});

test("a list that can't be read doesn't break the rest", async () => {
  const files = await loadFiles(async (path) => {
    if (path.endsWith("books.txt")) throw new Error("gone");
    return "X";
  });
  assert.match(files.favorites["books.txt"][0], /couldn't load/);
  assert.deepEqual(files.favorites["artists.txt"], ["X"]);
});

test("the real file system is valid and every list loads", async () => {
  const check = (folder) => {
    for (const [name, node] of Object.entries(folder)) {
      assert.doesNotMatch(name, /[\s/]/);
      if (kindOf(node) === "dir") check(node);
      if (Array.isArray(node)) assert.doesNotMatch(node.join(), /couldn't load/, name);
    }
  };
  check(await loadFiles(readSiteFile));
});
