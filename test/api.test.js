// Run with a throwaway database: DATABASE_URL=postgres://... npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

if (!process.env.DATABASE_URL) {
  test("skipped: set DATABASE_URL to a throwaway database to run API tests", () => {});
} else {
  process.env.NO_LISTEN = "1";
  const { app } = await import("../server/index.js");
  const { pool } = await import("../server/db.js");
  const { MODULES, modulesFor } = await import("../server/content.js");
  let server, base;
  const stamp = Date.now();
  before(() => new Promise((r) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; r(); }); }));
  after(async () => { server.close(); await pool.end(); });

  const client = () => {
    let cookie = "";
    return async (method, path, body) => {
      const res = await fetch(base + path, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
      const set = res.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      return { status: res.status, body: await res.json().catch(() => ({})) };
    };
  };

  test("modules never expose answers", async () => {
    const a = client();
    const r = await a("GET", "/api/modules?path=agent");
    assert.equal(r.status, 200);
    assert.equal(r.body.length, modulesFor("agent").length);
    for (const m of r.body) for (const q of m.q) assert.equal(q.length, 2);
  });

  test("signup validation", async () => {
    const a = client();
    assert.equal((await a("POST", "/api/auth/signup", { name: "X", email: "bad", password: "12345678" })).body.error, "email_invalid");
    assert.equal((await a("POST", "/api/auth/signup", { name: "X", email: `s${stamp}@t.cd`, password: "short" })).body.error, "password_short");
  });

  test("full flow: company, invite, quizzes, certificate, permissions", async () => {
    const admin = client(), worker = client(), anon = client();
    let r = await admin("POST", "/api/auth/signup", { name: "Admin", email: `a${stamp}@t.cd`, password: "password1" });
    assert.equal(r.status, 201);
    r = await admin("POST", "/api/orgs", { name: "Test Mine", kind: "mine" });
    assert.equal(r.body.user.role, "admin");
    const team = await admin("GET", "/api/orgs/team");
    const code = team.body.org.invite_code;

    r = await worker("POST", "/api/auth/signup", { name: "Worker", email: `w${stamp}@t.cd`, password: "password2", path: "contractor", invite: code });
    assert.equal(r.body.user.org_name, "Test Mine");
    assert.equal((await worker("GET", "/api/orgs/team")).status, 403);
    assert.equal((await anon("POST", "/api/modules/found/attempt", { answers: [0, 0, 0] })).status, 401);

    // wrong answers fail, right answers pass
    const m = MODULES.find((x) => x.id === "found");
    r = await worker("POST", "/api/modules/found/attempt", { answers: m.q.map((q) => (q[2] + 1) % q[1].length) });
    assert.equal(r.body.passed, false);
    let cert = null;
    for (const mod of modulesFor("contractor")) {
      r = await worker("POST", `/api/modules/${mod.id}/attempt`, { answers: mod.q.map((q) => q[2]) });
      assert.equal(r.body.passed, true);
      if (r.body.issued.length) cert = r.body.issued[0];
    }
    assert.ok(cert, "certificate issued after the last module");
    assert.equal(cert.path, "contractor");
    r = await anon("GET", `/api/certs/verify/${cert.code}`);
    assert.equal(r.body.holder_name, "Worker");
    assert.equal(r.body.org_name, "Test Mine");
    assert.equal((await anon("GET", "/api/certs/verify/NOPE")).status, 404);

    const t2 = await admin("GET", "/api/orgs/team");
    const w = t2.body.members.find((x) => x.name === "Worker");
    assert.equal(w.passed.length, modulesFor("contractor").length);

    // last admin cannot leave while members remain
    assert.equal((await admin("POST", "/api/orgs/leave")).body.error, "last_admin");
    // admin removes worker
    assert.equal((await admin("DELETE", `/api/orgs/members/${w.id}`)).status, 200);
    assert.equal((await worker("GET", "/api/me")).body.user.org_id, null);
  });

  test("login and logout", async () => {
    const a = client();
    assert.equal((await a("POST", "/api/auth/login", { email: `a${stamp}@t.cd`, password: "wrong-pass" })).status, 401);
    assert.equal((await a("POST", "/api/auth/login", { email: `a${stamp}@t.cd`, password: "password1" })).status, 200);
    assert.equal((await a("GET", "/api/me")).status, 200);
  });
}

if (process.env.DATABASE_URL) {
  const { app } = await import("../server/index.js");
  const { pool, q } = await import("../server/db.js");
  const { modulesFor } = await import("../server/content.js");
  const { test: t2, before: b2, after: a2 } = await import("node:test");
  let server, base;
  const stamp = Date.now() + 1;
  b2(() => new Promise((r) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; r(); }); }));
  a2(() => server.close());
  const client = () => {
    let cookie = "";
    return async (method, path, body) => {
      const res = await fetch(base + path, { method, headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
      const set = res.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      const ct = res.headers.get("content-type") || "";
      return { status: res.status, ct, body: ct.includes("json") ? await res.json() : await res.text() };
    };
  };
  const passPath = async (c, p) => {
    let cert;
    for (const m of modulesFor(p)) {
      const r = await c("POST", `/api/modules/${m.id}/attempt`, { answers: m.q.map((x) => x[2]) });
      if (r.body.issued.length) cert = r.body.issued[0];
    }
    return cert;
  };

  t2("password reset: forgot hides accounts, admin link works once, old sessions end", async () => {
    const admin = client(), worker = client(), other = client();
    await admin("POST", "/api/auth/signup", { name: "Boss", email: `boss${stamp}@t.cd`, password: "password1" });
    await admin("POST", "/api/orgs", { name: "Reset Mine" });
    const code = (await admin("GET", "/api/orgs/team")).body.org.invite_code;
    const r1 = await worker("POST", "/api/auth/signup", { name: "W", email: `w2${stamp}@t.cd`, password: "password2", invite: code });
    const r = await other("POST", "/api/auth/forgot", { email: "nobody@t.cd" });
    assert.equal(r.status, 200);
    assert.equal(r.body.email, false);
    const link = (await admin("POST", `/api/orgs/members/${r1.body.user.id}/reset-link`)).body.link;
    const token = link.split("#reset-")[1];
    assert.ok(token.length > 30);
    assert.equal((await other("POST", "/api/auth/reset", { token, password: "short" })).body.error, "password_short");
    assert.equal((await other("POST", "/api/auth/reset", { token, password: "newpassword9" })).status, 200);
    assert.equal((await other("POST", "/api/auth/reset", { token, password: "newpassword9" })).body.error, "reset_invalid");
    assert.equal((await worker("GET", "/api/me")).status, 401, "old session signed out");
    assert.equal((await other("GET", "/api/me")).body.user.name, "W");
    // change password
    assert.equal((await other("POST", "/api/me/password", { current: "wrong", password: "another99" })).body.error, "bad_current");
    assert.equal((await other("POST", "/api/me/password", { current: "newpassword9", password: "another99" })).status, 200);
    assert.equal((await other("GET", "/api/me")).status, 200, "current device stays signed in");
    // a non-admin cannot create reset links
    assert.equal((await other("POST", `/api/orgs/members/${r1.body.user.id}/reset-link`)).status, 403);
  });

  t2("certificates expire, QR is served, refresher renews", async () => {
    const u = client(), anon = client();
    await u("POST", "/api/auth/signup", { name: "Exp", email: `exp${stamp}@t.cd`, password: "password1", path: "contractor" });
    const cert = await passPath(u, "contractor");
    assert.ok(new Date(cert.expires_at) > new Date(Date.now() + 300 * 864e5));
    assert.equal((await anon("GET", `/api/certs/verify/${cert.code}`)).body.status, "valid");
    const qr = await anon("GET", `/api/certs/${cert.code}/qr.svg`);
    assert.ok(qr.ct.includes("svg") && qr.body.includes("<svg"));
    assert.equal((await u("GET", "/api/refresher/contractor")).body.error, "not_due");
    await q("update certificates set expires_at = now() - interval '1 day' where code=$1", [cert.code]);
    assert.equal((await anon("GET", `/api/certs/verify/${cert.code}`)).body.status, "expired");
    const rq = await u("GET", "/api/refresher/contractor");
    assert.equal(rq.body.q.length, modulesFor("contractor").length);
    const right = modulesFor("contractor").map((m) => m.q[1][2]);
    const wrong = right.map((a) => (a + 1) % 3);
    assert.equal((await u("POST", "/api/refresher/contractor", { answers: wrong })).body.passed, false);
    const ok = await u("POST", "/api/refresher/contractor", { answers: right });
    assert.equal(ok.body.passed, true);
    assert.equal(ok.body.cert.status, "valid");
    assert.equal(ok.body.cert.code, cert.code, "same code, so printed QR cards keep working");
  });

  t2("mine sees approved contractor workers only", async () => {
    const mine = client(), con = client(), cw = client(), stranger = client();
    await mine("POST", "/api/auth/signup", { name: "Mine Admin", email: `m${stamp}@t.cd`, password: "password1" });
    await mine("POST", "/api/orgs", { name: "Big Mine", kind: "mine" });
    const partner = (await mine("GET", "/api/orgs/team")).body.org.partner_code;
    assert.match(partner, /^P[A-Z0-9]{7}$/);
    await con("POST", "/api/auth/signup", { name: "Con Admin", email: `c${stamp}@t.cd`, password: "password1", path: "contractor" });
    await con("POST", "/api/orgs", { name: "Kivu Drilling", kind: "contractor" });
    const ccode = (await con("GET", "/api/orgs/team")).body.org.invite_code;
    await cw("POST", "/api/auth/signup", { name: "Driller One", email: `d${stamp}@t.cd`, password: "password1", path: "contractor", invite: ccode });
    await passPath(cw, "contractor");
    assert.equal((await con("POST", "/api/orgs/links", { code: "PNOPE123" })).body.error, "partner_invalid");
    assert.equal((await con("POST", "/api/orgs/links", { code: partner })).status, 201);
    assert.equal((await con("POST", "/api/orgs/links", { code: partner })).body.error, "already_linked");
    assert.equal((await mine("GET", "/api/orgs/contractors")).body.length, 0, "nothing visible before approval");
    const links = (await mine("GET", "/api/orgs/links")).body;
    const pend = links.asMine.find((l) => l.name === "Kivu Drilling");
    assert.equal(pend.status, "pending");
    assert.equal((await con("POST", `/api/orgs/links/${pend.id}/approve`)).status, 404, "contractor cannot approve itself");
    assert.equal((await mine("POST", `/api/orgs/links/${pend.id}/approve`)).status, 200);
    const list = (await mine("GET", "/api/orgs/contractors")).body;
    assert.equal(list[0].name, "Kivu Drilling");
    assert.equal(list[0].valid, 1);
    assert.equal(list[0].none, 1);
    assert.ok(!JSON.stringify(list).includes("@"), "no emails shared");
    assert.equal((await stranger("GET", "/api/orgs/contractors")).status, 401);
    assert.equal((await con("DELETE", `/api/orgs/links/${pend.id}`)).status, 200);
    assert.equal((await mine("GET", "/api/orgs/contractors")).body.length, 0);
  });
}

if (process.env.DATABASE_URL) {
  const { CLAUSES } = await import("../server/clauses.js");
  const { MODULES } = await import("../server/content.js");
  const { test: t3 } = await import("node:test");
  t3("clause guide: every entry complete in both languages, every lesson reference resolves", () => {
    for (const [id, c] of Object.entries(CLAUSES)) {
      for (const k of ["t", "r", "e", "x"]) {
        assert.ok(Array.isArray(c[k]) && c[k][0] && c[k][1], `${id}.${k}`);
      }
    }
    const resolve = (id) => { let k = id; while (k) { if (CLAUSES[k]) return k; if (!k.includes(".")) return null; k = k.slice(0, k.lastIndexOf(".")); } return null; };
    for (const m of MODULES) for (const card of m.c) for (let tok of card[2].split(",")) {
      tok = tok.trim().replace(/^A\./, "").replace(/\s+[a-z]\)?$/, "");
      const ids = /[–-]/.test(tok) ? [tok.split(/\s*[–-]\s*/)[0]] : [tok];
      for (const id of ids) assert.ok(resolve(id), `${m.id}: ${card[2]}`);
    }
  });
}
