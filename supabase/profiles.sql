-- BiJulia 顧客與管理者。
-- 在 BiJulia 自己的 Supabase SQL editor 執行一次。
-- 不要對別人的專案執行。
-- 環境變數（不要寫進 git）：
--   SUPABASE_URL
--   SUPABASE_ANON_KEY
-- 靜態網站沒有建置步驟，請把這兩個值填進 js/supabase.env.js。
--
-- Authentication → Providers → Email：關掉 Confirm email。一個電子郵件只能註冊一次。
-- Authentication → URL Configuration：加入
--   http://127.0.0.1:4173/account/
--   http://127.0.0.1:4173/account/?view=reset
--   以及正式網址的 /account/ 與 /account/?view=reset
--
-- 註冊當下就新增 public.profiles，不用等信箱驗證，也不用管理者核准。
-- 一般帳號的角色是 customer。只有 jiayiwu009@gmail.com 是 super_admin。
-- super_admin 可以把顧客設成 content_editor 或 administrator。
-- content_editor 負責 Outfit，也可以下單、看自己的訂單。不能改商品、存貨或別人的訂單，也不能看總覽或其他人的資料。
-- administrator 可以核准訂單、改商品、看總覽，不能改角色。
-- 訪客和每一種登入角色都可以下單。
-- 同一個電子郵件只能有一筆帳號、一組密碼。其他信箱不會自動變成管理者。
-- 訂單仍要店主在 /account/ 核准後才成立。帳號不用核准。
-- 會員等級只有管理者改得了，買滿三次會自動變成高級。
-- 一般顧客沒有會員優惠。一般會員是在社群分享商品後，下次免運。
-- 高級是買過三次的客人，作品 9 折，而且免運。滿 NT$2,000 仍人人免運。

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  role text not null default 'customer',
  name text not null default '',
  phone text not null default '',
  address text not null default '', -- 7-11 店名
  tier text not null default '一般顧客',
  purchase_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  constraint profiles_role_check check (role in ('pending', 'customer', 'content_editor', 'administrator', 'super_admin'))
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists role text not null default 'customer';
alter table public.profiles alter column role set default 'customer';
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists address text not null default '';
alter table public.profiles add column if not exists tier text not null default '一般顧客';
alter table public.profiles alter column tier set default '一般顧客';
alter table public.profiles add column if not exists purchase_history jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check check (role in ('pending', 'customer', 'content_editor', 'administrator', 'super_admin'));

create unique index if not exists profiles_email_key on public.profiles (email);
create index if not exists profiles_role_idx on public.profiles (role);

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon;
-- 已登入者只能改網站真的會寫的欄位。role 與 tier 仍由 trigger 限制，
-- 只有 super_admin 改得成。email、id、created_at 不開放，避免顧客自己改信箱。
revoke update on table public.profiles from authenticated;
grant select on table public.profiles to authenticated;
grant update (role, tier) on table public.profiles to authenticated;
revoke truncate, trigger, references on table public.profiles from authenticated;

create or replace function public.handle_user_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.email_confirmed_at is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.email_confirmed_at is null then
    return new;
  end if;
  insert into public.profiles (id, email, role, name, phone, address)
  values (
    new.id,
    coalesce(new.email, ''),
    case
      when lower(coalesce(new.email, '')) = 'jiayiwu009@gmail.com' then 'super_admin'
      else 'customer'
    end,
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'address', '')
  )
  on conflict (id) do update
    set role = 'super_admin'
    where lower(public.profiles.email) = 'jiayiwu009@gmail.com'
      and public.profiles.role is distinct from 'super_admin';
  return new;
end;
$$;

drop trigger if exists on_auth_user_verified on auth.users;
create trigger on_auth_user_verified
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_verified();

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text;
begin
  if new.role is not distinct from old.role then
    return new;
  end if;
  if new.role not in ('pending', 'customer', 'content_editor', 'administrator', 'super_admin') then
    raise exception 'invalid role';
  end if;
  -- 店主信箱驗證後可以成為最高管理者。顧客改不了自己的 email，所以不能走這條路。
  if lower(coalesce(new.email, old.email, '')) = 'jiayiwu009@gmail.com'
     and new.role = 'super_admin' then
    return new;
  end if;
  -- SQL editor 沒有登入者。匿名金鑰沒有 update 權限，不能走這條路。
  if auth.uid() is null then
    return new;
  end if;
  if lower(coalesce(new.email, old.email, '')) = 'jiayiwu009@gmail.com'
     and new.role is distinct from 'super_admin' then
    raise exception 'owner stays super_admin';
  end if;
  select p.role into actor from public.profiles as p where p.id = auth.uid();
  if actor is distinct from 'super_admin' then
    raise exception 'only super_admin can change role';
  end if;
  if new.role = 'super_admin' then
    raise exception 'only the owner can be super_admin';
  end if;
  if to_regclass('public.activity_log') is not null then
    insert into public.activity_log (actor_id, actor_role, action, target_table, target_id, detail)
    values (
      auth.uid(),
      actor,
      'role_updated',
      'profiles',
      new.id::text,
      jsonb_build_object('from', old.role, 'to', new.role)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role
  before update on public.profiles
  for each row execute function public.protect_profile_role();

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'super_admin'
  );
$$;

create or replace function public.protect_profile_tier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text;
begin
  if new.tier is not distinct from old.tier then
    return new;
  end if;
  if current_setting('bijulia.allow_tier', true) = '1'
     and old.tier = '一般會員'
     and new.tier = '一般顧客' then
    return new;
  end if;
  if new.tier not in ('一般顧客', '一般會員', '高級') then
    raise exception 'invalid tier';
  end if;
  if new.role in ('content_editor', 'administrator', 'super_admin')
     and new.tier is distinct from '高級' then
    raise exception 'special roles stay premium';
  end if;
  if auth.uid() is null then
    return new;
  end if;
  select p.role into actor from public.profiles as p where p.id = auth.uid();
  if actor is distinct from 'super_admin' and actor is distinct from 'administrator' then
    raise exception 'only staff can change tier';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_tier on public.profiles;
create trigger protect_profile_tier
  before update on public.profiles
  for each row execute function public.protect_profile_tier();

revoke all on function public.handle_user_verified() from public, anon, authenticated;
revoke all on function public.protect_profile_role() from public, anon, authenticated;
revoke all on function public.protect_profile_tier() from public, anon, authenticated;
revoke all on function public.is_super_admin() from public, anon;
grant execute on function public.is_super_admin() to authenticated;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('administrator', 'super_admin')
  );
$$;

revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

create or replace function public.is_outfit_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('content_editor', 'administrator', 'super_admin')
  );
$$;

revoke all on function public.is_outfit_editor() from public, anon;
grant execute on function public.is_outfit_editor() to authenticated;

drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (public.is_staff() and role is distinct from 'super_admin')
  );

drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin
  on public.profiles
  for update
  to authenticated
  using (
    id = auth.uid()
    or public.is_super_admin()
    or (public.is_staff() and role is distinct from 'super_admin')
  )
  with check (
    id = auth.uid()
    or public.is_super_admin()
    or (public.is_staff() and role is distinct from 'super_admin')
  );

update public.profiles
set role = 'super_admin'
where lower(email) = 'jiayiwu009@gmail.com'
  and role is distinct from 'super_admin';

update public.profiles
set role = 'customer'
where role = 'pending';

alter table public.profiles drop constraint if exists profiles_tier_check;

update public.profiles
set tier = '一般顧客'
where tier is null or tier = '一般' or tier not in ('一般顧客', '一般會員', '高級');

alter table public.profiles
  add constraint profiles_tier_check check (tier in ('一般顧客', '一般會員', '高級'));

-- 顧客下單寫進這裡，不寄信給賣家。只有管理者可以讀全部訂單並核准。
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  customer_id uuid references auth.users (id) on delete set null,
  name text not null,
  phone text not null,
  gmail text not null,
  store text not null,
  items jsonb not null default '[]'::jsonb,
  shipping integer not null default 0,
  total integer not null default 0,
  status text not null default 'pending',
  constraint orders_status_check check (status in ('pending', 'approved', 'recorded'))
);

alter table public.orders enable row level security;

revoke all on table public.orders from public, anon, authenticated;
grant insert on table public.orders to anon, authenticated;
grant select, update on table public.orders to authenticated;

alter table public.orders add column if not exists approved_at timestamptz;
alter table public.orders add column if not exists payment_status text not null default 'unpaid';
alter table public.orders drop constraint if exists orders_payment_check;
alter table public.orders
  add constraint orders_payment_check check (payment_status in ('unpaid', 'confirmed'));
alter table public.orders add column if not exists client_token text;
create unique index if not exists orders_client_token_idx
  on public.orders (client_token)
  where client_token is not null;

update public.orders
set payment_status = 'confirmed'
where status in ('approved', 'recorded')
  and payment_status is distinct from 'confirmed';

create or replace function public.orders_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  item_slug text;
  qty integer;
  color text;
  unit integer;
  goods integer := 0;
  discount integer := 0;
  ship integer := 0;
  rebuilt jsonb := '[]'::jsonb;
  product public.catalog%rowtype;
  buyer_tier text := '一般顧客';
  color_left integer;
begin
  new.customer_id := auth.uid();
  new.status := 'pending';
  new.approved_at := null;
  new.payment_status := 'unpaid';
  new.phone := regexp_replace(coalesce(new.phone, ''), '\D', '', 'g');
  new.gmail := lower(btrim(coalesce(new.gmail, '')));
  new.name := btrim(coalesce(new.name, ''));
  new.store := btrim(coalesce(new.store, ''));
  if new.phone !~ '^09[0-9]{8}$' then
    raise exception 'invalid phone';
  end if;
  if new.gmail !~ '@gmail\.com$' then
    raise exception 'invalid gmail';
  end if;
  if new.name = '' or new.store = '' then
    raise exception 'invalid recipient';
  end if;
  if auth.uid() is not null then
    select p.tier into buyer_tier
    from public.profiles as p
    where p.id = auth.uid();
    if buyer_tier is null then
      buyer_tier := '一般顧客';
    end if;
  end if;
  if jsonb_typeof(new.items) is distinct from 'array' or jsonb_array_length(new.items) = 0 then
    raise exception 'order needs items';
  end if;
  for item in select value from jsonb_array_elements(new.items)
  loop
    item_slug := btrim(coalesce(item->>'slug', ''));
    begin
      qty := (item->>'qty')::integer;
    exception when others then
      raise exception 'invalid item';
    end;
    color := nullif(btrim(coalesce(item->>'color', '')), '');
    if item_slug = '' or qty is null or qty < 1 or qty > 99 then
      raise exception 'invalid item';
    end if;
    select * into product from public.catalog where catalog.slug = item_slug for update;
    if not found or product.listed is distinct from true then
      raise exception 'unavailable';
    end if;
    unit := product.price;
    if product.color_stock is not null then
      if color is null or not (product.color_stock ? color) then
        raise exception 'invalid color';
      end if;
      color_left := coalesce((product.color_stock->>color)::integer, 0);
      if color_left < qty then
        raise exception 'insufficient stock';
      end if;
      product.color_stock := jsonb_set(product.color_stock, array[color], to_jsonb(color_left - qty), false);
      select coalesce(sum(value::integer), 0)::integer into color_left from jsonb_each_text(product.color_stock);
      product.stock := color_left;
      update public.catalog
        set color_stock = product.color_stock, stock = product.stock
        where catalog.slug = item_slug;
    else
      if product.stock is null or product.stock < qty then
        raise exception 'insufficient stock';
      end if;
      update public.catalog
        set stock = catalog.stock - qty
        where catalog.slug = item_slug;
    end if;
    goods := goods + unit * qty;
    rebuilt := rebuilt || jsonb_build_array(jsonb_build_object(
      'slug', item_slug,
      'name', case
        when color is null then product.name
        when color = 'black' then product.name || ' (Black)'
        when color = 'mint' then product.name || ' (Mint)'
        when color = 'blue' then product.name || ' (Blue)'
        else product.name || ' (' || color || ')'
      end,
      'qty', qty,
      'price', unit * qty,
      'currency', 'TWD',
      'category', product.category,
      'color', coalesce(color, '')
    ));
  end loop;
  if buyer_tier = '高級' and goods > 0 then
    discount := round(goods * 0.1)::integer;
  end if;
  if goods = 0 then
    ship := 0;
  elsif buyer_tier in ('高級', '一般會員') or goods >= 2000 then
    ship := 0;
  else
    ship := 60;
  end if;
  new.items := rebuilt;
  new.shipping := ship;
  new.total := greatest(goods - discount, 0) + ship;
  if auth.uid() is not null and buyer_tier = '一般會員' then
    perform set_config('bijulia.allow_tier', '1', true);
    update public.profiles
      set tier = '一般顧客'
      where id = auth.uid()
        and tier = '一般會員';
    perform set_config('bijulia.allow_tier', '', true);
  end if;
  return new;
end;
$$;

drop trigger if exists orders_on_insert on public.orders;
create trigger orders_on_insert
  before insert on public.orders
  for each row execute function public.orders_on_insert();

revoke all on function public.orders_on_insert() from public, anon, authenticated;

create or replace function public.orders_on_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.customer_id is distinct from old.customer_id
     or new.items is distinct from old.items
     or new.shipping is distinct from old.shipping
     or new.total is distinct from old.total
     or new.name is distinct from old.name
     or new.phone is distinct from old.phone
     or new.gmail is distinct from old.gmail
     or new.store is distinct from old.store
     or new.created_at is distinct from old.created_at
     or new.client_token is distinct from old.client_token then
    raise exception 'order details are fixed';
  end if;
  if old.status = 'pending' and new.status = 'approved' then
    if new.approved_at is null then
      new.approved_at := now();
    end if;
    new.payment_status := 'confirmed';
    return new;
  end if;
  if old.status = 'approved' and new.status = 'recorded' then
    new.approved_at := old.approved_at;
    new.payment_status := 'confirmed';
    return new;
  end if;
  raise exception 'invalid order transition';
end;
$$;

drop trigger if exists orders_on_update on public.orders;
create trigger orders_on_update
  before update on public.orders
  for each row execute function public.orders_on_update();

revoke all on function public.orders_on_update() from public, anon, authenticated;

drop policy if exists orders_insert_pending on public.orders;
create policy orders_insert_pending
  on public.orders
  for insert
  to anon, authenticated
  with check (status = 'pending');

drop policy if exists orders_select_own_or_admin on public.orders;
create policy orders_select_own_or_admin
  on public.orders
  for select
  to authenticated
  using (public.is_staff() or customer_id = auth.uid());

drop policy if exists orders_admin_approve on public.orders;
create policy orders_admin_approve
  on public.orders
  for update
  to authenticated
  using (public.is_staff() and status = 'pending')
  with check (public.is_staff() and status = 'approved');

-- 已建立的資料庫要把狀態檢查放寬，寄出完成通知後才能改成 recorded。
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check check (status in ('pending', 'approved', 'recorded'));

alter table public.orders add column if not exists approved_at timestamptz;

create index if not exists orders_approved_at_idx
  on public.orders (approved_at)
  where status in ('approved', 'recorded');

drop policy if exists orders_admin_record on public.orders;
create policy orders_admin_record
  on public.orders
  for update
  to authenticated
  using (public.is_staff() and status = 'approved')
  with check (public.is_staff() and status = 'recorded');

-- 管理者在 Gmail 手動寄出確認信後，再確認歸檔。
-- 這不是 API 驗證寄送成功。只有 staff 可以呼叫。
create or replace function public.mark_confirmation_sent(order_id uuid)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  current_row public.orders;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if not public.is_staff() then
    raise exception 'only staff can archive orders';
  end if;
  select * into current_row
  from public.orders
  where id = order_id;
  if current_row.id is null then
    raise exception 'order not found';
  end if;
  if current_row.status is distinct from 'approved' then
    raise exception 'order is not approved';
  end if;
  perform public.log_activity(
    'confirmation_marked_sent',
    'orders',
    current_row.id::text,
    jsonb_build_object(
      'order_id', current_row.id::text,
      'method', 'gmail_manual',
      'api_verified', false,
      'before', jsonb_build_object('status', current_row.status),
      'after', jsonb_build_object('status', current_row.status),
      'result', 'marked_sent_manually'
    )
  );
  update public.orders
    set status = 'recorded'
    where id = order_id
      and status = 'approved'
    returning * into current_row;
  if current_row.id is null or current_row.status is distinct from 'recorded' then
    raise exception 'order was not archived';
  end if;
  return current_row;
end;
$$;

revoke all on function public.mark_confirmation_sent(uuid) from public, anon;
grant execute on function public.mark_confirmation_sent(uuid) to authenticated;

-- 管理者改存貨、上傳新商品。訪客可以讀，不能改。
create table if not exists public.catalog (
  slug text primary key,
  name text not null,
  price integer not null default 0 check (price >= 0),
  currency text not null default 'TWD',
  category text not null default 'necklace' check (category in ('necklace', 'sticker')),
  stock integer not null default 0 check (stock >= 0),
  -- color_stock：貼紙各顏色的數量，例如 {"black":2,"mint":0,"blue":4}。stock 是合計。空值代表只有一個共用存貨。
  color_stock jsonb,
  image text not null default '',
  description text not null default '',
  -- listed 為 false 就是下架，商店、搜尋和首頁不再顯示。存貨可以是空的，避免沒填數量時被存成 0。
  listed boolean not null default true,
  -- 後台上傳時可同時存中文與英文。name / description 仍保留，給舊的讀取方式。
  name_zh text not null default '',
  name_en text not null default '',
  description_zh text not null default '',
  description_en text not null default '',
  created_at timestamptz not null default now()
);

alter table public.catalog add column if not exists color_stock jsonb;
alter table public.catalog add column if not exists listed boolean not null default true;
alter table public.catalog add column if not exists name_zh text not null default '';
alter table public.catalog add column if not exists name_en text not null default '';
alter table public.catalog add column if not exists description_zh text not null default '';
alter table public.catalog add column if not exists description_en text not null default '';

update public.catalog
set
  name_en = case when coalesce(name_en, '') = '' then coalesce(name, '') else name_en end,
  description_zh = case when coalesce(description_zh, '') = '' then coalesce(description, '') else description_zh end
where coalesce(name_en, '') = '' or coalesce(description_zh, '') = '';
alter table public.catalog alter column stock drop not null;
alter table public.catalog alter column stock drop default;

alter table public.catalog enable row level security;

revoke all on table public.catalog from public, anon, authenticated;
grant select on table public.catalog to anon, authenticated;
grant insert, update on table public.catalog to authenticated;

drop policy if exists catalog_public_read on public.catalog;
create policy catalog_public_read
  on public.catalog
  for select
  to anon
  using (listed = true);

drop policy if exists catalog_listed_or_staff on public.catalog;
create policy catalog_listed_or_staff
  on public.catalog
  for select
  to authenticated
  using (listed = true or public.is_staff());

drop policy if exists catalog_admin_insert on public.catalog;
create policy catalog_admin_insert
  on public.catalog
  for insert
  to authenticated
  with check (public.is_staff());

drop policy if exists catalog_admin_update on public.catalog;
create policy catalog_admin_update
  on public.catalog
  for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

insert into storage.buckets (id, name, public)
values ('catalog', 'catalog', true)
on conflict (id) do update set public = true;

drop policy if exists catalog_photo_read on storage.objects;
create policy catalog_photo_read
  on storage.objects
  for select
  to public
  using (bucket_id = 'catalog');

drop policy if exists catalog_photo_insert on storage.objects;
create policy catalog_photo_insert
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'catalog'
    and (
      public.is_staff()
      or (public.is_outfit_editor() and name like 'outfits/%')
    )
  );

drop policy if exists catalog_photo_update on storage.objects;
create policy catalog_photo_update
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'catalog'
    and (
      public.is_staff()
      or (public.is_outfit_editor() and name like 'outfits/%')
    )
  )
  with check (
    bucket_id = 'catalog'
    and (
      public.is_staff()
      or (public.is_outfit_editor() and name like 'outfits/%')
    )
  );

-- 管理者上架穿搭照。訪客只能看已上架的。
create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null default '',
  image text not null,
  listed boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.outfits enable row level security;

revoke all on table public.outfits from public, anon, authenticated;
grant select on table public.outfits to anon, authenticated;
grant insert, update on table public.outfits to authenticated;

drop policy if exists outfits_public_read on public.outfits;
create policy outfits_public_read
  on public.outfits
  for select
  to anon, authenticated
  using (listed = true);

drop policy if exists outfits_admin_read on public.outfits;
create policy outfits_admin_read
  on public.outfits
  for select
  to authenticated
  using (public.is_outfit_editor());

drop policy if exists outfits_admin_insert on public.outfits;
create policy outfits_admin_insert
  on public.outfits
  for insert
  to authenticated
  with check (public.is_outfit_editor());

drop policy if exists outfits_admin_update on public.outfits;
create policy outfits_admin_update
  on public.outfits
  for update
  to authenticated
  using (public.is_outfit_editor())
  with check (public.is_outfit_editor());

-- 操作紀錄只由 trigger 寫入。管理者可以讀，顧客不能寫。
create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_role text not null default '',
  action text not null,
  target_table text not null,
  target_id text not null,
  detail jsonb not null default '{}'::jsonb
);

alter table public.activity_log enable row level security;
revoke all on table public.activity_log from public, anon, authenticated;
grant select on table public.activity_log to authenticated;

drop policy if exists activity_staff_read on public.activity_log;
create policy activity_staff_read
  on public.activity_log
  for select
  to authenticated
  using (public.is_staff());

create index if not exists activity_log_created_idx
  on public.activity_log (created_at desc);

create or replace function public.log_activity(action text, target_table text, target_id text, detail jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text := '';
begin
  select p.role into actor from public.profiles as p where p.id = auth.uid();
  insert into public.activity_log (actor_id, actor_role, action, target_table, target_id, detail)
  values (auth.uid(), coalesce(actor, ''), action, target_table, target_id, coalesce(detail, '{}'::jsonb));
end;
$$;

revoke all on function public.log_activity(text, text, text, jsonb) from public, anon, authenticated;

create or replace function public.orders_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  history jsonb;
  already boolean := false;
  counted integer;
  buyer_role text;
  buyer_tier text;
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(
      'order_created',
      'orders',
      new.id::text,
      jsonb_build_object(
        'total', new.total,
        'shipping', new.shipping,
        'status', new.status,
        'before', null,
        'after', jsonb_build_object('status', new.status),
        'result', 'created'
      )
    );
    return new;
  end if;
  if old.status = 'pending' and new.status = 'approved' then
    perform public.log_activity(
      'payment_confirmed',
      'orders',
      new.id::text,
      jsonb_build_object('payment_status', new.payment_status)
    );
    perform public.log_activity(
      'order_approved',
      'orders',
      new.id::text,
      jsonb_build_object(
        'before', jsonb_build_object('status', old.status),
        'after', jsonb_build_object('status', new.status),
        'result', 'approved'
      )
    );
    if new.customer_id is not null then
      select coalesce(p.purchase_history, '[]'::jsonb), p.role, p.tier
        into history, buyer_role, buyer_tier
      from public.profiles as p
      where p.id = new.customer_id;
      select exists (
        select 1
        from jsonb_array_elements(history) as item
        where item.value->>'order_id' = new.id::text
      ) into already;
      if not already then
        history := history || jsonb_build_array(jsonb_build_object(
          'order_id', new.id::text,
          'at', new.created_at,
          'name', new.name,
          'phone', new.phone,
          'gmail', new.gmail,
          'store', new.store,
          'items', new.items,
          'shipping', new.shipping,
          'total', new.total
        ));
        update public.profiles
          set purchase_history = history
          where id = new.customer_id;
      end if;
      counted := public.approved_order_count(new.customer_id);
      if buyer_role = 'customer' and counted >= 3 and buyer_tier is distinct from '高級' then
        update public.profiles
          set tier = '高級'
          where id = new.customer_id
            and role = 'customer';
      end if;
    end if;
    return new;
  end if;
  if old.status = 'approved' and new.status = 'recorded' then
    perform public.log_activity(
      'order_completed',
      'orders',
      new.id::text,
      jsonb_build_object(
        'before', jsonb_build_object('status', old.status),
        'after', jsonb_build_object('status', new.status),
        'result', 'recorded'
      )
    );
  end if;
  return new;
end;
$$;

drop trigger if exists orders_after_write on public.orders;
create trigger orders_after_write
  after insert or update on public.orders
  for each row execute function public.orders_after_write();

revoke all on function public.orders_after_write() from public, anon, authenticated;

create or replace function public.catalog_after_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  kind text;
begin
  if tg_op = 'INSERT' then
    kind := 'product_created';
  elsif new.listed is distinct from old.listed and new.listed = false then
    kind := 'product_removed';
  elsif new.stock is distinct from old.stock or new.color_stock is distinct from old.color_stock then
    kind := 'inventory_updated';
  else
    kind := 'product_updated';
  end if;
  perform public.log_activity(kind, 'catalog', new.slug, jsonb_build_object('name', new.name, 'stock', new.stock, 'listed', new.listed, 'price', new.price));
  return new;
end;
$$;

drop trigger if exists catalog_after_write on public.catalog;
create trigger catalog_after_write
  after insert or update on public.catalog
  for each row execute function public.catalog_after_write();

revoke all on function public.catalog_after_write() from public, anon, authenticated;

-- 登入後的購物車。沒有登入的袋子仍留在瀏覽器。
create table if not exists public.carts (
  customer_id uuid primary key references auth.users (id) on delete cascade,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.carts enable row level security;
revoke all on table public.carts from public, anon, authenticated;
grant select, insert, update on table public.carts to authenticated;

drop policy if exists carts_own on public.carts;
create policy carts_own
  on public.carts
  for all
  to authenticated
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

-- 顧客申請成為管理者或內容編輯。審核前仍是顧客。
create table if not exists public.admin_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid references public.profiles (id),
  result text not null default '',
  requested_role text not null default 'administrator'
);

alter table public.admin_applications
  add column if not exists requested_role text not null default 'administrator';
alter table public.admin_applications
  drop constraint if exists admin_applications_requested_role_check;
alter table public.admin_applications
  add constraint admin_applications_requested_role_check
  check (requested_role in ('administrator', 'content_editor'));

create unique index if not exists admin_applications_one_pending
  on public.admin_applications (applicant_id)
  where status = 'pending';
create index if not exists admin_applications_created_idx
  on public.admin_applications (created_at desc);

alter table public.admin_applications enable row level security;
revoke all on table public.admin_applications from public, anon, authenticated;
grant select on table public.admin_applications to authenticated;

drop policy if exists admin_applications_select_own_or_super on public.admin_applications;
create policy admin_applications_select_own_or_super
  on public.admin_applications
  for select
  to authenticated
  using (applicant_id = auth.uid() or public.is_super_admin());

create or replace function public.approved_order_count(profile_id uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.orders
  where customer_id = profile_id
    and status in ('approved', 'recorded');
$$;

create or replace function public.sync_role_tier()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  counted integer;
begin
  if new.role in ('content_editor', 'administrator', 'super_admin') then
    if new.tier is distinct from '高級' then
      update public.profiles set tier = '高級' where id = new.id;
    end if;
    return new;
  end if;
  if old.role in ('content_editor', 'administrator', 'super_admin')
     and new.role = 'customer' then
    counted := public.approved_order_count(new.id);
    update public.profiles
      set tier = case when counted >= 3 then '高級' else '一般顧客' end
      where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_role_tier on public.profiles;
create trigger sync_role_tier
  after update of role on public.profiles
  for each row execute function public.sync_role_tier();

drop function if exists public.apply_admin_application();

create or replace function public.apply_admin_application(requested_role text default 'administrator')
returns public.admin_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
  created public.admin_applications;
  wanted text;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  wanted := case
    when requested_role = 'content_editor' then 'content_editor'
    when requested_role = 'administrator' then 'administrator'
    else null
  end;
  if wanted is null then
    raise exception 'invalid requested role';
  end if;
  select p.role into actor_role from public.profiles as p where p.id = auth.uid();
  if actor_role is distinct from 'customer' then
    raise exception 'only customers can apply';
  end if;
  if exists (
    select 1 from public.admin_applications
    where applicant_id = auth.uid() and status = 'pending'
  ) then
    raise exception 'application already pending';
  end if;
  insert into public.admin_applications (applicant_id, status, result, requested_role)
  values (auth.uid(), 'pending', 'pending', wanted)
  returning * into created;
  perform public.log_activity(
    'admin_application_submitted',
    'admin_applications',
    created.id::text,
    jsonb_build_object(
      'applicant_id', created.applicant_id,
      'requested_role', created.requested_role,
      'before', jsonb_build_object('role', actor_role, 'status', null),
      'after', jsonb_build_object('role', actor_role, 'status', 'pending', 'requested_role', created.requested_role),
      'result', 'pending'
    )
  );
  return created;
end;
$$;

create or replace function public.review_admin_application(application_id uuid, decision text)
returns public.admin_applications
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text;
  current_row public.admin_applications;
  applicant_role text;
  next_status text;
  next_role text;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select p.role into actor_role from public.profiles as p where p.id = auth.uid();
  if actor_role is distinct from 'super_admin' then
    raise exception 'only super_admin can review applications';
  end if;
  next_status := case when decision = 'approved' then 'approved' when decision = 'rejected' then 'rejected' else null end;
  if next_status is null then
    raise exception 'invalid decision';
  end if;
  select * into current_row
  from public.admin_applications
  where id = application_id
  for update;
  if not found or current_row.status is distinct from 'pending' then
    raise exception 'application is not pending';
  end if;
  next_role := case
    when current_row.requested_role = 'content_editor' then 'content_editor'
    else 'administrator'
  end;
  select p.role into applicant_role from public.profiles as p where p.id = current_row.applicant_id;
  if next_status = 'approved' then
    if applicant_role is distinct from 'customer' then
      raise exception 'applicant is no longer a customer';
    end if;
    update public.profiles
      set role = next_role
      where id = current_row.applicant_id
        and role = 'customer';
  end if;
  update public.admin_applications
    set status = next_status,
        reviewed_at = now(),
        reviewer_id = auth.uid(),
        result = next_status
    where id = current_row.id
    returning * into current_row;
  perform public.log_activity(
    case when next_status = 'approved' then 'admin_application_approved' else 'admin_application_rejected' end,
    'admin_applications',
    current_row.id::text,
    jsonb_build_object(
      'applicant_id', current_row.applicant_id,
      'requested_role', current_row.requested_role,
      'before', jsonb_build_object('role', applicant_role, 'status', 'pending'),
      'after', jsonb_build_object(
        'role', case when next_status = 'approved' then next_role else applicant_role end,
        'status', next_status
      ),
      'result', next_status
    )
  );
  return current_row;
end;
$$;

revoke all on function public.approved_order_count(uuid) from public, anon, authenticated;
revoke all on function public.sync_role_tier() from public, anon, authenticated;
revoke all on function public.apply_admin_application(text) from public, anon;
grant execute on function public.apply_admin_application(text) to authenticated;
revoke all on function public.review_admin_application(uuid, text) from public, anon;
grant execute on function public.review_admin_application(uuid, text) to authenticated;

update public.profiles
set tier = '高級'
where role in ('content_editor', 'administrator', 'super_admin')
  and tier is distinct from '高級';

insert into public.activity_log (actor_id, actor_role, action, target_table, target_id, detail)
select
  null,
  'system',
  'order_created',
  'orders',
  o.id::text,
  jsonb_build_object(
    'total', o.total,
    'shipping', o.shipping,
    'status', o.status,
    'before', null,
    'after', jsonb_build_object('status', o.status),
    'result', 'created',
    'backfill', true
  )
from public.orders as o
where not exists (
  select 1 from public.activity_log as a
  where a.action = 'order_created' and a.target_id = o.id::text
);

insert into public.activity_log (actor_id, actor_role, action, target_table, target_id, detail)
select
  null,
  'system',
  'order_approved',
  'orders',
  o.id::text,
  jsonb_build_object(
    'before', jsonb_build_object('status', 'pending'),
    'after', jsonb_build_object('status', o.status),
    'result', 'approved',
    'backfill', true
  )
from public.orders as o
where o.status in ('approved', 'recorded')
  and not exists (
    select 1 from public.activity_log as a
    where a.action = 'order_approved' and a.target_id = o.id::text
  );

-- 既有商品補進 catalog。已有的列不改價格，也不改存貨。
insert into public.catalog (slug, name, price, currency, category, stock, image, description, listed)
values
  ('lace-butterfly-choker', 'Lace Butterfly Choker', 650, 'TWD', 'necklace', 0, '/images/products/lace-butterfly-choker.jpg', '淺藍色蕾絲頸圈，中間是一只鏤空蝴蝶，下面綴著三顆綠色珠子。', true),
  ('button-lace-choker', 'Button Lace Choker', 530, 'TWD', 'necklace', 0, '/images/products/button-lace-choker.jpg', '淺藍色蕾絲，小圓環上吊著鈕扣與貝殼圓片。', true),
  ('ivory-lace-cross', 'Ivory Lace Cross', 780, 'TWD', 'necklace', 0, '/images/products/ivory-lace-cross.jpg', '象牙色蕾絲頸圈，綴著珍珠垂飾與一只小小的鏤空十字架。', true),
  ('lace-fan-choker', 'Lace Fan Choker', 1100, 'TWD', 'necklace', 0, '/images/products/lace-fan-choker.jpg', '象牙色蕾絲頸圈，中間是一只扇形吊飾，旁邊垂著珍珠。', true),
  ('lock-and-key-chain', 'Lock and Key Chain', 600, 'TWD', 'necklace', 0, '/images/products/lock-and-key-chain.jpg', '鏤空鏈條，鎖與鑰匙一起戴在身上。', true),
  ('comb-and-chair-chain', 'Comb and Chair Chain', 600, 'TWD', 'necklace', 0, '/images/products/comb-and-chair-chain-cover-2.jpg', '銀色鏈條，梳子與椅子一起戴在身上。', true),
  ('button-chain-choker', 'Button Chain Choker', 900, 'TWD', 'necklace', 0, '/images/products/shell-disc-choker.jpg', '貝殼鈕扣與黑色鈕扣以銀色圓環相連，貼著脖子戴。', true),
  ('button-drop-necklace', 'Button Drop Necklace', 920, 'TWD', 'necklace', 0, '/images/products/button-drop-necklace.jpg', '長鏈上散著細小的珠子，末端是鈕扣與貝殼組成的垂飾。', true),
  ('shell-sticker', 'Shell Sticker', 50, 'TWD', 'sticker', 0, '/images/stickers/shell-sticker-clear.png', 'BiJulia 的貝殼，印成貼紙。可選黑色、薄荷綠或藍色。三張 NT$50。', true)
on conflict (slug) do nothing;
