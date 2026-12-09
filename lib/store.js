// Storage for the Upload Pack site.
//  - Production: Upstash Redis through its REST API (Vercel Marketplace "Upstash for Redis", free). No npm packages: plain fetch.
//  - Local dev / before a database is attached: an in-memory copy of data/seed.json (read only on Vercel).
const fs = require("fs");
const path = require("path");

// The Marketplace integration can add a custom prefix to the variable names, so besides the usual names look for any *REST_API_URL / *REST_API_TOKEN.
function findEnv(re, not) {
  for (const k of Object.keys(process.env)) if (re.test(k) && !(not && not.test(k)) && process.env[k]) return process.env[k];
  return "";
}
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || findEnv(/(REST_API_URL|REDIS_REST_URL)$/);
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || findEnv(/(REST_API_TOKEN|REDIS_REST_TOKEN)$/, /READ_ONLY/);
const HAS_REDIS = !!(URL_ && TOKEN);
const ON_VERCEL = !!process.env.VERCEL;

const K_ENTRIES = "up:entries"; // hash: id -> JSON string
const K_DONE = "up:done"; // hash: id -> "1" | "0"

function seed() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "data", "seed.json"), "utf8"));
  } catch (e) {
    return [];
  }
}

// ---- Upstash REST
async function redis(cmds) {
  const r = await fetch(URL_.replace(/\/$/, "") + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error("redis " + r.status + " " + (await r.text()).slice(0, 200));
  const out = await r.json();
  for (const o of out) if (o && o.error) throw new Error("redis: " + o.error);
  return out.map((o) => o.result);
}

function pairs(flat) {
  const o = {};
  for (let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1];
  return o;
}

// ---- in-memory fallback (dev)
const mem = { entries: null, done: {} };
function memEntries() {
  if (!mem.entries) {
    mem.entries = {};
    for (const e of seed()) mem.entries[e.id] = e;
  }
  return mem.entries;
}

async function listEntries() {
  if (!HAS_REDIS) return Object.values(memEntries());
  let [flat] = await redis([["HGETALL", K_ENTRIES]]);
  if (!flat || !flat.length) {
    // first visit on a fresh database: load the bundled seed once
    const s = seed();
    if (s.length) {
      const args = ["HSET", K_ENTRIES];
      for (const e of s) args.push(e.id, JSON.stringify(e));
      await redis([args]);
      return s;
    }
    return [];
  }
  const o = pairs(flat);
  return Object.values(o).map((v) => JSON.parse(v));
}

async function getDone() {
  if (!HAS_REDIS) return mem.done;
  const [flat] = await redis([["HGETALL", K_DONE]]);
  const o = pairs(flat);
  const r = {};
  for (const k of Object.keys(o)) r[k] = o[k] === "1";
  return r;
}

function writable() {
  return HAS_REDIS || !ON_VERCEL;
}

async function upsertEntries(list, replace) {
  if (!writable()) throw new Error("No database attached: add Upstash Redis to the project (see README)");
  if (!HAS_REDIS) {
    if (replace) mem.entries = {};
    for (const e of list) memEntries()[e.id] = e;
    return list.length;
  }
  const cmds = [];
  if (replace) cmds.push(["DEL", K_ENTRIES]);
  for (let i = 0; i < list.length; i += 25) {
    const args = ["HSET", K_ENTRIES];
    for (const e of list.slice(i, i + 25)) args.push(e.id, JSON.stringify(e));
    cmds.push(args);
  }
  if (cmds.length) await redis(cmds);
  return list.length;
}

async function deleteEntry(id) {
  if (!writable()) throw new Error("No database attached");
  if (!HAS_REDIS) {
    delete memEntries()[id];
    delete mem.done[id];
    return;
  }
  await redis([["HDEL", K_ENTRIES, id], ["HDEL", K_DONE, id]]);
}

async function setDone(id, val) {
  if (!writable()) throw new Error("No database attached");
  if (!HAS_REDIS) {
    mem.done[id] = !!val;
    return;
  }
  await redis([["HSET", K_DONE, id, val ? "1" : "0"]]);
}

const redisEnvNames = () => Object.keys(process.env).filter((k) => /KV_|REDIS|UPSTASH|STORAGE/i.test(k)).sort(); // names only, never values
module.exports = { redisEnvNames, HAS_REDIS, ON_VERCEL, listEntries, getDone, upsertEntries, deleteEntry, setDone, writable };
