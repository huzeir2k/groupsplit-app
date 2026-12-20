import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

const migrations = new URL('../migrations/', import.meta.url);

/** An in-memory Postgres with the parts of Supabase the migrations rely on. */
export async function createDb() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create publication supabase_realtime;
  `);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  return db;
}

export async function createAccount(db, email) {
  const { rows } = await db.query(
    'insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id',
    [email]
  );
  return rows[0].id;
}

/** Run SQL the way Supabase does for a signed-in person (or nobody, for null). */
export function queryAs(db, accountId, sql, params = []) {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [accountId ?? '']);
    await tx.exec(`set local role ${accountId ? 'authenticated' : 'anon'}`);
    return (await tx.query(sql, params)).rows;
  });
}

const PARAMS = {
  get_my_groups: [],
  apply_change: ['p_change_id', 'p_group_id', 'p_change'],
  delete_group: ['p_group_id'],
  leave_group: ['p_group_id'],
  remove_access: ['p_group_id', 'p_user_id'],
  create_invite: ['p_group_id'],
  revoke_invite: ['p_group_id'],
  preview_invite: ['p_code'],
  join_group: ['p_code', 'p_user_id', 'p_name'],
};

/** Call a database function by name, like supabase.rpc() */
export async function rpc(db, accountId, name, args = {}) {
  const used = PARAMS[name].filter(p => args[p] !== undefined);
  const list = used.map((p, i) => `${p} => $${i + 1}`).join(', ');
  const values = used.map(p => args[p]);
  const rows = await queryAs(db, accountId, `select public.${name}(${list}) as result`, values);
  return rows[0].result;
}
