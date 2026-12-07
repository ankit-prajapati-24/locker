// POST /api/login  (form field "passcode"): sets the 1-year cookie and returns to /
const auth = require("../lib/auth");

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.statusCode = 303;
    res.setHeader("Location", "/");
    return res.end();
  }
  const body = await auth.readBody(req).catch(() => ({}));
  if (auth.checkPass(body.passcode)) {
    res.setHeader("Set-Cookie", auth.cookieHeader(req));
    res.statusCode = 303;
    res.setHeader("Location", "/");
    return res.end();
  }
  await new Promise((r) => setTimeout(r, 600)); // slows down guessing
  res.statusCode = 303;
  res.setHeader("Location", "/?e=1");
  res.end();
};
