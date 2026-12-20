-- Di 20/12/2026: Thi đua tính điểm, Chăm khách, Thời gian biểu, Góp ý app, Duyệt tài khoản chạy thật.
-- 1) Thêm loại dữ liệu: 'sched' (thời gian biểu), 'ctvreq' (yêu cầu tìm nhà của CTV)
alter table public.vung_du_lieu drop constraint if exists vung_du_lieu_loai_check;
alter table public.vung_du_lieu add constraint vung_du_lieu_loai_check
  check (loai in ('surveys','pts','alerts','clients','nl','fb','deals','notices','ph','kv','gal','sched','ctvreq'));

-- 2) Khách của ai nấy thấy: 'clients', 'ctvreq' chỉ người tạo + quản lý Vùng xem/sửa.
--    Điểm thi đua, góp ý, lịch: chỉ người tạo hoặc quản lý được sửa (duyệt điểm, trả lời góp ý).
drop policy if exists "anh em xem du lieu vung" on public.vung_du_lieu;
create policy "anh em xem du lieu vung" on public.vung_du_lieu for select
  using (public.la_anh_em() and (loai not in ('clients','ctvreq') or nguoi_tao = auth.uid() or public.la_quan_ly()));
drop policy if exists "anh em sua du lieu vung" on public.vung_du_lieu;
create policy "anh em sua du lieu vung" on public.vung_du_lieu for update
  using (public.la_anh_em() and (
    (loai not in ('ph','kv','clients','ctvreq','pts','fb','sched')) or public.la_quan_ly()
    or (loai in ('clients','ctvreq','pts','fb','sched') and nguoi_tao = auth.uid())))
  with check (public.la_anh_em() and (
    (loai not in ('ph','kv','clients','ctvreq','pts','fb','sched')) or public.la_quan_ly()
    or (loai in ('clients','ctvreq','pts','fb','sched') and nguoi_tao = auth.uid())));

-- 3) Quản lý xếp phòng cho anh em (Duyệt tài khoản)
create or replace function public.dat_phong_nguoi(p_id uuid, p_phong text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Chỉ quản lý vùng mới xếp phòng được'; end if;
  if public.la_admin(p_id) and not public.la_admin(auth.uid()) then raise exception 'Đây là tài khoản Admin của Sổ Đỏ, không đổi được'; end if;
  update public.nguoi_dung set phong = nullif(trim(coalesce(p_phong, '')), '') where id = p_id;
  if not found then raise exception 'Không tìm thấy người này'; end if;
end $$;
revoke all on function public.dat_phong_nguoi(uuid, text) from public, anon;
grant execute on function public.dat_phong_nguoi(uuid, text) to authenticated;

-- 4) Phòng của tôi: sếp phòng chỉ thấy SỐ khách theo vòng của anh em cùng phòng (không thấy chi tiết khách)
create or replace function public.dem_khach_vong() returns table (nguoi_id uuid, v int, so int)
language sql stable security definer set search_path = public as $$
  select d.nguoi_tao, coalesce((d.du_lieu->>'v')::int, 0), count(*)::int
  from public.vung_du_lieu d
  join public.nguoi_dung n on n.id = d.nguoi_tao
  where d.loai = 'clients' and public.la_anh_em()
    and (public.la_quan_ly() or (
      lower(trim(coalesce(n.phong, ''))) <> ''
      and lower(trim(coalesce(n.phong, ''))) = (select lower(trim(coalesce(phong, ''))) from public.nguoi_dung where id = auth.uid())))
  group by 1, 2
$$;
revoke all on function public.dem_khach_vong() from public, anon;
grant execute on function public.dem_khach_vong() to authenticated;
