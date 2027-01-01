#!/bin/sh
# the linters and the code table on every file ../../index.html loads. a second path is measured the same way, to compare.
cd "$(dirname "$0")" || exit 1
for f in ../../index.html "$@"; do
  o="out/$(echo "$f" | tr -c 'a-zA-Z0-9\n' _)"
  echo "== $f"
  node table.mjs "$f" "$o"
  d=$(dirname "$f"); if [ -d "$d/js" ]; then npx prettier --config .prettierrc --check "$d/js/*.js" "$d/css/*.css"; else npx prettier --config .prettierrc --check "$o/app.js" "$o/app.css"; fi 2>&1 | tail -3
  npx eslint -f json "$o/app.js" | node -e 'const c={};let n=0;for(const f of JSON.parse(require("fs").readFileSync(0)))for(const m of f.messages){c[m.ruleId]=(c[m.ruleId]||0)+1;n++}console.log("eslint",n,JSON.stringify(c))'
  npx stylelint -f json "$o/app.css" 2>&1 | node -e 'const c={};let n=0;for(const f of JSON.parse(require("fs").readFileSync(0)))for(const m of f.warnings){c[m.rule]=(c[m.rule]||0)+1;n++}console.log("stylelint",n,JSON.stringify(c))'
done
