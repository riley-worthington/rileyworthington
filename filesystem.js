// Everything on the "computer".
//
// To change the welcome note or the lists of favorites, edit the files in
// notes/ (lists are one item per line). This file only says which folders and files exist.
//
//   { ... }          a folder
//   [ "a", "b" ]     a file containing a list
//   "some text"      a plain text file
//   { url: "..." }   a link
//
// Names can't contain spaces.

// One item per line; blank lines are ignored.
export const parseList = (text) =>
  text.split("\n").map((line) => line.trim()).filter(Boolean);

// readText(path) resolves to the contents of a text file in this site.
export default async function loadFiles(readText) {
  const list = async (path) => {
    try {
      return parseList(await readText(path));
    } catch {
      // One missing file shouldn't take down the whole computer.
      return ["(couldn't load this list)"];
    }
  };
  const welcome = await readText("notes/welcome.txt").then(
    (text) => text.trim(),
    () => "(couldn't load this note)",
  );
  const [artists, books, movies, shows, funFacts] = await Promise.all(
    ["artists", "books", "movies", "shows", "fun_facts"].map((name) => list(`notes/${name}.txt`)),
  );

  return {
    "welcome.txt": welcome,
    "fun_facts.txt": funFacts,
    favorites: {
      "artists.txt": artists,
      "books.txt": books,
      "movies.txt": movies,
      "shows.txt": shows,
      "songs.m3u": { url: "https://open.spotify.com/playlist/59nbzmDjbLeYLhTWModbsd" },
    },
    links: {
      resume: { url: "/riley_worthington.pdf" },
      linkedin: { url: "https://www.linkedin.com/in/riley-worthington/" },
      github: { url: "https://github.com/riley-worthington" },
    },
  };
}
