// /api/entries
//   GET     (page cookie or bearer token)      -> { count, entries }
//   POST    (bearer WRITE_TOKEN)  body: one entry, an array, or { entries: [...], replace: true|false }  -> upsert by id
//   DELETE  (bearer WRITE_TOKEN)  ?id=<entry id>
const auth = require("../lib/auth");
const store = require("../lib/store");

function clean(e) {
  if (!e || typeof e !== "object") throw new Error("entry must be an object");
  if (typeof e.id !== "string" || !/^[\w.\-]{1,200}$/.test(e.id)) throw new Error("bad id: " + String(e.id).slice(0, 40));
  const out = {
    id: e.id,
    files: Array.isArray(e.files) && e.files.length ? e.files.map(String) : [e.id + ".mp4"],
    made: /^\d{4}-\d{2}-\d{2}$/.test(String(e.made)) ? e.made : new Date().toISOString().slice(0, 10),
    batch: String(e.batch || ""),
    kind: e.kind === "long" ? "long" : "short",
    name: String(e.name || e.id),
    cat: String(e.cat || "Other"),
    altered: e.altered === "YES" || e.altered === "NO" ? e.altered : "",
    status_note: String(e.status_note || ""),
    titles: Array.isArray(e.titles) ? e.titles.map(String) : [],
    description: String(e.description || ""),
    hashtags: String(e.hashtags || ""),
    tags: String(e.tags || ""),
    pinned: String(e.pinned || ""),
    notes: Array.isArray(e.notes) ? e.notes.map((n) => ({ h: String((n && n.h) || ""), t: String((n && n.t) || "") })) : [],
  };
  if (Number.isInteger(e.no) && e.no > 0 && e.no < 100000) out.no = e.no; // permanent serial number shown as #N
  if (e.yt && typeof e.yt === "object" && e.yt.id) out.yt = { id: String(e.yt.id), views: Number.isFinite(e.yt.views) ? e.yt.views : null, match: e.yt.match, tab: e.yt.tab === "videos" ? "videos" : "shorts" };
  if (JSON.stringify(out).length > 90000) throw new Error("entry too large: " + e.id);
  return out;
}

module.exports = async (req, res) => {
  try {
    if (!auth.configured()) return auth.json(res, 503, { error: "SITE_PASSCODE / WRITE_TOKEN not set" });
    if (req.method === "GET") {
      if (!auth.isViewer(req) && !auth.isWriter(req)) return auth.json(res, 401, { error: "unauthorized" });
      const entries = await store.listEntries();
      return auth.json(res, 200, { count: entries.length, entries });
    }
    if (!auth.isWriter(req)) return auth.json(res, 401, { error: "unauthorized" });
    if (req.method === "POST" || req.method === "PUT") {
      const body = await auth.readBody(req);
      let list = Array.isArray(body) ? body : Array.isArray(body.entries) ? body.entries : [body];
      const replace = !Array.isArray(body) && body.replace === true;
      if (list.length > 400) return auth.json(res, 400, { error: "too many entries in one call (max 400)" });
      list = list.map(clean);
      if (replace && !list.length) return auth.json(res, 400, { error: "replace with an empty list refused" });
      const n = await store.upsertEntries(list, replace);
      return auth.json(res, 200, { ok: true, saved: n, replace });
    }
    if (req.method === "DELETE") {
      const id = new URL(req.url, "http://x").searchParams.get("id");
      if (!id) return auth.json(res, 400, { error: "id required" });
      await store.deleteEntry(id);
      return auth.json(res, 200, { ok: true, deleted: id });
    }
    return auth.json(res, 405, { error: "method not allowed" });
  } catch (e) {
    return auth.json(res, 500, { error: String(e.message || e) });
  }
};
