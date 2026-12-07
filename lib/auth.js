// Two kinds of access:
//  - viewer: the page. A passcode (env SITE_PASSCODE) typed once; it sets a 1-year cookie.
//  - writer: Claude's push script. A bearer token (env WRITE_TOKEN) on /api/entries.
// Fail closed: with SITE_PASSCODE or WRITE_TOKEN missing nobody gets in.
const crypto = require("crypto");

const pass = () => process.env.SITE_PASSCODE || "";
const token = () => process.env.WRITE_TOKEN || "";
const configured = () => !!(pass() && token());

function sign() {
  return crypto.createHmac("sha256", token() || "x").update("upload-pack:" + pass()).digest("hex");
}
function safeEq(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}
function cookies(req) {
  const o = {};
  String(req.headers.cookie || "").split(";").forEach((p) => {
    const i = p.indexOf("=");
    if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return o;
}
function isViewer(req) {
  if (!configured()) return false;
  return safeEq(cookies(req).up || "", sign());
}
function isWriter(req) {
  if (!configured()) return false;
  const t = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return !!t && safeEq(t, token());
}
function checkPass(p) {
  return configured() && safeEq(String(p || ""), pass());
}
function cookieHeader(req) {
  const https = String(req.headers["x-forwarded-proto"] || "").includes("https");
  return "up=" + sign() + "; Max-Age=31536000; Path=/; HttpOnly; SameSite=Lax" + (https ? "; Secure" : "");
}

async function readBody(req) {
  if (req.body !== undefined && req.body !== null && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body;
  let raw = typeof req.body === "string" ? req.body : Buffer.isBuffer(req.body) ? req.body.toString("utf8") : null;
  if (raw === null) {
    raw = await new Promise((resolve, reject) => {
      const chunks = [];
      let n = 0;
      req.on("data", (c) => {
        n += c.length;
        if (n > 4_000_000) reject(new Error("body too large"));
        chunks.push(c);
      });
      req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
      req.on("error", reject);
    });
  }
  const ct = String(req.headers["content-type"] || "");
  if (ct.includes("application/json")) return raw ? JSON.parse(raw) : {};
  if (ct.includes("application/x-www-form-urlencoded")) return Object.fromEntries(new URLSearchParams(raw));
  try { return JSON.parse(raw); } catch (e) { return {}; }
}

function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(obj));
}

module.exports = { configured, isViewer, isWriter, checkPass, cookieHeader, readBody, json };
