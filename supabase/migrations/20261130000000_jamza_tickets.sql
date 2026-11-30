-- JAMZA! ticketing: orders paid directly to the organisers (MoMo / bank), confirmed in the admin.
--
-- Flow:  order (pending) → buyer submits their payment reference (submitted)
--        → an admin checks the money arrived and confirms (confirmed: tickets issued, emailed)
--        or rejects it (rejected: any discount code is released).
--
-- Prices, sales windows, capacity and discount codes are all enforced here, in the database, so
-- nothing the browser sends can change what a ticket costs. Visitors never read these tables
-- directly: they go through the security-definer functions below, which need the order's private
-- key (in the buyer's order link) or a ticket's code.
--
-- Safe to re-run. Run once in the Supabase SQL Editor.
begin;

-- ---------- Ticket types ----------
create table if not exists public.jamza_ticket_types (
  id text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name text not null check (length(btrim(name)) between 1 and 60),
  price numeric(10,2) not null check (price >= 0),
  note text not null default '' check (length(note) <= 80),
  starts_at timestamptz,
  ends_at timestamptz,
  capacity integer check (capacity is null or capacity >= 0),
  online boolean not null default true,          -- can be bought on the site
  group_discount boolean not null default false, -- 5% off for 4 or more
  visible boolean not null default true,
  sort integer not null default 100,
  updated_at timestamptz not null default now()
);

insert into public.jamza_ticket_types (id, name, price, note, starts_at, ends_at, capacity, online, group_discount, visible, sort) values
  ('student',   'Student',              55,  'Till 18 Dec · student ID at the gate', null, '2026-12-18T23:59:59Z', null, true,  false, true, 1),
  ('regular',   'Regular',              100, 'Till 18 Dec',                         null, '2026-12-18T23:59:59Z', null, true,  true,  true, 2),
  ('vip',       'VIP',                  200, 'Till 18 Dec',                         null, '2026-12-18T23:59:59Z', null, true,  true,  true, 3),
  ('gate',      'At the Gate',          120, '19 Dec only',                         '2026-12-19T00:00:00Z', null, null, false, false, true, 4),
  ('community', 'Break Time Community', 75,  '25% off · community code',            null, '2026-12-18T23:59:59Z', null, false, false, true, 5)
on conflict (id) do nothing;

-- ---------- Orders & tickets ----------
create table if not exists public.jamza_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  access_key uuid not null default gen_random_uuid(),
  ticket_type text not null references public.jamza_ticket_types(id),
  quantity integer not null check (quantity between 1 and 10),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  voucher_id text references public.jamza_vouchers(id) on delete set null,
  name text not null check (length(btrim(name)) between 1 and 100),
  email text not null check (length(email) between 3 and 200),
  phone text not null check (length(btrim(phone)) between 3 and 30),
  status text not null default 'pending' check (status in ('pending','submitted','confirmed','rejected')),
  payer_name text check (payer_name is null or length(payer_name) <= 100),
  payer_number text check (payer_number is null or length(payer_number) <= 40),
  payment_ref text check (payment_ref is null or length(payment_ref) <= 60),
  submitted_at timestamptz,
  confirmed_at timestamptz,
  confirmed_by uuid,
  reject_reason text check (reject_reason is null or length(reject_reason) <= 300),
  email_sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists jamza_orders_status on public.jamza_orders (status, created_at desc);
create index if not exists jamza_orders_email on public.jamza_orders (lower(email), created_at desc);
-- One payment can only pay for one order.
create unique index if not exists jamza_orders_payment_ref on public.jamza_orders (upper(payment_ref))
  where payment_ref is not null and status <> 'rejected';

create table if not exists public.jamza_tickets (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.jamza_orders(id) on delete cascade,
  code text not null unique,
  seat integer not null,            -- 1..quantity within the order
  checked_in_at timestamptz,
  checked_in_by uuid,
  created_at timestamptz not null default now(),
  unique (order_id, seat)
);

-- Admin-only table access. Visitors use the functions below.
do $$
declare t text;
begin
  foreach t in array array['jamza_ticket_types','jamza_orders','jamza_tickets'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists jamza_admin_manage on public.%I', t);
    execute format('create policy jamza_admin_manage on public.%I for all to authenticated using ((select public.jamza_is_admin())) with check ((select public.jamza_is_admin()))', t);
  end loop;
end;
$$;
-- Ticket types are public information (prices on the site).
grant select on public.jamza_ticket_types to anon;
drop policy if exists jamza_public_read on public.jamza_ticket_types;
create policy jamza_public_read on public.jamza_ticket_types for select to anon, authenticated using (visible);

-- ---------- Helpers ----------
-- Seats held by a ticket type: confirmed and submitted orders, plus pending ones from the last 48h.
create or replace function public.jamza_ticket_held(p_type text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(quantity), 0)::integer from public.jamza_orders
  where ticket_type = p_type
    and (status in ('confirmed','submitted') or (status = 'pending' and created_at > now() - interval '48 hours'));
$$;
revoke all on function public.jamza_ticket_held(text) from public, anon, authenticated;

-- What's on sale right now (for the checkout page).
create or replace function public.jamza_ticket_availability()
returns table (id text, on_sale boolean, remaining integer)
language sql stable security definer set search_path = '' as $$
  select t.id,
         t.online and t.visible
           and (t.starts_at is null or t.starts_at <= now())
           and (t.ends_at is null or t.ends_at >= now()),
         case when t.capacity is null then null else greatest(t.capacity - public.jamza_ticket_held(t.id), 0) end
  from public.jamza_ticket_types t;
$$;
revoke all on function public.jamza_ticket_availability() from public;
grant execute on function public.jamza_ticket_availability() to anon, authenticated;

-- ---------- Create an order ----------
create or replace function public.jamza_create_order(
  p_type text, p_quantity integer, p_name text, p_email text, p_phone text, p_code text default null
) returns table (reference text, access_key uuid, total numeric)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  t public.jamza_ticket_types;
  v public.jamza_vouchers;
  v_mail text := lower(btrim(coalesce(p_email,'')));
  v_code text := nullif(upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g')), '');
  v_qty integer := coalesce(p_quantity, 0);
  v_unit numeric(10,2);
  v_discount numeric(10,2) := 0;
  v_ref text;
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  o public.jamza_orders;
begin
  if length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30
     or v_qty not between 1 and 10 then
    raise exception 'Please check your details and the number of tickets.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('jamza-order:' || v_mail, 0));
  if (select count(*) from public.jamza_orders where lower(email) = v_mail and created_at > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many orders. Please wait 15 minutes.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.jamza_orders where created_at > now() - interval '1 minute') >= 60 then
    raise exception 'Too many orders right now. Please try again in a minute.' using errcode = 'P0001';
  end if;

  select * into t from public.jamza_ticket_types where id = p_type;
  if not found or not t.online or not t.visible then
    raise exception 'That ticket isn’t on sale online.' using errcode = 'P0001';
  end if;
  if (t.starts_at is not null and t.starts_at > now()) or (t.ends_at is not null and t.ends_at < now()) then
    raise exception 'That ticket isn’t on sale right now.' using errcode = 'P0001';
  end if;

  -- Serialise orders per ticket type so capacity can't be oversold.
  perform pg_advisory_xact_lock(hashtextextended('jamza-type:' || t.id, 0));
  if t.capacity is not null and public.jamza_ticket_held(t.id) + v_qty > t.capacity then
    raise exception 'Not enough % tickets left.', t.name using errcode = 'P0001';
  end if;

  v_unit := t.price;

  -- Discount code: a voucher with a price sets the ticket price. One ticket per person.
  if v_code is not null then
    select * into v from public.jamza_vouchers where code = v_code for update;
    if not found or v.price is null then
      insert into public.jamza_voucher_attempts(ok) values (false);
      raise exception 'That code isn’t valid for online tickets.' using errcode = 'P0001';
    end if;
    if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
      raise exception 'That code has expired.' using errcode = 'P0001';
    end if;
    if v.uses >= v.max_uses then
      raise exception 'That code has been fully used.' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
      raise exception 'You’ve already used this code.' using errcode = 'P0001';
    end if;
    if v_qty <> 1 then
      raise exception 'Discount codes are for one ticket per person.' using errcode = 'P0001';
    end if;
    if v.price < v_unit then v_unit := v.price; end if;
    update public.jamza_vouchers set uses = uses + 1 where id = v.id;
    insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
    insert into public.jamza_voucher_attempts(ok) values (true);
  elsif t.group_discount and v_qty >= 4 then
    v_discount := round(v_unit * v_qty * 0.05, 2);
  end if;

  loop
    v_ref := 'JMZ-' || (
      select string_agg(substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.jamza_orders x where x.reference = v_ref);
  end loop;

  insert into public.jamza_orders (reference, ticket_type, quantity, unit_price, discount, total, voucher_id, name, email, phone)
  values (v_ref, t.id, v_qty, v_unit, v_discount, v_unit * v_qty - v_discount, v.id, btrim(p_name), v_mail, btrim(p_phone))
  returning * into o;

  return query select o.reference, o.access_key, o.total;
end;
$$;
revoke all on function public.jamza_create_order(text,integer,text,text,text,text) from public;
grant execute on function public.jamza_create_order(text,integer,text,text,text,text) to anon, authenticated;

-- ---------- Read an order (buyer's private link) ----------
create or replace function public.jamza_get_order(p_reference text, p_key uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'reference', o.reference, 'status', o.status, 'name', o.name, 'email', o.email,
    'ticketType', o.ticket_type, 'ticketName', t.name, 'quantity', o.quantity,
    'unitPrice', o.unit_price, 'discount', o.discount, 'total', o.total,
    'code', (select vv.code from public.jamza_vouchers vv where vv.id = o.voucher_id),
    'payerName', o.payer_name, 'payerNumber', o.payer_number, 'paymentRef', o.payment_ref,
    'submittedAt', o.submitted_at, 'confirmedAt', o.confirmed_at, 'rejectReason', o.reject_reason,
    'createdAt', o.created_at,
    'tickets', case when o.status = 'confirmed' then coalesce((
      select jsonb_agg(jsonb_build_object('code', k.code, 'seat', k.seat, 'checkedInAt', k.checked_in_at) order by k.seat)
      from public.jamza_tickets k where k.order_id = o.id), '[]'::jsonb) else '[]'::jsonb end
  )
  from public.jamza_orders o join public.jamza_ticket_types t on t.id = o.ticket_type
  where o.reference = upper(btrim(p_reference)) and o.access_key = p_key;
$$;
revoke all on function public.jamza_get_order(text,uuid) from public;
grant execute on function public.jamza_get_order(text,uuid) to anon, authenticated;

-- ---------- Buyer: "I've paid" ----------
create or replace function public.jamza_submit_payment(
  p_reference text, p_key uuid, p_payer_name text, p_payer_number text, p_payment_ref text
) returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.jamza_orders;
  v_ref text := upper(btrim(coalesce(p_payment_ref,'')));
begin
  if length(btrim(coalesce(p_payer_name,''))) not between 1 and 100
     or length(btrim(coalesce(p_payer_number,''))) not between 3 and 40
     or length(v_ref) not between 4 and 60 then
    raise exception 'Please fill in the payment details.' using errcode = '22023';
  end if;
  select * into o from public.jamza_orders where reference = upper(btrim(p_reference)) and access_key = p_key for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'confirmed'; end if;
  if exists (select 1 from public.jamza_orders x where upper(x.payment_ref) = v_ref and x.id <> o.id and x.status <> 'rejected') then
    return 'duplicate';
  end if;
  update public.jamza_orders
     set status = 'submitted', payer_name = btrim(p_payer_name), payer_number = btrim(p_payer_number),
         payment_ref = v_ref, submitted_at = now(), reject_reason = null
   where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_submit_payment(text,uuid,text,text,text) from public;
grant execute on function public.jamza_submit_payment(text,uuid,text,text,text) to anon, authenticated;

-- ---------- Read a ticket (ticket page / QR) ----------
create or replace function public.jamza_get_ticket(p_code text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'code', k.code, 'seat', k.seat, 'quantity', o.quantity, 'name', o.name,
    'ticketName', t.name, 'reference', o.reference, 'checkedInAt', k.checked_in_at
  )
  from public.jamza_tickets k
  join public.jamza_orders o on o.id = k.order_id and o.status = 'confirmed'
  join public.jamza_ticket_types t on t.id = o.ticket_type
  where k.code = upper(btrim(p_code));
$$;
revoke all on function public.jamza_get_ticket(text) from public;
grant execute on function public.jamza_get_ticket(text) to anon, authenticated;

-- ---------- Admin: confirm / reject / check in ----------
create or replace function public.jamza_confirm_order(p_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  o public.jamza_orders;
  i integer;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into o from public.jamza_orders where id = p_id for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'already'; end if;
  for i in 1..o.quantity loop
    insert into public.jamza_tickets (order_id, seat, code)
    values (o.id, i, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)))
    on conflict (order_id, seat) do nothing;
  end loop;
  update public.jamza_orders set status = 'confirmed', confirmed_at = now(), confirmed_by = auth.uid(), reject_reason = null where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_confirm_order(uuid) from public, anon;
grant execute on function public.jamza_confirm_order(uuid) to authenticated;

create or replace function public.jamza_reject_order(p_id uuid, p_reason text)
returns text language plpgsql security definer set search_path = '' as $$
declare o public.jamza_orders;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  select * into o from public.jamza_orders where id = p_id for update;
  if not found then return 'not-found'; end if;
  if o.status = 'confirmed' then return 'confirmed'; end if;
  if o.status = 'rejected' then return 'already'; end if;
  -- Give the discount code back so the buyer can use it on a new order.
  if o.voucher_id is not null then
    update public.jamza_vouchers set uses = greatest(uses - 1, 0) where id = o.voucher_id;
    delete from public.jamza_voucher_redemptions where voucher_id = o.voucher_id and email = lower(o.email);
  end if;
  update public.jamza_orders set status = 'rejected', reject_reason = nullif(left(btrim(coalesce(p_reason,'')), 300), '') where id = o.id;
  return 'ok';
end;
$$;
revoke all on function public.jamza_reject_order(uuid,text) from public, anon;
grant execute on function public.jamza_reject_order(uuid,text) to authenticated;

create or replace function public.jamza_check_in(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  k public.jamza_tickets;
  info jsonb;
begin
  if not public.jamza_is_admin() then raise exception 'Not allowed.' using errcode = '42501'; end if;
  info := public.jamza_get_ticket(p_code);
  if info is null then return jsonb_build_object('result', 'invalid'); end if;
  select * into k from public.jamza_tickets where code = upper(btrim(p_code)) for update;
  if k.checked_in_at is not null then
    return info || jsonb_build_object('result', 'already');
  end if;
  update public.jamza_tickets set checked_in_at = now(), checked_in_by = auth.uid() where id = k.id;
  return info || jsonb_build_object('result', 'ok', 'checkedInAt', now());
end;
$$;
revoke all on function public.jamza_check_in(text) from public, anon;
grant execute on function public.jamza_check_in(text) to authenticated;

-- Discount codes are now used at checkout; the voucher box only redeems free-ticket codes.
create or replace function public.jamza_redeem_voucher(p_code text, p_name text, p_email text, p_phone text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v public.jamza_vouchers;
  v_code text := upper(regexp_replace(coalesce(p_code,''), '\s', '', 'g'));
  v_mail text := lower(btrim(coalesce(p_email,'')));
begin
  if v_code !~ '^[A-Z0-9-]{4,24}$'
     or length(btrim(coalesce(p_name,''))) not between 1 and 100
     or v_mail !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or length(v_mail) > 200
     or length(btrim(coalesce(p_phone,''))) not between 3 and 30 then
    raise exception 'Please provide a valid code and contact details.' using errcode = '22023';
  end if;
  if (select count(*) from public.jamza_voucher_attempts where not ok and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'Too many attempts. Please try again later.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_mail, 0));
  if (select count(*) from public.jamza_messages where lower(email) = v_mail and date > now() - interval '15 minutes') >= 3 then
    raise exception 'Too many messages. Please wait 15 minutes.' using errcode = 'P0001';
  end if;

  select * into v from public.jamza_vouchers where jamza_vouchers.code = v_code for update;
  if not found then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'invalid';
  end if;
  if v.price is not null then
    return 'checkout';
  end if;
  if not v.active or (v.expires_at is not null and v.expires_at < (now() at time zone 'Africa/Accra')::date) then
    insert into public.jamza_voucher_attempts(ok) values (false);
    return 'expired';
  end if;
  if exists (select 1 from public.jamza_voucher_redemptions r where r.voucher_id = v.id and r.email = v_mail) then
    return 'already';
  end if;
  if v.uses >= v.max_uses then
    return 'used';
  end if;

  update public.jamza_vouchers set uses = uses + 1 where id = v.id;
  insert into public.jamza_voucher_redemptions(voucher_id, email) values (v.id, v_mail);
  insert into public.jamza_voucher_attempts(ok) values (true);
  insert into public.jamza_messages (kind,name,email,subject,message)
  values ('voucher', btrim(p_name), v_mail, 'Voucher ' || v_code || ' — ' || btrim(p_name),
          '[Ticket voucher]' || chr(10) || chr(10) || 'Voucher code: ' || v_code || chr(10)
          || 'Ticket: Free' || chr(10)
          || 'Full name: ' || btrim(p_name) || chr(10) || 'Phone / WhatsApp: ' || btrim(p_phone) || chr(10)
          || 'Claimed automatically (' || (v.uses + 1) || ' of ' || v.max_uses || '). Send their free ticket.');
  return 'ok';
end;
$$;
revoke all on function public.jamza_redeem_voucher(text,text,text,text) from public;
grant execute on function public.jamza_redeem_voucher(text,text,text,text) to anon, authenticated;

commit;
