/* the code table: reads every file index.html loads, puts them together in their order and measures them.
   a build from before α1.3.1c, all in one file, is taken apart instead. node table.mjs <index.html> <folder for app.js and app.css> */
import fs from "node:fs";
import path from "node:path";
import * as acorn from "acorn";
const [file, out] = process.argv.slice(2);
const html = fs.readFileSync(file, "utf8");
const cut = (tag) => [...html.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]).join("\n");
const files = (re) => [...html.matchAll(re)].map((m) => fs.readFileSync(path.join(path.dirname(file), m[1]), "utf8"));
const scripts = files(/<script src="([^"?]+)/g),
  sheets = files(/<link rel="stylesheet" href="([^"?]+)/g);
const js = scripts.length ? `"use strict";\n${cut("script")}\n${scripts.map((t) => t.replace('"use strict";', "")).join("\n")}` : cut("script").replace(/^\n+/, ""),
  sign = /\n\/\* this file's own sign[^\n]*\n:root \{\n  --in-[\w-]+: "[^"]+";\n\}\n/g,
  css = sheets.length ? sheets.join("\n").replace(sign, "") : cut("style");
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
console.log('style="" in the markup:', ((scripts.length ? html + js : html).match(/style="/g) || []).length);
