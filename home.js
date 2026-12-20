// The phone version of the computer, laid out like a notes app: rows that open
// folders, and text files that open as notes. The open one is kept in the address (#/favorites/books.txt),
// so the phone's back gesture closes it.

const formatDate = (iso) => new Date(iso).toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" });

const isDir = (node) => typeof node === "object" && !Array.isArray(node) && !node.url;

// Line drawings on a 24 by 24 grid, colored by the stylesheet.
const ICONS = {
  back: "M15 5l-7 7 7 7",
  chevron: "M9 5l7 7-7 7",
  external: "M7 17L17 7M8 7h9v9",
};

function drawing(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "line-icon");
  svg.setAttribute("aria-hidden", "true");
  svg.appendChild(document.createElementNS(ns, "path")).setAttribute("d", ICONS[name]);
  return svg;
}

export default function showHome(root, files, { element, externalLink, listItem, dates }) {
  // Set once something has been opened from here, so "back" can use history.
  let navigated = false;

  function row(name, node, path) {
    const link = node.url
      ? externalLink(node.url, "")
      : Object.assign(element("a"), { href: `#/${path}` });
    link.className = "row";
    const label = element("span", "row-label");
    label.append(element("span", isDir(node) ? "" : "row-title", name));
    const edited = dates[name]?.edited;
    // Short, like the dates in the Notes app's list.
    if (edited) label.append(element("span", "row-date", new Date(edited).toLocaleDateString("en-US", { dateStyle: "short" })));
    link.append(label);
    if (isDir(node)) link.append(drawing("chevron"));
    else if (node.url) link.append(drawing("external"));
    return link;
  }

  function render() {
    const names = location.hash.startsWith("#/") ? location.hash.slice(2).split("/") : [];
    let node = files;
    const found = [];
    for (const name of names) {
      if (!isDir(node) || !Object.hasOwn(node, name)) break;
      node = node[name];
      found.push(name);
    }

    root.replaceChildren();
    if (found.length) {
      const bar = root.appendChild(element("div", "home-bar"));
      const back = bar.appendChild(element("button", "back"));
      back.type = "button";
      back.setAttribute("aria-label", "Back");
      back.append(drawing("back"));
      back.addEventListener("click", () => {
        if (navigated) history.back();
        else location.replace(`#/${found.slice(0, -1).join("/")}`);
      });
    }
    const edited = dates[found.at(-1)]?.edited;
    if (edited) root.appendChild(element("p", "date", formatDate(edited)));
    root.appendChild(element("h2", isDir(node) ? "folder-title" : "", found.at(-1) ?? "Notes"));

    if (isDir(node)) {
      // Everything in the folder except other folders.
      const count = Object.values(node).filter((child) => !isDir(child)).length;
      root.appendChild(element("p", "count", `${count} ${count === 1 ? "note" : "notes"}`));
      const rows = root.appendChild(element("div", "rows"));
      for (const [name, child] of Object.entries(node)) {
        rows.appendChild(row(name, child, [...found, name].join("/")));
      }
    } else if (Array.isArray(node)) {
      const list = root.appendChild(element("ul", "list"));
      for (const item of node) list.appendChild(listItem(item));
    } else {
      root.appendChild(element("p", "", node));
    }
    root.scrollTop = 0;
  }

  addEventListener("hashchange", () => {
    navigated = true;
    render();
  });
  render();
}
