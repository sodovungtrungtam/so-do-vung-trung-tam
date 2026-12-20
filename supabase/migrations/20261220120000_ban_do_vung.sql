-- Di 20/12/2026: Bản đồ khu vực Vùng Trung Tâm chạy số thật.
-- 1) Phòng phụ trách từng phường (loai 'kv', ma = mã phường trên bản đồ) — chỉ quản lý được đổi.
alter table public.vung_du_lieu drop constraint if exists vung_du_lieu_loai_check;
alter table public.vung_du_lieu add constraint vung_du_lieu_loai_check
  check (loai in ('surveys','pts','alerts','clients','nl','fb','deals','notices','ph','kv'));

drop policy if exists "anh em ghi du lieu vung" on public.vung_du_lieu;
create policy "anh em ghi du lieu vung" on public.vung_du_lieu for insert
  with check (public.la_anh_em() and (loai not in ('ph','kv') or public.la_quan_ly()));
drop policy if exists "anh em sua du lieu vung" on public.vung_du_lieu;
create policy "anh em sua du lieu vung" on public.vung_du_lieu for update
  using (public.la_anh_em() and (loai not in ('ph','kv') or public.la_quan_ly()))
  with check (public.la_anh_em() and (loai not in ('ph','kv') or public.la_quan_ly()));
drop policy if exists "xoa du lieu vung" on public.vung_du_lieu;
create policy "xoa du lieu vung" on public.vung_du_lieu for delete
  using (public.la_quan_ly() or (loai not in ('ph','kv') and nguoi_tao = auth.uid()));

-- 2) Ghi nhận giảm chào: robot cập nhật giá thấp hơn → nhớ giá cũ + lúc giảm.
create or replace function public.dtk_tin_ghi_giam() returns trigger
language plpgsql as $$
begin
  if old.gia is not null and new.gia is not null and new.gia < old.gia then
    new.gia_cu := greatest(old.gia, coalesce(old.gia_cu, 0));
    new.giam_luc := now();
  elsif new.gia is not null and old.gia_cu is not null and new.gia >= old.gia_cu then
    new.gia_cu := null; new.giam_luc := null;  -- tăng lại bằng/hơn giá cũ thì thôi tính giảm
  else
    new.gia_cu := coalesce(new.gia_cu, old.gia_cu); new.giam_luc := coalesce(new.giam_luc, old.giam_luc);
  end if;
  return new;
end $$;
drop trigger if exists dtk_tin_ghi_giam on public.dtk_tin;
create trigger dtk_tin_ghi_giam before update of gia on public.dtk_tin
  for each row execute function public.dtk_tin_ghi_giam();

-- 3) Số liệu bản đồ: đếm căn đang hiện trong kho theo quận / phường cũ (mã ĐTK).
--    giam = giảm chào trong 30 ngày gần nhất. Giá tính bằng triệu.
create or replace function public.ban_do_vung()
returns table (quan text, phuong text, so bigint, gia_min numeric, gia_max numeric, giam bigint)
language sql stable security definer set search_path = public as $$
  select t.quan, t.phuong, count(*), min(t.gia) filter (where t.gia > 0), max(t.gia),
         count(*) filter (where t.giam_luc > now() - interval '30 days')
  from public.dtk_tin t
  where public.la_anh_em() and t.an = false
  group by t.quan, t.phuong
$$;
revoke all on function public.ban_do_vung() from public, anon;
grant execute on function public.ban_do_vung() to authenticated, service_role;
