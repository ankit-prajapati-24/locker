// GET /api/health : no secrets, no data. Shows whether the setup is complete.
const auth = require("../lib/auth");
const store = require("../lib/store");

module.exports = async (req, res) => {
  auth.json(res, 200, { ok: true, secretsSet: auth.configured(), database: store.HAS_REDIS, writable: store.writable(), redisEnvNames: store.redisEnvNames() });
};
