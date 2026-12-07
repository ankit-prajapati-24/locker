const fs = require("fs");
const path = require("path");

const CSS = `
:root{--bg:#f6f3ec;--card:#fff;--ink:#1d2330;--muted:#6a7080;--line:#e3ddd0;--accent:#d9650a;--accent-ink:#fff;--bad:#b3261e}
@media (prefers-color-scheme:dark){:root{--bg:#12151d;--card:#1b1f2b;--ink:#eceef4;--muted:#9aa1b5;--line:#2a3042;--accent:#f08a2c;--accent-ink:#1a1206;--bad:#ff8a80}}
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI","Noto Sans Devanagari",Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:16px}
.box{width:100%;max-width:380px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:22px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--muted);margin:0 0 16px;font-size:14px}
input{width:100%;font:inherit;padding:13px 14px;border:1.5px solid var(--line);border-radius:12px;background:var(--bg);color:var(--ink);margin-bottom:12px}
input:focus{outline:none;border-color:var(--accent)}
button{width:100%;min-height:48px;border:0;border-radius:12px;background:var(--accent);color:var(--accent-ink);font:700 16px system-ui}
.err{color:var(--bad);font-size:14px;margin:0 0 10px}
code{background:var(--line);padding:1px 6px;border-radius:5px;font-size:13px}
li{margin:6px 0;font-size:14px;color:var(--ink)}
`;

const shell = (title, body) => `<!DOCTYPE html><html lang="hi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><title>${title}</title><style>${CSS}</style></head><body><div class="box">${body}</div></body></html>`;

function loginPage(error) {
  return shell(
    "Upload Pack",
    `<h1>Upload Pack</h1><p>Passcode daalo. Ek baar daalne ke baad ye phone yaad rakhega.</p>
<form method="post" action="/api/login">${error ? '<div class="err">Passcode galat hai. Dobara try karo.</div>' : ""}
<input type="password" name="passcode" placeholder="Passcode" autocomplete="current-password" autofocus required>
<button type="submit">Kholo</button></form>`
  );
}

function setupPage() {
  return shell(
    "Upload Pack setup",
    `<h1>Setup baaki hai</h1><p>Ye site tab tak band hai jab tak Vercel mein ye do values na hon:</p>
<ul><li><code>SITE_PASSCODE</code> (page kholne ka passcode)</li><li><code>WRITE_TOKEN</code> (Claude ke data bhejne ka token)</li></ul>
<p>Project Settings, Environment Variables mein daalo, phir <code>vercel --prod</code> dobara chalao. README.md mein poore steps hain.</p>`
  );
}

const TPL_PATH = path.join(__dirname, "template.html");
let tpl = null;
function renderApp(data) {
  if (!tpl) tpl = fs.readFileSync(TPL_PATH, "utf8");
  const json = JSON.stringify(data).replace(/</g, "\\u003c").split(String.fromCharCode(8232)).join("\\u2028").split(String.fromCharCode(8233)).join("\\u2029");
  return tpl.replace("/*__DATA__*/null", () => json);
}

module.exports = { loginPage, setupPage, renderApp };
