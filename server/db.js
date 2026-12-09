import pg from "pg";
import crypto from "node:crypto";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add a Postgres database and set DATABASE_URL.");
  process.exit(1);
}

// Railway's internal Postgres URL does not use TLS; public proxy URLs do.
const needsSsl = /sslmode=require/.test(url) || process.env.PGSSL === "true";
export const pool = new pg.Pool({
  connectionString: url,
  ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

export const q = (text, params) => pool.query(text, params);

const SCHEMA = `
create table if not exists settings (
  key text primary key,
  value text not null
);
create table if not exists orgs (
  id serial primary key,
  name text not null,
  kind text not null default 'mine',
  invite_code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists users (
  id serial primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  lang text not null default 'en',
  path text not null default 'agent',
  org_id integer references orgs(id) on delete set null,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
create table if not exists attempts (
  id serial primary key,
  user_id integer not null references users(id) on delete cascade,
  module_id text not null,
  score integer not null,
  total integer not null,
  passed boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists attempts_user on attempts(user_id);
create table if not exists certificates (
  id serial primary key,
  code text not null unique,
  user_id integer not null references users(id) on delete cascade,
  path text not null,
  holder_name text not null,
  org_name text,
  issued_at timestamptz not null default now(),
  unique (user_id, path)
);
create table if not exists tutor_log (
  id serial primary key,
  user_id integer not null references users(id) on delete cascade,
  module_id text,
  question text not null,
  answer text,
  created_at timestamptz not null default now()
);
create index if not exists tutor_user_day on tutor_log(user_id, created_at);
`;

export async function migrate() {
  await q(SCHEMA);
}

// The signing secret is created once and kept in the database, so nobody has to
// paste a secret into the hosting dashboard. JWT_SECRET, if set, takes priority.
export async function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const fresh = crypto.randomBytes(48).toString("hex");
  await q("insert into settings(key,value) values('jwt_secret',$1) on conflict (key) do nothing", [fresh]);
  const r = await q("select value from settings where key='jwt_secret'");
  return r.rows[0].value;
}

export function code(len = 10) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading
  const bytes = crypto.randomBytes(len);
  let s = "";
  for (let i = 0; i < len; i++) s += abc[bytes[i] % abc.length];
  return s;
}
