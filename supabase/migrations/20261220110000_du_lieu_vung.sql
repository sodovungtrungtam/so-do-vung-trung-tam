-- Di 20/12/2026: Quản lý vận hành chạy số thật.
-- Mỗi dòng = 1 mục dữ liệu chung của Vùng (khảo sát, điểm thi đua, rập rình, khách, nhà mới, góp ý, vụ chốt, thông báo, phòng).
create table if not exists public.vung_du_lieu (
  loai text not null check (loai in ('surveys','pts','alerts','clients','nl','fb','deals','notices','ph')),
  ma text not null,
  du_lieu jsonb not null,
  tao_luc timestamptz not null default now(),
  cap_nhat_luc timestamptz not null default now(),
  nguoi_tao uuid default auth.uid() references public.nguoi_dung(id) on delete set null,
  primary key (loai, ma)
);
create index if not exists vung_du_lieu_loai_idx on public.vung_du_lieu (loai, tao_luc desc);
alter table public.vung_du_lieu enable row level security;

drop policy if exists "anh em xem du lieu vung" on public.vung_du_lieu;
create policy "anh em xem du lieu vung" on public.vung_du_lieu for select using (public.la_anh_em());
drop policy if exists "anh em ghi du lieu vung" on public.vung_du_lieu;
create policy "anh em ghi du lieu vung" on public.vung_du_lieu for insert
  with check (public.la_anh_em() and (loai <> 'ph' or public.la_quan_ly()));
drop policy if exists "anh em sua du lieu vung" on public.vung_du_lieu;
create policy "anh em sua du lieu vung" on public.vung_du_lieu for update
  using (public.la_anh_em() and (loai <> 'ph' or public.la_quan_ly()))
  with check (public.la_anh_em() and (loai <> 'ph' or public.la_quan_ly()));
drop policy if exists "xoa du lieu vung" on public.vung_du_lieu;
create policy "xoa du lieu vung" on public.vung_du_lieu for delete
  using (public.la_quan_ly() or (loai <> 'ph' and nguoi_tao = auth.uid()));

create or replace function public.vung_du_lieu_cap_nhat() returns trigger
language plpgsql as $$ begin new.cap_nhat_luc := now(); new.tao_luc := old.tao_luc; new.nguoi_tao := old.nguoi_tao; return new; end $$;
drop trigger if exists vung_du_lieu_cap_nhat on public.vung_du_lieu;
create trigger vung_du_lieu_cap_nhat before update on public.vung_du_lieu
  for each row execute function public.vung_du_lieu_cap_nhat();

-- Dự án Sổ Đỏ không tự cấp quyền bảng (xem 20261220070000)
grant select, insert, update, delete on public.vung_du_lieu to authenticated;
grant all on public.vung_du_lieu to service_role;
