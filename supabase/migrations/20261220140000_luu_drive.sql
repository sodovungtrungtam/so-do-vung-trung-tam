-- Di 20/12/2026: hình anh em tải lên app lưu vào Google Drive RIÊNG của Sổ Đỏ (trạm luu-drive).
-- Khoá Google chỉ trạm (service_role) đọc được; app không bao giờ thấy.
create table if not exists public.drive_khoa (
  id int primary key check (id = 1),
  refresh_token text, access_token text, het_han_luc timestamptz,
  email text, nguoi_ket_noi uuid, loi text, cap_nhat_luc timestamptz default now()
);
alter table public.drive_khoa enable row level security;
create table if not exists public.drive_cau_hinh (khoa text primary key, gia_tri text, cap_nhat_luc timestamptz default now());
alter table public.drive_cau_hinh enable row level security;
create table if not exists public.tep_drive (
  file_id text primary key, loai text, mime text, kich_thuoc bigint,
  nguoi_id uuid references public.nguoi_dung(id) on delete set null, tao_luc timestamptz default now()
);
alter table public.tep_drive enable row level security;
drop policy if exists "anh em xem tep drive" on public.tep_drive;
create policy "anh em xem tep drive" on public.tep_drive for select using (public.la_anh_em());
grant all on public.drive_khoa, public.drive_cau_hinh, public.tep_drive to service_role;
grant select on public.tep_drive to authenticated;

-- Kỷ niệm vùng cũng lưu chung (loai 'gal')
alter table public.vung_du_lieu drop constraint if exists vung_du_lieu_loai_check;
alter table public.vung_du_lieu add constraint vung_du_lieu_loai_check
  check (loai in ('surveys','pts','alerts','clients','nl','fb','deals','notices','ph','kv','gal'));
