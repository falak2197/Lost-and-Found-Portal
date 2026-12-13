-- Existing installations only. Preserve the trigger, account identity and access policies.
begin;
create or replace function portal_private.enforce_domain() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null or lower(new.email) !~ '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$'
     or (tg_op = 'UPDATE' and lower(new.email) is distinct from lower(old.email)) then
    raise exception 'A valid, fixed account email is required';
  end if;
  return new;
end $$;

alter table public.profiles
  drop constraint profiles_email_check,
  add constraint profiles_email_check check (email ~* '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$') not valid;

alter table public.item_private_details
  drop constraint item_private_details_contact_email_check,
  add constraint item_private_details_contact_email_check check (contact_email ~* '^[a-z0-9_!#$%&''*+/=?^`{|}~-]+([.][a-z0-9_!#$%&''*+/=?^`{|}~-]+)*@[a-z0-9]([a-z0-9-]*[a-z0-9])?([.][a-z0-9]([a-z0-9-]*[a-z0-9])?)*[.][a-z]{2,}$') not valid;

-- NOT VALID keeps historical rows intact and checks new inserts and updates.
commit;
