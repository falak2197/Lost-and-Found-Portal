-- Phase 2. Run once in a new Supabase project's SQL Editor as postgres.
-- The transaction rolls back on conflict rather than replacing existing tables or policies.
begin;
create schema portal_private;
revoke all on schema portal_private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique check (email ~* '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$'),
  name text not null check (length(trim(name)) between 1 and 120),
  student_id text not null default '' check (length(student_id) <= 64),
  department text not null default '' check (length(department) <= 120),
  year text not null default '' check (length(year) <= 32),
  phone text not null default '' check (phone = '' or
    (phone ~ '^[+]?[0-9 ()-]+$' and length(regexp_replace(phone,'[^0-9]','','g')) between 7 and 15)),
  role text not null default 'student' check (role in ('student','admin')),
  suspended boolean not null default false,
  created_at timestamptz not null default now()
);

-- Allow personal and institutional addresses while keeping account emails fixed.
create function portal_private.enforce_domain() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or lower(new.email) !~ '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$'
     or (tg_op = 'UPDATE' and lower(new.email) is distinct from lower(old.email)) then
    raise exception 'A valid, fixed account email is required';
  end if;
  return new;
end $$;
create trigger portal_domain before insert or update of email on auth.users
for each row execute function portal_private.enforce_domain();

create function portal_private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare info jsonb := new.raw_user_meta_data;
begin
  insert into public.profiles(id,email,name,student_id,department,year,phone)
  values (new.id, lower(new.email), coalesce(nullif(trim(info->>'name'),''),'Student'),
    coalesce(info->>'student_id',''),coalesce(info->>'department',''),
    coalesce(info->>'year',''),coalesce(info->>'phone',''));
  return new;
end $$;
create trigger portal_profile after insert on auth.users
for each row execute function portal_private.create_profile();

-- Read the current account on every protected request, never trust editable metadata.
create function portal_private.current_role_name() returns text
language sql stable security definer set search_path = '' as $$
  select p.role from public.profiles p join auth.users u on u.id = p.id
  where p.id = auth.uid() and not p.suspended and u.email_confirmed_at is not null
    and p.email = lower(u.email) and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now())
$$;

create function public.set_student_suspended(target_id uuid, new_state boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if portal_private.current_role_name() is distinct from 'admin' then
    raise exception 'Admin required' using errcode = '42501';
  end if;
  update public.profiles set suspended = new_state
    where id = target_id and role = 'student' and id <> auth.uid();
  if not found then raise exception 'Student not found'; end if;
end $$;
revoke all on all functions in schema portal_private from public, anon, authenticated;
grant usage on schema portal_private to authenticated;
grant execute on function portal_private.current_role_name() to authenticated;
revoke all on function public.set_student_suspended(uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_student_suspended(uuid,boolean) to authenticated;

create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  type text not null check (type in ('lost','found')),
  item_name text not null check (length(trim(item_name)) between 1 and 160),
  category text not null check (category in ('electronics','documents','wallet','keys','bags','clothing','jewellery','books','bottle','other')),
  location text not null check (length(trim(location)) between 1 and 250),
  location_code text,
  date date not null check (date <= (now() at time zone 'Asia/Kolkata')::date),
  time time,
  description text not null check (length(trim(description)) between 1 and 3000),
  status text not null check (status in ('Lost','Found','Resolved')),
  flagged boolean not null default false,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = initcap(type) and resolved_at is null and resolved_by is null)
    or (status = 'Resolved' and resolved_at is not null))
);
create index items_feed on public.items(type,status,created_at desc);
create index items_owner on public.items(owner_id,created_at desc);
create index items_search on public.items(category,location_code,date);
create index items_resolver on public.items(resolved_by);

create table public.item_private_details (
  item_id uuid primary key references public.items(id) on delete cascade,
  exact_brand_model text, serial_number text, identifying_marks text, private_description text,
  contact_name text not null check (length(trim(contact_name)) between 1 and 120),
  contact_email text not null check (contact_email ~* '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$'),
  contact_phone text not null check (contact_phone ~ '^[+]?[0-9 ()-]+$' and
    length(regexp_replace(contact_phone,'[^0-9]','','g')) between 7 and 15),
  check (coalesce(nullif(trim(exact_brand_model),''),nullif(trim(identifying_marks),'')) is not null)
);
create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  item_id uuid references public.items(id) on delete set null,
  reported_user_id uuid references public.profiles(id) on delete set null,
  reported_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  reason text not null check (length(trim(reason)) between 5 and 2000),
  status text not null default 'Open' check (status in ('Open','Reviewed','Dismissed','Resolved','Rejected','Approved')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index moderation_queue on public.moderation_reports(status,created_at desc);
create index moderation_item on public.moderation_reports(item_id);
create index moderation_author on public.moderation_reports(reported_by);
create index moderation_target on public.moderation_reports(reported_user_id);
create index moderation_reviewer on public.moderation_reports(reviewed_by);
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid default auth.uid() references public.profiles(id) on delete set null,
  name text not null check (length(trim(name)) between 1 and 120),
  email text not null check (email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'),
  subject text not null check (length(trim(subject)) between 1 and 200),
  message text not null check (length(trim(message)) between 10 and 5000),
  created_at timestamptz not null default now()
);
create index messages_sender on public.contact_messages(sender_id);
create index messages_inbox on public.contact_messages(created_at desc);

alter table public.profiles enable row level security;
alter table public.items enable row level security;
alter table public.item_private_details enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.contact_messages enable row level security;
revoke all on public.profiles, public.items, public.item_private_details,
  public.moderation_reports, public.contact_messages from public, anon, authenticated;
grant select on public.profiles, public.items, public.item_private_details,
  public.moderation_reports, public.contact_messages to authenticated;
grant update(name,phone,student_id,department,year) on public.profiles to authenticated;
create policy profiles_read on public.profiles for select to authenticated using (
  (select portal_private.current_role_name()) = 'admin' or
  (id = (select auth.uid()) and (select portal_private.current_role_name()) = 'student'));
create policy profiles_edit on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select portal_private.current_role_name()) is not null)
  with check (id = (select auth.uid()) and (select portal_private.current_role_name()) is not null);

grant insert(type,item_name,category,location,location_code,date,time,description,status),
  update(item_name,category,location,location_code,date,time,description,status,resolved_at,resolved_by,flagged),
  delete on public.items to authenticated;
create policy listings_read on public.items for select to authenticated
  using ((select portal_private.current_role_name()) is not null);
create policy listings_insert on public.items for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select portal_private.current_role_name()) is not null);
create policy listings_edit on public.items for update to authenticated
  using ((select portal_private.current_role_name()) = 'admin' or
    (owner_id = (select auth.uid()) and (select portal_private.current_role_name()) = 'student'))
  with check ((select portal_private.current_role_name()) = 'admin' or
    (owner_id = (select auth.uid()) and (select portal_private.current_role_name()) = 'student'));
create policy listings_delete on public.items for delete to authenticated
  using ((select portal_private.current_role_name()) = 'admin' or
    (owner_id = (select auth.uid()) and (select portal_private.current_role_name()) = 'student'));

create function portal_private.guard_listing() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.flagged is distinct from new.flagged and portal_private.current_role_name() is distinct from 'admin' then
    raise exception 'Only staff can change moderation flags';
  end if;
  if old.status = 'Resolved' and (old.status,old.resolved_by,old.resolved_at) is distinct from
    (new.status,new.resolved_by,new.resolved_at) then raise exception 'Resolution is final'; end if;
  if old.status <> 'Resolved' and new.status = 'Resolved' then
    new.resolved_by := auth.uid();
    new.resolved_at := now();
  end if;
  return new;
end $$;
revoke all on function portal_private.guard_listing() from public, anon, authenticated;
create trigger guard_listing before update on public.items for each row execute function portal_private.guard_listing();

-- The same authorization applies to detail rows and the corresponding private JPEG.
create function portal_private.can_manage_item(item_key text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.items i where i.id::text = item_key
    and (i.owner_id = auth.uid() or portal_private.current_role_name() = 'admin'))
$$;
revoke all on function portal_private.can_manage_item(text) from public, anon;
grant execute on function portal_private.can_manage_item(text) to authenticated;
grant insert,delete,update(exact_brand_model,serial_number,identifying_marks,private_description,
  contact_name,contact_email,contact_phone) on public.item_private_details to authenticated;
create policy private_details on public.item_private_details for all to authenticated
  using (portal_private.can_manage_item(item_id::text))
  with check (portal_private.can_manage_item(item_id::text));

grant insert(item_id,reported_user_id,reason),update(status,reviewed_by) on public.moderation_reports to authenticated;
create policy submit_report on public.moderation_reports for insert to authenticated
  with check ((select portal_private.current_role_name()) is not null and reported_by = (select auth.uid())
    and (item_id is not null or reported_user_id is not null));
create policy inspect_reports on public.moderation_reports for select to authenticated
  using ((select portal_private.current_role_name()) = 'admin');
create policy review_reports on public.moderation_reports for update to authenticated
  using ((select portal_private.current_role_name()) = 'admin')
  with check ((select portal_private.current_role_name()) = 'admin' and reviewed_by = (select auth.uid()));
grant insert(name,email,subject,message) on public.contact_messages to authenticated;
create policy submit_message on public.contact_messages for insert to authenticated
  with check ((select portal_private.current_role_name()) is not null and sender_id = (select auth.uid()));
create policy read_inbox on public.contact_messages for select to authenticated
  using ((select portal_private.current_role_name()) = 'admin');

-- Object path: <item UUID>/proof.jpg. Remove proof before deleting an item.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('item-proofs','item-proofs',false,10485760,array['image/jpeg']);
create policy portal_proof_read on storage.objects for select to authenticated
  using (bucket_id = 'item-proofs' and name = split_part(name,'/',1) || '/proof.jpg'
    and portal_private.can_manage_item(split_part(name,'/',1)));
create policy portal_proof_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'item-proofs' and name = split_part(name,'/',1) || '/proof.jpg'
    and portal_private.can_manage_item(split_part(name,'/',1)));
create policy portal_proof_delete on storage.objects for delete to authenticated
  using (bucket_id = 'item-proofs' and portal_private.can_manage_item(split_part(name,'/',1)));
commit;
