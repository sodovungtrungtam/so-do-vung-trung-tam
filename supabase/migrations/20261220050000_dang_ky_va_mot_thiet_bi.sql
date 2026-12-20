-- Sổ Đỏ Vùng Trung Tâm · Đăng ký / đăng nhập bằng mã 6 số + chỉ 1 thiết bị (giống app Hoa Vinh City)

-- ===== Khóa 30 phút khi nhập sai mã 5 lần (tính theo Gmail + máy) =====
create table if not exists public.khoa_dang_nhap (
  gmail text not null,
  thiet_bi text not null,
  so_lan_sai integer not null default 0,
  khoa_den timestamptz,
  cap_nhat_luc timestamptz default now(),
  primary key (gmail, thiet_bi)
);
alter table public.khoa_dang_nhap enable row level security;

create or replace function public.kiem_tra_dang_nhap(p_gmail text, p_thiet_bi text) returns json
language plpgsql security definer set search_path = public as $$
declare k public.khoa_dang_nhap;
begin
  select * into k from public.khoa_dang_nhap where gmail = lower(trim(p_gmail)) and thiet_bi = p_thiet_bi;
  return json_build_object(
    'co_tai_khoan', exists (select 1 from public.nguoi_dung where gmail = lower(trim(p_gmail))),
    'khoa_con_giay', greatest(0, coalesce(extract(epoch from (k.khoa_den - now()))::int, 0)),
    'so_lan_sai', case when k.khoa_den is not null and k.khoa_den <= now() then 0 else coalesce(k.so_lan_sai, 0) end
  );
end $$;

create or replace function public.ghi_otp_sai(p_gmail text, p_thiet_bi text) returns json
language plpgsql security definer set search_path = public as $$
declare k public.khoa_dang_nhap;
begin
  if p_thiet_bi is null or length(p_thiet_bi) < 8 or length(p_thiet_bi) > 80 then
    raise exception 'Mã máy không hợp lệ';
  end if;
  insert into public.khoa_dang_nhap as t (gmail, thiet_bi, so_lan_sai)
  values (lower(trim(p_gmail)), p_thiet_bi, 1)
  on conflict (gmail, thiet_bi) do update
    set so_lan_sai = case when t.khoa_den is not null and t.khoa_den <= now() then 1 else t.so_lan_sai + 1 end,
        khoa_den   = case when t.khoa_den is not null and t.khoa_den <= now() then null else t.khoa_den end,
        cap_nhat_luc = now()
  returning * into k;
  if k.so_lan_sai >= 5 and k.khoa_den is null then
    update public.khoa_dang_nhap set khoa_den = now() + interval '30 minutes'
     where gmail = k.gmail and thiet_bi = k.thiet_bi returning * into k;
  end if;
  return json_build_object(
    'con_lan', greatest(0, 5 - k.so_lan_sai),
    'khoa_con_giay', greatest(0, coalesce(extract(epoch from (k.khoa_den - now()))::int, 0))
  );
end $$;

create or replace function public.xoa_otp_sai(p_thiet_bi text) returns void
language sql security definer set search_path = public as $$
  delete from public.khoa_dang_nhap
   where thiet_bi = p_thiet_bi and gmail = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.mo_khoa_dang_nhap(p_gmail text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Chỉ quản lý vùng được mở khóa'; end if;
  delete from public.khoa_dang_nhap where gmail = lower(trim(p_gmail));
end $$;

-- ===== Mỗi tài khoản chỉ đăng nhập trên 1 thiết bị =====
create table if not exists public.thiet_bi_dang_nhap (
  nguoi_dung_id uuid primary key references public.nguoi_dung(id) on delete cascade,
  ma_may text not null,
  ten_may text,
  gan_luc timestamptz default now()
);
alter table public.thiet_bi_dang_nhap enable row level security;

create or replace function public.giu_thiet_bi(p_ma text, p_ten text default null) returns text
language plpgsql security definer set search_path = public as $$
declare cu public.thiet_bi_dang_nhap; dang_hd boolean;
begin
  if auth.uid() is null then return 'chua_dang_nhap'; end if;
  if coalesce(trim(p_ma), '') = '' then raise exception 'Thiếu mã thiết bị'; end if;
  select * into cu from public.thiet_bi_dang_nhap where nguoi_dung_id = auth.uid() for update;
  if not found then
    insert into public.thiet_bi_dang_nhap (nguoi_dung_id, ma_may, ten_may) values (auth.uid(), p_ma, left(p_ten, 200))
    on conflict (nguoi_dung_id) do nothing;
    select * into cu from public.thiet_bi_dang_nhap where nguoi_dung_id = auth.uid();
  end if;
  if cu.ma_may = p_ma then return 'ok'; end if;
  -- Người đang đăng ký / chờ duyệt: máy vào sau giữ luôn tài khoản
  select exists (select 1 from public.nguoi_dung where id = auth.uid() and trang_thai = 'hoat_dong' and ho_ten is not null) into dang_hd;
  if not dang_hd then
    update public.thiet_bi_dang_nhap set ma_may = p_ma, ten_may = left(p_ten, 200), gan_luc = now() where nguoi_dung_id = auth.uid();
    return 'ok';
  end if;
  return 'khac';
end $$;

create or replace function public.tha_thiet_bi(p_ma text) returns void
language sql security definer set search_path = public as $$
  delete from public.thiet_bi_dang_nhap where nguoi_dung_id = auth.uid() and ma_may = p_ma;
$$;

-- Quản lý vùng bấm "Reset đăng nhập" để người đó đăng nhập được trên máy mới
create or replace function public.reset_thiet_bi(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Bạn không có quyền reset đăng nhập'; end if;
  if not exists (select 1 from public.nguoi_dung where id = p_id) then raise exception 'Không tìm thấy người này'; end if;
  delete from public.thiet_bi_dang_nhap where nguoi_dung_id = p_id;
end $$;

create or replace function public.ds_thiet_bi() returns table (nguoi_dung_id uuid, ten_may text, gan_luc timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then return; end if;
  return query select t.nguoi_dung_id, t.ten_may, t.gan_luc from public.thiet_bi_dang_nhap t;
end $$;

grant execute on function public.kiem_tra_dang_nhap(text, text) to anon, authenticated;
grant execute on function public.ghi_otp_sai(text, text) to anon, authenticated;
drop function if exists public.kiem_tra_gmail(text);
