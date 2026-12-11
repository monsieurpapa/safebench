import express from "express";
import cookieParser from "cookie-parser";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import path from "node:path";
import crypto from "node:crypto";
import QRCode from "qrcode";
import { mailEnabled, sendMail, resetEmail } from "./mailer.js";
import { fileURLToPath } from "node:url";
import { q, migrate, getSecret, code } from "./db.js";
import { MODULES, modulesFor } from "./content.js";
import { askTutor, aiEnabled } from "./tutor.js";
import { CLAUSES, ISO_URL } from "./clauses.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === "production";
const TUTOR_DAILY = Number(process.env.TUTOR_DAILY_LIMIT || 30);
const PATHS = ["agent", "contractor"];
const LANGS = ["en", "fr"];
const KINDS = ["mine", "contractor", "training", "other"];
const CERT_MONTHS = Math.max(1, Number(process.env.CERT_VALID_MONTHS || 12));
const RENEW_WINDOW_DAYS = 30;

await migrate();
const SECRET = await getSecret();

export const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy":
      "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
  });
  next();
});

// ---------- helpers ----------
const bad = (res, status, error) => res.status(status).json({ error });
const clean = (s, max = 200) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

const pv = (user) => (user.password_changed_at ? new Date(user.password_changed_at).getTime() : 0);
function setSession(res, user) {
  const token = jwt.sign({ uid: user.id, pv: pv(user) }, SECRET, { expiresIn: "30d" });
  res.cookie("sb", token, { httpOnly: true, sameSite: "lax", secure: PROD, maxAge: 30 * 864e5, path: "/" });
}

async function loadUser(id) {
  const r = await q(
    `select u.id,u.email,u.name,u.lang,u.path,u.role,u.org_id,u.password_changed_at,o.name as org_name,o.kind as org_kind
     from users u left join orgs o on o.id=u.org_id where u.id=$1`,
    [id]
  );
  return r.rows[0] || null;
}

async function auth(req, res, next) {
  try {
    const { uid, pv: tokenPv } = jwt.verify(req.cookies.sb || "", SECRET);
    const user = await loadUser(uid);
    // A password change or reset signs out every older session.
    if (!user || (tokenPv || 0) !== pv(user)) return bad(res, 401, "signin");
    req.user = user;
    q("update users set last_seen=now() where id=$1", [uid]).catch(() => {});
    next();
  } catch {
    bad(res, 401, "signin");
  }
}
const admin = (req, res, next) => (req.user.org_id && req.user.role === "admin" ? next() : bad(res, 403, "admin_only"));

// Small in-memory limiter for sign-in attempts (per IP).
const hits = new Map();
function limit(max, windowMs) {
  return (req, res, next) => {
    const k = req.ip + req.path;
    const now = Date.now();
    const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return bad(res, 429, "too_many");
    arr.push(now);
    hits.set(k, arr);
    next();
  };
}

async function passedModules(uid) {
  const r = await q("select distinct module_id from attempts where user_id=$1 and passed", [uid]);
  return r.rows.map((x) => x.module_id);
}

async function maybeIssue(user) {
  const passed = new Set(await passedModules(user.id));
  const issued = [];
  for (const p of PATHS) {
    if (!modulesFor(p).every((m) => passed.has(m.id))) continue;
    const r = await q(
      `insert into certificates(code,user_id,path,holder_name,org_name,expires_at)
       values($1,$2,$3,$4,$5, now() + make_interval(months => $6))
       on conflict (user_id,path) do nothing returning code,path,issued_at,expires_at`,
      [code(10), user.id, p, user.name, user.org_name || null, CERT_MONTHS]
    );
    if (r.rows[0]) issued.push(r.rows[0]);
  }
  return issued;
}

const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const origin = (req) => (process.env.APP_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const certStatus = (c) => {
  if (!c || !c.expires_at) return "none";
  const left = new Date(c.expires_at) - Date.now();
  return left < 0 ? "expired" : left < RENEW_WINDOW_DAYS * 864e5 ? "expiring" : "valid";
};
async function createReset(userId, createdBy, hours) {
  const token = crypto.randomBytes(32).toString("base64url");
  await q("insert into password_resets(user_id,token_hash,created_by,expires_at) values($1,$2,$3, now() + make_interval(hours => $4))", [
    userId, sha(token), createdBy, hours,
  ]);
  return token;
}

// ---------- public ----------
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.get("/api/config", (req, res) => res.json({ ai: aiEnabled() }));
app.get("/api/clauses", (req, res) => res.set("Cache-Control", "public, max-age=3600").json({ url: ISO_URL, clauses: CLAUSES }));

app.get("/api/modules", (req, res) => {
  const p = PATHS.includes(req.query.path) ? req.query.path : "agent";
  // Answers and explanations stay on the server so quizzes and certificates can be trusted.
  res.json(
    modulesFor(p).map((m) => ({ id: m.id, t: m.t, s: m.s, c: m.c, q: m.q.map((x) => [x[0], x[1]]) }))
  );
});

app.get("/api/certs/verify/:code", ah(async (req, res) => {
  const r = await q(
    "select code,path,holder_name,org_name,issued_at,expires_at,renewed_at from certificates where code=$1",
    [clean(req.params.code, 20).toUpperCase()]
  );
  if (!r.rows[0]) return bad(res, 404, "not_found");
  res.json({ ...r.rows[0], status: certStatus(r.rows[0]) });
}));

// QR code for gate checks: phones' camera apps open the check page directly.
app.get("/api/certs/:code/qr.svg", ah(async (req, res) => {
  const c = clean(req.params.code, 20).toUpperCase();
  if (!/^[A-Z0-9]{6,20}$/.test(c)) return bad(res, 400, "bad_code");
  const svg = await QRCode.toString(`${origin(req)}/#check-${c}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#14201c", light: "#ffffff" } });
  res.type("image/svg+xml").set("Cache-Control", "public, max-age=86400").send(svg);
}));

// ---------- auth ----------
app.post("/api/auth/signup", limit(10, 15 * 60e3), ah(async (req, res) => {
  const name = clean(req.body.name, 80);
  const email = clean(req.body.email, 160).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const lang = LANGS.includes(req.body.lang) ? req.body.lang : "en";
  const p = PATHS.includes(req.body.path) ? req.body.path : "agent";
  const invite = clean(req.body.invite, 20).toUpperCase();
  if (!name) return bad(res, 400, "name_required");
  if (!emailOk(email)) return bad(res, 400, "email_invalid");
  if (password.length < 8) return bad(res, 400, "password_short");
  let orgId = null;
  if (invite) {
    const o = await q("select id from orgs where invite_code=$1", [invite]);
    if (!o.rows[0]) return bad(res, 400, "invite_invalid");
    orgId = o.rows[0].id;
  }
  const exists = await q("select 1 from users where email=$1", [email]);
  if (exists.rows[0]) return bad(res, 409, "email_taken");
  const hash = await bcrypt.hash(password, 11);
  const r = await q(
    "insert into users(email,name,password_hash,lang,path,org_id) values($1,$2,$3,$4,$5,$6) returning id",
    [email, name, hash, lang, p, orgId]
  );
  const user = await loadUser(r.rows[0].id);
  setSession(res, user);
  res.status(201).json({ user });
}));

app.post("/api/auth/login", limit(10, 15 * 60e3), ah(async (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const r = await q("select id,password_hash from users where email=$1", [email]);
  const row = r.rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) return bad(res, 401, "bad_login");
  const user = await loadUser(row.id);
  setSession(res, user);
  res.json({ user });
}));

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("sb", { path: "/" });
  res.json({ ok: true });
});

// Always answers the same way, so the form cannot be used to find out who has an account.
app.post("/api/auth/forgot", limit(5, 15 * 60e3), ah(async (req, res) => {
  const email = clean(req.body.email, 160).toLowerCase();
  const enabled = mailEnabled();
  if (enabled && emailOk(email)) {
    const r = await q("select id,name,lang from users where email=$1", [email]);
    if (r.rows[0]) {
      const u = r.rows[0];
      const token = await createReset(u.id, null, 1);
      const m = resetEmail(LANGS.includes(req.body.lang) ? req.body.lang : u.lang, u.name, `${origin(req)}/#reset-${token}`);
      await sendMail({ to: email, ...m });
    }
  }
  res.json({ ok: true, email: enabled });
}));

app.post("/api/auth/reset", limit(10, 15 * 60e3), ah(async (req, res) => {
  const token = clean(req.body.token, 100);
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (password.length < 8) return bad(res, 400, "password_short");
  const r = await q("select id,user_id from password_resets where token_hash=$1 and used_at is null and expires_at > now()", [sha(token)]);
  if (!r.rows[0]) return bad(res, 400, "reset_invalid");
  const uid = r.rows[0].user_id;
  await q("update users set password_hash=$1, password_changed_at=now() where id=$2", [await bcrypt.hash(password, 11), uid]);
  await q("update password_resets set used_at=now() where user_id=$1 and used_at is null", [uid]);
  const user = await loadUser(uid);
  setSession(res, user);
  res.json({ user });
}));

// ---------- me ----------
app.get("/api/me", auth, ah(async (req, res) => {
  const passed = await passedModules(req.user.id);
  const certs = await q("select code,path,issued_at,expires_at,renewed_at from certificates where user_id=$1 order by issued_at", [req.user.id]);
  res.json({ user: req.user, passed, certificates: certs.rows.map((c) => ({ ...c, status: certStatus(c) })) });
}));

app.post("/api/me/password", auth, limit(10, 15 * 60e3), ah(async (req, res) => {
  const current = typeof req.body.current === "string" ? req.body.current : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const r = await q("select password_hash from users where id=$1", [req.user.id]);
  if (!(await bcrypt.compare(current, r.rows[0].password_hash))) return bad(res, 401, "bad_current");
  if (password.length < 8) return bad(res, 400, "password_short");
  await q("update users set password_hash=$1, password_changed_at=now() where id=$2", [await bcrypt.hash(password, 11), req.user.id]);
  const user = await loadUser(req.user.id);
  setSession(res, user);
  res.json({ user });
}));

app.patch("/api/me", auth, ah(async (req, res) => {
  const lang = LANGS.includes(req.body.lang) ? req.body.lang : req.user.lang;
  const p = PATHS.includes(req.body.path) ? req.body.path : req.user.path;
  const name = clean(req.body.name, 80) || req.user.name;
  await q("update users set lang=$1,path=$2,name=$3 where id=$4", [lang, p, name, req.user.id]);
  res.json({ user: await loadUser(req.user.id) });
}));

// ---------- quizzes ----------
app.post("/api/modules/:id/attempt", auth, ah(async (req, res) => {
  const m = MODULES.find((x) => x.id === req.params.id);
  if (!m) return bad(res, 404, "not_found");
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  if (answers.length !== m.q.length) return bad(res, 400, "answer_all");
  const results = m.q.map((x, i) => ({ correct: Number(answers[i]) === x[2], answer: x[2], why: x[3] }));
  const score = results.filter((r) => r.correct).length;
  const passed = score >= Math.ceil((m.q.length * 2) / 3);
  await q("insert into attempts(user_id,module_id,score,total,passed) values($1,$2,$3,$4,$5)", [
    req.user.id, m.id, score, m.q.length, passed,
  ]);
  const issued = passed ? await maybeIssue(req.user) : [];
  res.json({ score, total: m.q.length, passed, results, issued });
}));

// ---------- certificates ----------
app.get("/api/certs", auth, ah(async (req, res) => {
  const r = await q("select code,path,holder_name,org_name,issued_at,expires_at from certificates where user_id=$1", [req.user.id]);
  res.json(r.rows.map((c) => ({ ...c, status: certStatus(c) })));
}));

// Refresher: one question per module of the path (the second one), 75% to renew.
const refresherQs = (p) => modulesFor(p).map((m) => ({ module: m, q: m.q[1] }));
async function dueCert(uid, p) {
  const r = await q("select * from certificates where user_id=$1 and path=$2", [uid, p]);
  const c = r.rows[0];
  if (!c) return { error: "no_cert" };
  if (certStatus(c) === "valid") return { error: "not_due", cert: c };
  return { cert: c };
}
app.get("/api/refresher/:path", auth, ah(async (req, res) => {
  const p = req.params.path;
  if (!PATHS.includes(p)) return bad(res, 404, "not_found");
  const d = await dueCert(req.user.id, p);
  if (d.error) return bad(res, 409, d.error);
  res.json({ path: p, expires_at: d.cert.expires_at, q: refresherQs(p).map((x) => ({ module: x.module.t, q: [x.q[0], x.q[1]] })) });
}));
app.post("/api/refresher/:path", auth, ah(async (req, res) => {
  const p = req.params.path;
  if (!PATHS.includes(p)) return bad(res, 404, "not_found");
  const d = await dueCert(req.user.id, p);
  if (d.error) return bad(res, 409, d.error);
  const qs = refresherQs(p);
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  if (answers.length !== qs.length) return bad(res, 400, "answer_all");
  const results = qs.map((x, i) => ({ correct: Number(answers[i]) === x.q[2], answer: x.q[2], why: x.q[3] }));
  const score = results.filter((r) => r.correct).length;
  const passed = score >= Math.ceil(qs.length * 0.75);
  let cert = null;
  if (passed) {
    const r = await q(
      "update certificates set expires_at = greatest(expires_at, now()) + make_interval(months => $1), renewed_at=now(), holder_name=$2, org_name=$3 where id=$4 returning code,path,issued_at,expires_at,renewed_at",
      [CERT_MONTHS, req.user.name, req.user.org_name || null, d.cert.id]
    );
    cert = { ...r.rows[0], status: certStatus(r.rows[0]) };
  }
  res.json({ score, total: qs.length, passed, results, cert });
}));

// ---------- organisations ----------
app.post("/api/orgs", auth, ah(async (req, res) => {
  if (req.user.org_id) return bad(res, 409, "already_in_org");
  const name = clean(req.body.name, 120);
  const kind = KINDS.includes(req.body.kind) ? req.body.kind : "mine";
  if (!name) return bad(res, 400, "name_required");
  const r = await q("insert into orgs(name,kind,invite_code,partner_code) values($1,$2,$3,$4) returning id", [name, kind, code(8), "P" + code(7)]);
  await q("update users set org_id=$1, role='admin' where id=$2", [r.rows[0].id, req.user.id]);
  res.status(201).json({ user: await loadUser(req.user.id) });
}));

app.post("/api/orgs/join", auth, ah(async (req, res) => {
  if (req.user.org_id) return bad(res, 409, "already_in_org");
  const o = await q("select id from orgs where invite_code=$1", [clean(req.body.code, 20).toUpperCase()]);
  if (!o.rows[0]) return bad(res, 400, "invite_invalid");
  await q("update users set org_id=$1, role='member' where id=$2", [o.rows[0].id, req.user.id]);
  res.json({ user: await loadUser(req.user.id) });
}));

app.post("/api/orgs/leave", auth, ah(async (req, res) => {
  if (!req.user.org_id) return res.json({ user: req.user });
  if (req.user.role === "admin") {
    const others = await q("select count(*)::int n from users where org_id=$1 and role='admin' and id<>$2", [req.user.org_id, req.user.id]);
    const members = await q("select count(*)::int n from users where org_id=$1 and id<>$2", [req.user.org_id, req.user.id]);
    if (others.rows[0].n === 0 && members.rows[0].n > 0) return bad(res, 409, "last_admin");
  }
  await q("update users set org_id=null, role='member' where id=$1", [req.user.id]);
  res.json({ user: await loadUser(req.user.id) });
}));

app.get("/api/orgs/team", auth, admin, ah(async (req, res) => {
  const org = await q("select id,name,kind,invite_code,partner_code,created_at from orgs where id=$1", [req.user.org_id]);
  const members = await q(
    `select u.id,u.name,u.email,u.path,u.role,u.last_seen,u.created_at,
       coalesce(array_agg(distinct a.module_id) filter (where a.passed), '{}') as passed,
       (select json_agg(json_build_object('code',c.code,'path',c.path,'issued_at',c.issued_at,'expires_at',c.expires_at)) from certificates c where c.user_id=u.id) as certs
     from users u left join attempts a on a.user_id=u.id
     where u.org_id=$1 group by u.id order by u.name`,
    [req.user.org_id]
  );
  const required = Object.fromEntries(PATHS.map((p) => [p, modulesFor(p).map((m) => m.id)]));
  const mem = members.rows.map((m) => ({ ...m, certs: (m.certs || []).map((c) => ({ ...c, status: certStatus(c) })) }));
  res.json({ org: org.rows[0], members: mem, required });
}));

app.post("/api/orgs/code", auth, admin, ah(async (req, res) => {
  const c = code(8);
  await q("update orgs set invite_code=$1 where id=$2", [c, req.user.org_id]);
  res.json({ invite_code: c });
}));

app.patch("/api/orgs/members/:id", auth, admin, ah(async (req, res) => {
  const id = Number(req.params.id);
  const role = req.body.role === "admin" ? "admin" : "member";
  if (id === req.user.id) return bad(res, 400, "not_self");
  const r = await q("update users set role=$1 where id=$2 and org_id=$3 returning id", [role, id, req.user.org_id]);
  if (!r.rows[0]) return bad(res, 404, "not_found");
  res.json({ ok: true });
}));

app.delete("/api/orgs/members/:id", auth, admin, ah(async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return bad(res, 400, "not_self");
  const r = await q("update users set org_id=null, role='member' where id=$1 and org_id=$2 returning id", [id, req.user.org_id]);
  if (!r.rows[0]) return bad(res, 404, "not_found");
  res.json({ ok: true });
}));

// A reset link the admin can send by WhatsApp or SMS when the worker has no email access.
app.post("/api/orgs/members/:id/reset-link", auth, admin, ah(async (req, res) => {
  const id = Number(req.params.id);
  const r = await q("select id from users where id=$1 and org_id=$2", [id, req.user.org_id]);
  if (!r.rows[0]) return bad(res, 404, "not_found");
  const token = await createReset(id, req.user.id, 24);
  res.json({ link: `${origin(req)}/#reset-${token}`, hours: 24 });
}));

// ---------- mine <-> contractor links ----------
// A contractor company's admin enters the mine's partner code; the mine's admin approves.
// Once approved, the mine sees the training and certificate status of that contractor's workers.
app.get("/api/orgs/links", auth, admin, ah(async (req, res) => {
  const asMine = await q(
    `select l.id,l.status,l.created_at,l.approved_at,o.name,o.kind from org_links l join orgs o on o.id=l.contractor_org_id
     where l.mine_org_id=$1 order by l.status desc, o.name`, [req.user.org_id]);
  const asContractor = await q(
    `select l.id,l.status,l.created_at,l.approved_at,o.name,o.kind from org_links l join orgs o on o.id=l.mine_org_id
     where l.contractor_org_id=$1 order by o.name`, [req.user.org_id]);
  res.json({ asMine: asMine.rows, asContractor: asContractor.rows });
}));

app.post("/api/orgs/links", auth, admin, ah(async (req, res) => {
  const o = await q("select id from orgs where partner_code=$1", [clean(req.body.code, 20).toUpperCase()]);
  if (!o.rows[0]) return bad(res, 400, "partner_invalid");
  if (o.rows[0].id === req.user.org_id) return bad(res, 400, "not_self");
  const r = await q(
    `insert into org_links(mine_org_id,contractor_org_id) values($1,$2)
     on conflict (mine_org_id,contractor_org_id) do nothing returning id`, [o.rows[0].id, req.user.org_id]);
  if (!r.rows[0]) return bad(res, 409, "already_linked");
  res.status(201).json({ ok: true });
}));

app.post("/api/orgs/links/:id/approve", auth, admin, ah(async (req, res) => {
  const r = await q("update org_links set status='active', approved_at=now() where id=$1 and mine_org_id=$2 returning id", [Number(req.params.id), req.user.org_id]);
  if (!r.rows[0]) return bad(res, 404, "not_found");
  res.json({ ok: true });
}));

app.delete("/api/orgs/links/:id", auth, admin, ah(async (req, res) => {
  const r = await q("delete from org_links where id=$1 and (mine_org_id=$2 or contractor_org_id=$2) returning id", [Number(req.params.id), req.user.org_id]);
  if (!r.rows[0]) return bad(res, 404, "not_found");
  res.json({ ok: true });
}));

app.get("/api/orgs/contractors", auth, admin, ah(async (req, res) => {
  const links = await q(
    `select l.id as link_id,o.id,o.name from org_links l join orgs o on o.id=l.contractor_org_id
     where l.mine_org_id=$1 and l.status='active' order by o.name`, [req.user.org_id]);
  const out = [];
  for (const l of links.rows) {
    const w = await q(
      `select u.id,u.name,u.path,u.last_seen,
         (select json_build_object('code',c.code,'path',c.path,'expires_at',c.expires_at) from certificates c
          where c.user_id=u.id order by c.expires_at desc nulls last limit 1) as cert
       from users u where u.org_id=$1 order by u.name`, [l.id]);
    const workers = w.rows.map((x) => ({ id: x.id, name: x.name, path: x.path, last_seen: x.last_seen, cert: x.cert, status: certStatus(x.cert) }));
    const count = (s) => workers.filter((x) => x.status === s).length;
    out.push({ link_id: l.link_id, name: l.name, workers, valid: count("valid"), expiring: count("expiring"), expired: count("expired"), none: count("none") });
  }
  res.json(out);
}));

// ---------- AI tutor ----------
app.post("/api/tutor", auth, limit(20, 60e3), ah(async (req, res) => {
  if (!aiEnabled()) return bad(res, 503, "ai_off");
  const question = clean(req.body.question, 2000);
  if (!question) return bad(res, 400, "empty");
  const used = await q("select count(*)::int n from tutor_log where user_id=$1 and created_at > now() - interval '1 day'", [req.user.id]);
  if (used.rows[0].n >= TUTOR_DAILY) return bad(res, 429, "daily_limit");
  const module = MODULES.find((m) => m.id === req.body.moduleId) || null;
  const lang = LANGS.includes(req.body.lang) ? req.body.lang : req.user.lang;
  try {
    const answer = await askTutor({ question, history: req.body.history, lang, module, user: req.user });
    await q("insert into tutor_log(user_id,module_id,question,answer) values($1,$2,$3,$4)", [req.user.id, module?.id || null, question, answer]);
    res.json({ answer, left: TUTOR_DAILY - used.rows[0].n - 1 });
  } catch (e) {
    console.error("tutor", e.status, e.detail || e.message);
    bad(res, 502, "ai_error");
  }
}));

// ---------- static app ----------
app.use(express.static(path.join(__dirname, "..", "public"), { maxAge: PROD ? "1h" : 0 }));
app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(__dirname, "..", "public", "index.html")));
app.use("/api", (req, res) => bad(res, 404, "not_found"));
app.use((err, req, res, next) => {
  console.error(err);
  bad(res, 500, "server_error");
});

if (process.env.NO_LISTEN !== "1") {
  app.listen(PORT, () => console.log(`SafeBench listening on ${PORT}`));
}
