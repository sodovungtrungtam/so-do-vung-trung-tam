-- Di 28/12/2026: ô "Liên hệ với Trưởng khu vực, Giám đốc Vùng".
-- Số điện thoại và hình KHÔNG để trong repo (repo công khai): quản lý Vùng nhập trong app,
-- chỉ anh em đã đăng nhập và được duyệt mới xem được.
create table if not exists public.lien_he (
  id text primary key default gen_random_uuid()::text,
  thu_tu int not null default 100,
  ten text not null check (length(trim(ten)) > 0),
  chuc text not null default 'Trưởng khu vực',
  sdt text not null default '',
  zalo text not null default '',
  fb text not null default '' check (fb = '' or fb like 'https://%'),
  hinh text not null default '' check (hinh = '' or (hinh like 'data:image/%' and length(hinh) < 400000)),
  cap_nhat_luc timestamptz not null default now()
);
alter table public.lien_he enable row level security;
drop policy if exists "anh em xem lien he" on public.lien_he;
create policy "anh em xem lien he" on public.lien_he for select using (public.la_anh_em());
drop policy if exists "quan ly sua lien he" on public.lien_he;
create policy "quan ly sua lien he" on public.lien_he for all
  using (public.la_quan_ly()) with check (public.la_quan_ly());
grant select, insert, update, delete on public.lien_he to authenticated;
grant all on public.lien_he to service_role;
