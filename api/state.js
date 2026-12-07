// POST /api/state  { id, done: true|false }  (page cookie or bearer token): the "Upload ho gayi" tick, shared by every device
const auth = require("../lib/auth");
const store = require("../lib/store");

module.exports = async (req, res) => {
  try {
    if (req.method !== "POST") return auth.json(res, 405, { error: "POST only" });
    if (!auth.isViewer(req) && !auth.isWriter(req)) return auth.json(res, 401, { error: "unauthorized" });
    const b = await auth.readBody(req);
    if (typeof b.id !== "string" || !/^[\w.\-]{1,200}$/.test(b.id)) return auth.json(res, 400, { error: "bad id" });
    await store.setDone(b.id, !!b.done);
    return auth.json(res, 200, { ok: true });
  } catch (e) {
    return auth.json(res, 500, { error: String(e.message || e) });
  }
};
