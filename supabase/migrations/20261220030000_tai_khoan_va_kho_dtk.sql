-- Sổ Đỏ Vùng Trung Tâm · tài khoản Gmail + kho tin Đại Thế Kỷ
-- Mang cách làm từ app Hoa Vinh City, nhưng chạy trên dự án Supabase RIÊNG của Sổ Đỏ.

create extension if not exists pg_trgm with schema extensions;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- =========================================================================
-- 1. Người dùng (đăng nhập bằng Gmail, Trợ lý Vùng duyệt)
--    Vai trò giống bản mẫu Sổ Đỏ:
--    ct = Chủ tịch · gdv = Giám đốc Vùng · tkv = Trưởng khu vực · tl = Trợ lý Vùng
--    sep = Sếp phòng · cg = Chuyên gia · ctv = Cộng tác viên
-- =========================================================================
create table if not exists public.nguoi_dung (
  id uuid primary key references auth.users(id) on delete cascade,
  gmail text unique,
  ho_ten text,
  sdt text,
  phong text,
  vai_tro text check (vai_tro in ('ct','gdv','tkv','tl','sep','cg','ctv')),
  trang_thai text not null default 'cho_duyet'
    check (trang_thai in ('cho_duyet','hoat_dong','tu_choi','tam_ngung')),
  nguoi_duyet_id uuid references public.nguoi_dung(id),
  duyet_luc timestamptz,
  tao_luc timestamptz default now(),
  cap_nhat_luc timestamptz default now()
);
alter table public.nguoi_dung enable row level security;

create or replace function public.vai_tro_cua_toi() returns text
language sql stable security definer set search_path = public as $$
  select vai_tro from public.nguoi_dung where id = auth.uid() and trang_thai = 'hoat_dong'
$$;
create or replace function public.la_anh_em() returns boolean
language sql stable security definer set search_path = public as $$
  select public.vai_tro_cua_toi() is not null
$$;
create or replace function public.la_quan_ly() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.vai_tro_cua_toi() in ('ct','gdv','tkv','tl'), false)
$$;

-- Gmail mới đăng nhập lần đầu → tạo hồ sơ chờ duyệt. Người ĐẦU TIÊN tự thành Trợ lý Vùng.
create or replace function public.tao_nguoi_dung_moi() returns trigger
language plpgsql security definer set search_path = public as $$
declare dau_tien boolean;
begin
  perform pg_advisory_xact_lock(20261220);
  select not exists (select 1 from public.nguoi_dung) into dau_tien;
  insert into public.nguoi_dung (id, gmail, vai_tro, trang_thai, duyet_luc)
  values (new.id, lower(new.email),
          case when dau_tien then 'tl' end,
          case when dau_tien then 'hoat_dong' else 'cho_duyet' end,
          case when dau_tien then now() end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists khi_co_gmail_moi on auth.users;
create trigger khi_co_gmail_moi after insert on auth.users
  for each row execute function public.tao_nguoi_dung_moi();

-- Người dùng tự sửa tên/SĐT/phòng, KHÔNG tự đổi vai trò hay trạng thái
create or replace function public.giu_cot_quan_trong() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('sodo.dang_duyet', true) = 'co' then
    new.cap_nhat_luc := now(); return new;
  end if;
  if auth.uid() is not null then
    new.vai_tro := old.vai_tro;
    new.trang_thai := old.trang_thai;
    new.nguoi_duyet_id := old.nguoi_duyet_id;
    new.duyet_luc := old.duyet_luc;
    new.gmail := old.gmail;
    new.id := old.id;
  end if;
  new.cap_nhat_luc := now();
  return new;
end $$;
drop trigger if exists giu_cot_quan_trong on public.nguoi_dung;
create trigger giu_cot_quan_trong before update on public.nguoi_dung
  for each row execute function public.giu_cot_quan_trong();

drop policy if exists "xem nguoi dung" on public.nguoi_dung;
create policy "xem nguoi dung" on public.nguoi_dung for select
  using (id = auth.uid() or public.la_quan_ly() or (public.la_anh_em() and trang_thai = 'hoat_dong'));
drop policy if exists "tu sua minh" on public.nguoi_dung;
create policy "tu sua minh" on public.nguoi_dung for update
  using (id = auth.uid()) with check (id = auth.uid());

-- Quản lý duyệt / đổi vai trò / tạm ngưng
create or replace function public.duyet_nguoi_dung(p_id uuid, p_vai_tro text, p_trang_thai text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Chỉ quản lý vùng mới duyệt được'; end if;
  if p_id = auth.uid() and p_trang_thai <> 'hoat_dong' then raise exception 'Không tự khóa chính mình được'; end if;
  perform set_config('sodo.dang_duyet', 'co', true);
  update public.nguoi_dung
     set vai_tro = coalesce(p_vai_tro, vai_tro),
         trang_thai = p_trang_thai,
         nguoi_duyet_id = auth.uid(),
         duyet_luc = now()
   where id = p_id;
end $$;

-- Trước khi gửi mã: Gmail này đã có tài khoản chưa?
create or replace function public.kiem_tra_gmail(p_gmail text) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object('co_tai_khoan', exists (select 1 from public.nguoi_dung where gmail = lower(trim(p_gmail))))
$$;
grant execute on function public.kiem_tra_gmail(text) to anon, authenticated;

-- =========================================================================
-- 2. Kho tin Đại Thế Kỷ (robot trạm dtk-tim-nha kéo về mỗi 10 phút)
-- =========================================================================
create table if not exists public.dtk_dong_bo (
  khoa text primary key,
  gia_tri jsonb default '{}'::jsonb,
  luc timestamptz default now()
);
create table if not exists public.dtk_tin (
  id text primary key,
  created bigint, published bigint,
  quan text, phuong text,
  gia numeric, dt numeric,
  chu text, du_lieu jsonb,
  thay_luc timestamptz default now(),
  an boolean default false,
  giam_luc timestamptz, gia_cu numeric
);
create index if not exists dtk_tin_quan_idx on public.dtk_tin (quan, created desc);
create index if not exists dtk_tin_created_idx on public.dtk_tin (created desc);
create index if not exists dtk_tin_gia_idx on public.dtk_tin (gia);
create index if not exists dtk_tin_published_idx on public.dtk_tin (published desc nulls last) where an = false;
create index if not exists dtk_tin_created_hien_idx on public.dtk_tin (created desc nulls last) where an = false;
create index if not exists dtk_tin_chu_trgm_idx on public.dtk_tin using gin (chu extensions.gin_trgm_ops);
create index if not exists dtk_tin_tt_idx on public.dtk_tin ((du_lieu->>'transfer_status')) where an = false;

create table if not exists public.dtk_tin_luu_tru (
  id text primary key,
  created bigint, published bigint,
  quan text, phuong text,
  gia numeric, dt numeric,
  chu text, du_lieu jsonb,
  thay_luc timestamptz default now(),
  an boolean default false,
  ly_do text,
  luu_luc timestamptz default now()
);

-- Căn đã cọc (để bộ lọc tự ẩn)
create table if not exists public.nha_da_coc (
  id bigint generated by default as identity primary key,
  dia_chi text,
  dtk_id text,
  nguon text default 'coc',
  nguoi_dung_id uuid default auth.uid() references public.nguoi_dung(id) on delete set null,
  tao_luc timestamptz default now()
);

-- Chỉ trạm (khóa service role) đọc/ghi kho; app đi qua trạm
alter table public.dtk_dong_bo enable row level security;
alter table public.dtk_tin enable row level security;
alter table public.dtk_tin_luu_tru enable row level security;
alter table public.nha_da_coc enable row level security;
drop policy if exists "anh em xem coc" on public.nha_da_coc;
create policy "anh em xem coc" on public.nha_da_coc for select using (public.la_anh_em());
drop policy if exists "anh em ghi coc" on public.nha_da_coc;
create policy "anh em ghi coc" on public.nha_da_coc for insert
  with check (public.la_anh_em() and nguoi_dung_id = auth.uid() and nguon = 'coc');
drop policy if exists "nguoi ghi xoa coc" on public.nha_da_coc;
create policy "nguoi ghi xoa coc" on public.nha_da_coc for delete
  using (nguoi_dung_id = auth.uid() or public.la_quan_ly());

-- Mã hẹn giờ bí mật để chỉ robot gọi được việc "dong_bo"
insert into public.dtk_dong_bo (khoa, gia_tri)
values ('ma_hen_gio', jsonb_build_object('ma', encode(extensions.gen_random_bytes(18), 'hex')))
on conflict (khoa) do nothing;

create or replace function public.goi_robot_dtk() returns void
language plpgsql security definer set search_path = public as $$
declare v_ma text;
begin
  select gia_tri->>'ma' into v_ma from public.dtk_dong_bo where khoa = 'ma_hen_gio';
  perform net.http_post(
    url := 'https://fjmpqingpneansfdgixk.supabase.co/functions/v1/dtk-tim-nha',
    headers := jsonb_build_object('Content-Type','application/json',
                                  'apikey','sb_publishable_xkmN5j7NeAMRb-3kuIHNNg_7HXeU3nk'),
    body := jsonb_build_object('viec','dong_bo','ma',v_ma),
    timeout_milliseconds := 10000
  );
end $$;
revoke execute on function public.goi_robot_dtk() from public, anon, authenticated;

select cron.unschedule('sodo-dong-bo-dtk') where exists (select 1 from cron.job where jobname = 'sodo-dong-bo-dtk');
select cron.schedule('sodo-dong-bo-dtk', '*/10 * * * *', 'select public.goi_robot_dtk()');
