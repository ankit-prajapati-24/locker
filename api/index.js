// GET /  : the Upload Pack page, rendered on the server from the stored entries on every request.
const auth = require("../lib/auth");
const store = require("../lib/store");
const pages = require("../lib/pages");

function html(res, code, body) {
  res.statusCode = code;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.end(body);
}

module.exports = async (req, res) => {
  try {
    if (!auth.configured()) return html(res, 503, pages.setupPage());
    if (!auth.isViewer(req)) {
      const err = new URL(req.url, "http://x").searchParams.get("e");
      return html(res, 200, pages.loginPage(!!err));
    }
    const [entries, done] = await Promise.all([store.listEntries(), store.getDone()]);
    for (const e of entries) if (Object.prototype.hasOwnProperty.call(done, e.id)) e.done = done[e.id];
    entries.sort((a, b) => (a.made < b.made ? 1 : a.made > b.made ? -1 : a.id < b.id ? 1 : -1));
    const built = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    html(res, 200, pages.renderApp({ built, server: true, writable: store.writable(), entries }));
  } catch (e) {
    html(res, 500, "<pre>Server error: " + String(e.message).replace(/</g, "&lt;") + "</pre>");
  }
};
