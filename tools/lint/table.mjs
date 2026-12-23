/* the code table: takes index.html apart and measures it. node table.mjs <index.html> <folder for app.js and app.css> */
import fs from "node:fs";
import * as acorn from "acorn";
const [file, out] = process.argv.slice(2);
const html = fs.readFileSync(file, "utf8");
const cut = (tag) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]).join("\n");
const js = cut("script").replace(/^\n+/, ""),
  css = cut("style");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(`${out}/app.js`, js);
fs.writeFileSync(`${out}/app.css`, css);
const comments = [];
const tree = acorn.parse(js, { ecmaVersion: "latest", locations: true, onComment: comments });
const lines = js.split("\n"),
  fns = [],
  perLine = new Map(),
  commentEnds = new Set(comments.map((c) => c.loc.end.line));
const isFn = (n) => /Function/.test(n.type);
function walk(n, parent, name) {
  if (!n || typeof n.type !== "string") return;
  if (isFn(n)) {
    const id = (n.id && n.id.name) || name || "(unnamed)";
    fns.push({ id, len: n.loc.end.line - n.loc.start.line + 1, line: n.loc.start.line, top: n.type === "FunctionDeclaration" });
  }
  if (/Statement$|^VariableDeclaration$/.test(n.type) && n.type !== "BlockStatement" && parent) {
    const oneLineCallback = parent.type === "BlockStatement" && parent.loc.start.line === parent.loc.end.line;
    const inHead = /^For/.test(parent.type) && parent.body !== n;
    const branch = parent.type === "IfStatement" || (/^For|^While/.test(parent.type) && parent.body === n);
    if (!oneLineCallback && !inHead && !branch) perLine.set(n.loc.start.line, (perLine.get(n.loc.start.line) || 0) + 1);
  }
  for (const k in n) {
    const v = n[k];
    const nm = n.type === "VariableDeclarator" && n.id.name;
    if (Array.isArray(v)) v.forEach((x) => walk(x, n, nm));
    else if (v && typeof v.type === "string") walk(v, n, nm);
  }
}
walk(tree, null, "");
const long = lines.map((l, i) => [i + 1, l.length]).filter((x) => x[1] > 140);
const bare = fns.filter((f) => f.top && !commentEnds.has(f.line - 1)).map((f) => `${f.id}:${f.line}`);
fns.sort((a, b) => b.len - a.len);
console.log("script lines", lines.length, "| style lines", css.split("\n").length, "| functions", fns.length);
console.log("lines with more than one statement:", [...perLine].filter((x) => x[1] > 1).map((x) => x[0]).join(" ") || "none");
console.log("lines over 140:", long.map((x) => x.join(":")).join(" ") || "none");
console.log("functions over 80 lines:", fns.filter((f) => f.len > 80).map((f) => `${f.id} ${f.len}`).join(", ") || "none");
console.log("longest:", fns.slice(0, 5).map((f) => `${f.id} ${f.len}`).join(", "));
console.log("named functions with no line above them:", bare.join(" ") || "none");
console.log('style="" in the markup:', (html.match(/style="/g) || []).length);
