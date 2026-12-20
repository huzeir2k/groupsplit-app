-- Shared groups.
--
-- Apps never write to these tables directly. Every write goes through a function
-- below, which checks the caller and keeps each expense and its splits together.
-- IDs are text because older app versions created IDs that are not UUIDs.

create table public.groups (
  id text primary key check (length(id) between 1 and 100),
  name text not null check (length(name) between 1 and 200),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  owner_id text not null,
  created_at timestamptz not null,
  deleted_at timestamptz,
  -- Goes up with every change, so apps only need to listen to this table
  revision bigint not null default 1
);

create table public.members (
  id text primary key check (length(id) between 1 and 100),
  group_id text not null references public.groups (id) on delete cascade,
  user_id text not null check (length(user_id) between 1 and 100),
  -- Empty for people added by name, set once someone joins as that person
  account_id uuid references auth.users (id) on delete set null,
  name text not null check (length(name) between 1 and 200),
  role text not null check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null,
  removed_at timestamptz,
  unique (group_id, user_id)
);
create unique index members_one_per_account on public.members (group_id, account_id)
  where account_id is not null;
create index members_account on public.members (account_id);

create table public.expenses (
  id text primary key check (length(id) between 1 and 100),
  group_id text not null references public.groups (id) on delete cascade,
  title text not null check (length(title) between 1 and 500),
  total_amount numeric not null check (total_amount > 0),
  spent_on date not null,
  paid_by text not null,
  split_type text not null check (split_type in ('equal', 'exact', 'percent')),
  created_by text not null,
  created_at timestamptz not null,
  deleted_at timestamptz,
  foreign key (group_id, paid_by) references public.members (group_id, user_id)
);
create index expenses_group on public.expenses (group_id);

create table public.splits (
  expense_id text not null references public.expenses (id) on delete cascade,
  group_id text not null,
  user_id text not null,
  share_amount numeric not null check (share_amount >= 0),
  percent numeric check (percent between 0 and 100),
  primary key (expense_id, user_id),
  foreign key (group_id, user_id) references public.members (group_id, user_id)
);

create table public.payments (
  id text primary key check (length(id) between 1 and 100),
  group_id text not null references public.groups (id) on delete cascade,
  user_id text not null,
  to_user_id text not null,
  amount numeric not null check (amount >= 0),
  method text not null check (length(method) <= 50),
  note text check (length(note) <= 500),
  created_at timestamptz not null,
  deleted_at timestamptz,
  check (user_id <> to_user_id),
  foreign key (group_id, user_id) references public.members (group_id, user_id),
  foreign key (group_id, to_user_id) references public.members (group_id, user_id)
);
create index payments_group on public.payments (group_id);

create table public.invites (
  code text primary key,
  group_id text not null references public.groups (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz
);

-- A change whose reply got lost is sent again; this stops it applying twice
create table public.applied_changes (
  id text primary key check (length(id) between 1 and 100),
  account_id uuid not null references auth.users (id) on delete cascade,
  applied_at timestamptz not null default now()
);

create table public.failed_invite_attempts (
  account_id uuid not null references auth.users (id) on delete cascade,
  attempted_at timestamptz not null default now()
);
create index failed_invite_attempts_recent on public.failed_invite_attempts (account_id, attempted_at);

-- Helpers -------------------------------------------------------------------

create function public.is_group_member(p_group_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members
    where group_id = p_group_id and account_id = auth.uid() and removed_at is null
  );
$$;

create function public.iso(p_time timestamptz) returns text
language sql immutable set search_path = '' as $$
  select to_char(p_time at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;

create function public.member_is_involved(p_group_id text, p_user_id text) returns boolean
language sql stable set search_path = '' as $$
  select exists (
      select 1 from public.expenses e
      where e.group_id = p_group_id and e.deleted_at is null and e.paid_by = p_user_id)
    or exists (
      select 1 from public.splits s join public.expenses e on e.id = s.expense_id
      where e.group_id = p_group_id and e.deleted_at is null and s.user_id = p_user_id)
    or exists (
      select 1 from public.payments p
      where p.group_id = p_group_id and p.deleted_at is null
        and p_user_id in (p.user_id, p.to_user_id));
$$;

create function public.member_balance(p_group_id text, p_user_id text) returns numeric
language sql stable set search_path = '' as $$
  select
    coalesce((select sum(total_amount) from public.expenses
      where group_id = p_group_id and deleted_at is null and paid_by = p_user_id), 0)
    - coalesce((select sum(s.share_amount) from public.splits s
      join public.expenses e on e.id = s.expense_id
      where e.group_id = p_group_id and e.deleted_at is null and s.user_id = p_user_id), 0)
    + coalesce((select sum(case when user_id = p_user_id then amount else -amount end)
      from public.payments
      where group_id = p_group_id and deleted_at is null
        and p_user_id in (user_id, to_user_id)), 0);
$$;

-- Lock the group so changes to it apply one at a time, and check the caller
create function public.lock_my_group(p_group_id text) returns public.groups
language plpgsql set search_path = '' as $$
declare
  v_group public.groups;
begin
  select * into v_group from public.groups where id = p_group_id for update;
  -- One message for both cases, so outsiders can't learn which groups exist
  if v_group.id is null or v_group.deleted_at is not null
     or not public.is_group_member(p_group_id) then
    raise exception 'You no longer have access to this group';
  end if;
  return v_group;
end;
$$;

-- Reading -------------------------------------------------------------------

create function public.get_my_groups() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'group', jsonb_build_object(
      'id', g.id, 'name', g.name, 'currency', g.currency, 'owner_id', g.owner_id,
      'created_at', public.iso(g.created_at), 'shared', true),
    'users', (select jsonb_agg(jsonb_build_object(
        'id', m.user_id, 'name', m.name, 'is_offline', m.account_id is null,
        'created_at', public.iso(m.joined_at)) order by m.id)
      from public.members m where m.group_id = g.id and m.removed_at is null),
    'memberships', (select jsonb_agg(jsonb_build_object(
        'id', m.id, 'user_id', m.user_id, 'group_id', g.id, 'role', m.role,
        'joined_at', public.iso(m.joined_at), 'claimed', m.account_id is not null,
        'is_me', m.account_id is not distinct from auth.uid()) order by m.id)
      from public.members m where m.group_id = g.id and m.removed_at is null),
    'expenses', coalesce((select jsonb_agg(jsonb_build_object(
        'id', e.id, 'group_id', g.id, 'title', e.title, 'total_amount', e.total_amount,
        'spent_on', e.spent_on, 'paid_by', e.paid_by, 'split_type', e.split_type,
        'created_by', e.created_by, 'created_at', public.iso(e.created_at)) order by e.id)
      from public.expenses e where e.group_id = g.id and e.deleted_at is null), '[]'),
    'splits', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', s.expense_id || '-' || s.user_id, 'expense_id', s.expense_id,
        'user_id', s.user_id, 'share_amount', s.share_amount, 'percent', s.percent))
        order by s.expense_id, s.user_id)
      from public.splits s join public.expenses e on e.id = s.expense_id
      where e.group_id = g.id and e.deleted_at is null), '[]'),
    'transactions', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
        'id', p.id, 'group_id', g.id, 'user_id', p.user_id, 'to_user_id', p.to_user_id,
        'amount', p.amount, 'method', p.method, 'note', p.note,
        'created_at', public.iso(p.created_at))) order by p.id)
      from public.payments p where p.group_id = g.id and p.deleted_at is null), '[]')
  ) order by g.created_at, g.id), '[]')
  from public.groups g
  where g.deleted_at is null and public.is_group_member(g.id);
$$;

-- Writing -------------------------------------------------------------------

-- Apply one edit made in the app, all or nothing. `p_change` has the shape of
-- `Change` in src/utils/changes.ts. Sharing a group for the first time is simply
-- a change that contains the whole group.
create function public.apply_change(p_change_id text, p_group_id text, p_change jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_account uuid := auth.uid();
  v_group public.groups;
  v_put jsonb := coalesce(p_change -> 'put', '{}');
  v_remove jsonb := coalesce(p_change -> 'remove', '{}');
  v_item jsonb;
  v_id text;
  v_member public.members;
  v_expense public.expenses;
  v_decimals int;
  v_shares numeric;
begin
  if v_account is null then
    raise exception 'Sign in first';
  end if;
  if exists (select 1 from public.applied_changes where id = p_change_id and account_id = v_account) then
    return;
  end if;

  -- Share: the group doesn't exist yet, and the caller becomes its owner
  if not exists (select 1 from public.groups where id = p_group_id) then
    select value into v_item from jsonb_array_elements(coalesce(v_put -> 'groups', '[]'))
      where value ->> 'id' = p_group_id;
    if v_item is null then
      raise exception 'You no longer have access to this group';
    end if;
    insert into public.groups (id, name, currency, owner_id, created_at)
    values (p_group_id, v_item ->> 'name', v_item ->> 'currency', v_item ->> 'owner_id',
      (v_item ->> 'created_at')::timestamptz);
    insert into public.members (id, group_id, user_id, account_id, name, role, joined_at)
    select m.value ->> 'id', p_group_id, m.value ->> 'user_id', v_account, u.value ->> 'name',
      'owner', (m.value ->> 'joined_at')::timestamptz
    from jsonb_array_elements(v_put -> 'memberships') m
    join jsonb_array_elements(v_put -> 'users') u on u.value ->> 'id' = m.value ->> 'user_id'
    where m.value ->> 'user_id' = v_item ->> 'owner_id';
  end if;

  v_group := public.lock_my_group(p_group_id);
  v_decimals := case when v_group.currency = 'JPY' then 0 else 2 end;

  update public.groups g
  set name = coalesce(
      (select value ->> 'name' from jsonb_array_elements(coalesce(v_put -> 'groups', '[]'))
        where value ->> 'id' = p_group_id), g.name),
    revision = revision + 1
  where g.id = p_group_id;

  -- People: added by name, or renamed
  for v_item in select value from jsonb_array_elements(coalesce(v_put -> 'memberships', '[]')) loop
    insert into public.members (id, group_id, user_id, name, role, joined_at)
    select v_item ->> 'id', p_group_id, v_item ->> 'user_id', u.value ->> 'name', 'member',
      (v_item ->> 'joined_at')::timestamptz
    from jsonb_array_elements(v_put -> 'users') u
    where u.value ->> 'id' = v_item ->> 'user_id'
    on conflict (group_id, user_id) do nothing;
  end loop;
  for v_item in select value from jsonb_array_elements(coalesce(v_put -> 'users', '[]')) loop
    update public.members set name = v_item ->> 'name'
    where group_id = p_group_id and user_id = v_item ->> 'id'
      and (account_id is null or account_id = v_account);
  end loop;

  -- Expenses. A delete beats an edit: an edit to a deleted expense is dropped.
  for v_item in select value from jsonb_array_elements(coalesce(v_put -> 'expenses', '[]')) loop
    select * into v_expense from public.expenses where id = v_item ->> 'id';
    if v_expense.id is not null and v_expense.group_id <> p_group_id then
      raise exception 'This expense belongs to another group';
    end if;
    continue when v_expense.deleted_at is not null;

    if exists (
      select 1 from (
        select v_item ->> 'paid_by' as user_id
        union
        select s.value ->> 'user_id' from jsonb_array_elements(coalesce(v_put -> 'splits', '[]')) s
        where s.value ->> 'expense_id' = v_item ->> 'id'
      ) used
      where not exists (
        select 1 from public.members m
        where m.group_id = p_group_id and m.user_id = used.user_id and m.removed_at is null)
    ) then
      raise exception '"%" includes someone who is no longer in the group', v_item ->> 'title';
    end if;

    insert into public.expenses (id, group_id, title, total_amount, spent_on, paid_by, split_type,
      created_by, created_at)
    values (v_item ->> 'id', p_group_id, v_item ->> 'title', (v_item ->> 'total_amount')::numeric,
      (v_item ->> 'spent_on')::date, v_item ->> 'paid_by', v_item ->> 'split_type',
      v_item ->> 'created_by', (v_item ->> 'created_at')::timestamptz)
    on conflict (id) do update set title = excluded.title, total_amount = excluded.total_amount,
      spent_on = excluded.spent_on, paid_by = excluded.paid_by, split_type = excluded.split_type;

    delete from public.splits where expense_id = v_item ->> 'id';
    insert into public.splits (expense_id, group_id, user_id, share_amount, percent)
    select v_item ->> 'id', p_group_id, s.value ->> 'user_id', (s.value ->> 'share_amount')::numeric,
      (s.value ->> 'percent')::numeric
    from jsonb_array_elements(coalesce(v_put -> 'splits', '[]')) s
    where s.value ->> 'expense_id' = v_item ->> 'id';

    select sum(share_amount) into v_shares from public.splits where expense_id = v_item ->> 'id';
    if v_shares is distinct from (v_item ->> 'total_amount')::numeric
       or exists (select 1 from public.splits where expense_id = v_item ->> 'id'
         and share_amount <> round(share_amount, v_decimals)) then
      raise exception 'The shares of "%" don''t add up to its total', v_item ->> 'title';
    end if;
  end loop;
  for v_id in select jsonb_array_elements_text(coalesce(v_remove -> 'expenses', '[]')) loop
    update public.expenses set deleted_at = now()
    where id = v_id and group_id = p_group_id and deleted_at is null;
  end loop;

  -- Payments are only added or undone, never edited
  for v_item in select value from jsonb_array_elements(coalesce(v_put -> 'transactions', '[]')) loop
    if (v_item ->> 'amount')::numeric <> round((v_item ->> 'amount')::numeric, v_decimals) then
      raise exception 'This payment has too many decimals';
    end if;
    if (select count(*) from public.members where group_id = p_group_id and removed_at is null
        and user_id in (v_item ->> 'user_id', v_item ->> 'to_user_id')) <> 2 then
      raise exception 'This payment includes someone who is no longer in the group';
    end if;
    insert into public.payments (id, group_id, user_id, to_user_id, amount, method, note, created_at)
    values (v_item ->> 'id', p_group_id, v_item ->> 'user_id', v_item ->> 'to_user_id',
      (v_item ->> 'amount')::numeric, v_item ->> 'method', v_item ->> 'note',
      (v_item ->> 'created_at')::timestamptz)
    on conflict (id) do nothing;
  end loop;
  for v_id in select jsonb_array_elements_text(coalesce(v_remove -> 'transactions', '[]')) loop
    update public.payments set deleted_at = now()
    where id = v_id and group_id = p_group_id and deleted_at is null;
  end loop;

  for v_id in select jsonb_array_elements_text(coalesce(v_remove -> 'memberships', '[]')) loop
    select * into v_member from public.members
    where id = v_id and group_id = p_group_id and removed_at is null;
    continue when v_member.id is null;
    if v_member.account_id is not null then
      raise exception '% uses the app and can''t be removed here', v_member.name;
    end if;
    if public.member_is_involved(p_group_id, v_member.user_id) then
      raise exception '% is part of an expense or payment', v_member.name;
    end if;
    update public.members set removed_at = now() where id = v_id;
  end loop;

  insert into public.applied_changes (id, account_id) values (p_change_id, v_account);
end;
$$;

create function public.delete_group(p_group_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_my_group(p_group_id);
  if not exists (select 1 from public.members
      where group_id = p_group_id and account_id = auth.uid() and role = 'owner') then
    raise exception 'Only the owner can delete this group';
  end if;
  update public.groups set deleted_at = now(), revision = revision + 1 where id = p_group_id;
end;
$$;

-- Leaving keeps the person's name and history in the group, without the account
create function public.leave_group(p_group_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.members;
begin
  perform public.lock_my_group(p_group_id);
  select * into v_member from public.members where group_id = p_group_id and account_id = auth.uid();
  if v_member.role = 'owner' then
    raise exception 'The owner can''t leave. Delete the group instead.';
  end if;
  if public.member_balance(p_group_id, v_member.user_id) <> 0 then
    raise exception 'Settle your balance before leaving';
  end if;
  update public.members set account_id = null where id = v_member.id;
  update public.groups set revision = revision + 1 where id = p_group_id;
end;
$$;

create function public.remove_access(p_group_id text, p_user_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_my_group(p_group_id);
  if not exists (select 1 from public.members
      where group_id = p_group_id and account_id = auth.uid() and role = 'owner') then
    raise exception 'Only the owner can remove someone''s access';
  end if;
  update public.members set account_id = null
  where group_id = p_group_id and user_id = p_user_id and role <> 'owner';
  -- Otherwise they could rejoin with the code they already have
  update public.invites set revoked_at = now() where group_id = p_group_id and revoked_at is null;
  update public.groups set revision = revision + 1 where id = p_group_id;
end;
$$;

-- Invites -------------------------------------------------------------------

-- A new code replaces the old one
create function public.create_invite(p_group_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  -- 32 characters, without the lookalikes 0/O and 1/I
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  v_code text := '';
  v_position int;
  v_expires timestamptz;
begin
  perform public.lock_my_group(p_group_id);
  -- Bytes 6 and 8 of a UUID are partly fixed, so skip them
  foreach v_position in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
    v_code := v_code || substr(v_alphabet, get_byte(v_bytes, v_position) % 32 + 1, 1);
  end loop;
  update public.invites set revoked_at = now() where group_id = p_group_id and revoked_at is null;
  insert into public.invites (code, group_id) values (v_code, p_group_id)
  returning expires_at into v_expires;
  return jsonb_build_object('code', v_code, 'expires_at', public.iso(v_expires));
end;
$$;

create function public.revoke_invite(p_group_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.lock_my_group(p_group_id);
  update public.invites set revoked_at = now() where group_id = p_group_id and revoked_at is null;
end;
$$;

-- Returns the group a code opens, or null. Failures are counted and returned
-- rather than raised, because raising would also undo the count.
create function public.check_invite(p_code text, out group_id text, out error text)
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  -- One check at a time per account, so parallel guesses can't dodge the limit
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  if (select count(*) from public.failed_invite_attempts f
      where f.account_id = auth.uid() and f.attempted_at > now() - interval '15 minutes') >= 10 then
    error := 'Too many tries. Wait 15 minutes and try again.';
    return;
  end if;
  select i.group_id into check_invite.group_id
  from public.invites i join public.groups g on g.id = i.group_id
  where i.code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'))
    and i.revoked_at is null and i.expires_at > now() and g.deleted_at is null;
  if check_invite.group_id is null then
    insert into public.failed_invite_attempts (account_id) values (auth.uid());
    error := 'This code is wrong or has expired.';
  end if;
end;
$$;

create function public.preview_invite(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_check record;
begin
  v_check := public.check_invite(p_code);
  if v_check.error is not null then
    return jsonb_build_object('error', v_check.error);
  end if;
  return (select jsonb_build_object(
      'group_id', g.id, 'name', g.name, 'already_member', public.is_group_member(g.id),
      'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'name', m.name)
          order by m.joined_at, m.name)
        from public.members m
        where m.group_id = g.id and m.account_id is null and m.removed_at is null), '[]'))
    from public.groups g where g.id = v_check.group_id);
end;
$$;

-- Join as someone already listed (p_user_id), or as a new person (p_name)
create function public.join_group(p_code text, p_user_id text default null, p_name text default null)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_check record;
  v_member_id text;
begin
  v_check := public.check_invite(p_code);
  if v_check.error is not null then
    return jsonb_build_object('error', v_check.error);
  end if;
  perform 1 from public.groups where id = v_check.group_id for update;
  if public.is_group_member(v_check.group_id) then
    return jsonb_build_object('group_id', v_check.group_id);
  end if;

  if p_user_id is not null then
    update public.members set account_id = auth.uid()
    where group_id = v_check.group_id and user_id = p_user_id
      and account_id is null and removed_at is null
    returning id into v_member_id;
    if v_member_id is null then
      return jsonb_build_object('error', 'Someone else has already joined as this person.');
    end if;
  else
    insert into public.members (id, group_id, user_id, account_id, name, role, joined_at)
    values (gen_random_uuid()::text, v_check.group_id, gen_random_uuid()::text, auth.uid(),
      trim(p_name), 'member', now());
  end if;
  update public.groups set revision = revision + 1 where id = v_check.group_id;
  return jsonb_build_object('group_id', v_check.group_id);
end;
$$;

-- Access --------------------------------------------------------------------

alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.expenses enable row level security;
alter table public.splits enable row level security;
alter table public.payments enable row level security;
alter table public.invites enable row level security;
alter table public.applied_changes enable row level security;
alter table public.failed_invite_attempts enable row level security;

revoke all on all tables in schema public from anon, authenticated;

-- Only so that Realtime can tell members their group changed. Everything else,
-- including invites, is readable through the functions alone.
grant select on public.groups to authenticated;
create policy "Members can see their groups" on public.groups
  for select to authenticated using (public.is_group_member(id));

-- Supabase lets everyone call new functions by default, so close them all first
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_group_member(text),
  public.get_my_groups(),
  public.apply_change(text, text, jsonb),
  public.delete_group(text),
  public.leave_group(text),
  public.remove_access(text, text),
  public.create_invite(text),
  public.revoke_invite(text),
  public.preview_invite(text),
  public.join_group(text, text, text)
to authenticated;

alter publication supabase_realtime add table public.groups;
