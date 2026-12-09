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
