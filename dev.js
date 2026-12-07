// Local test server (NOT used on Vercel):  node dev.js   then open http://localhost:3999
// Uses an in-memory store (seeded from data/seed.json) unless the Redis env vars are set.
process.env.SITE_PASSCODE = process.env.SITE_PASSCODE || "test123";
process.env.WRITE_TOKEN = process.env.WRITE_TOKEN || "dev-write-token";
const http = require("http");
const routes = { "/": "index", "/login": "login", "/api/login": "login", "/api/entries": "entries", "/api/state": "state", "/api/health": "health" };
http.createServer(async (req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  const name = routes[p];
  if (!name) { res.statusCode = 404; return res.end("not found"); }
  try { await require("./api/" + name + ".js")(req, res); } catch (e) { res.statusCode = 500; res.end(String(e.stack)); }
}).listen(3999, () => console.log("dev server on http://localhost:3999  passcode=" + process.env.SITE_PASSCODE));
