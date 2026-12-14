-- =============================================================
--  جداول برنامج حسابات المعدات
--  انسخ الملف ده كله والصقه في Supabase > SQL Editor > Run
-- =============================================================

create table if not exists public.equipment (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  type        text not null default 'excavator' check (type in ('excavator','truck','other')),
  code        text,
  notes       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.entries (
  id            uuid primary key default gen_random_uuid(),
  equipment_id  uuid not null references public.equipment(id) on delete cascade,
  kind          text not null check (kind in ('income','expense')),
  category      text,
  amount        numeric(14,2) not null check (amount >= 0),
  paid          numeric(14,2) not null default 0 check (paid >= 0),
  date          date not null default current_date,
  description   text,
  created_at    timestamptz not null default now()
);
create index if not exists entries_equipment_idx on public.entries(equipment_id);
create index if not exists entries_date_idx on public.entries(date);

create table if not exists public.partners (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text,
  notes       text,
  created_at  timestamptz not null default now()
);

create table if not exists public.shares (
  id            uuid primary key default gen_random_uuid(),
  partner_id    uuid not null references public.partners(id) on delete cascade,
  equipment_id  uuid not null references public.equipment(id) on delete cascade,
  share         numeric(9,6) not null check (share > 0 and share <= 1),
  created_at    timestamptz not null default now(),
  unique (partner_id, equipment_id)
);

-- -------------------------------------------------------------
--  الحماية: محدش يقدر يقرا أو يكتب غير اللي عامل دخول (Login)
-- -------------------------------------------------------------
alter table public.equipment enable row level security;
alter table public.entries   enable row level security;
alter table public.partners  enable row level security;
alter table public.shares    enable row level security;

drop policy if exists "logged in users" on public.equipment;
drop policy if exists "logged in users" on public.entries;
drop policy if exists "logged in users" on public.partners;
drop policy if exists "logged in users" on public.shares;

create policy "logged in users" on public.equipment for all to authenticated using (true) with check (true);
create policy "logged in users" on public.entries   for all to authenticated using (true) with check (true);
create policy "logged in users" on public.partners  for all to authenticated using (true) with check (true);
create policy "logged in users" on public.shares    for all to authenticated using (true) with check (true);
