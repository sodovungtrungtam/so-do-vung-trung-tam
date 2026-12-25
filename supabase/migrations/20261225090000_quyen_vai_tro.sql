-- Di 25/12/2026: kiểm tra lại quyền từng vai trò. Máy chủ chặn đúng như app:
--  * Điểm thi đua: anh em chỉ gửi điểm "chờ duyệt"; chỉ quản lý Vùng duyệt/sửa điểm.
--  * Góp ý: chỉ quản lý Vùng trả lời / đổi trạng thái.
--  * Vụ chốt: chỉ Chủ tịch, GĐ vùng, Trưởng khu vực, Trợ lý, Sếp phòng ghi nhận.
--  * Nhập nhà mới: chỉ Chủ tịch, GĐ vùng, Trưởng khu vực, Trợ lý, Sếp phòng, Chuyên gia.
drop policy if exists "anh em ghi du lieu vung" on public.vung_du_lieu;
create policy "anh em ghi du lieu vung" on public.vung_du_lieu for insert
  with check (public.la_anh_em() and (
    public.la_quan_ly()
    or (loai not in ('ph','kv','pts','deals','nl'))
    or (loai = 'pts' and coalesce(du_lieu->>'st', 'cho') = 'cho')
    or (loai = 'deals' and public.vai_tro_cua_toi() = 'sep')
    or (loai = 'nl' and public.vai_tro_cua_toi() in ('sep','cg'))));

drop policy if exists "anh em sua du lieu vung" on public.vung_du_lieu;
create policy "anh em sua du lieu vung" on public.vung_du_lieu for update
  using (public.la_anh_em() and (
    public.la_quan_ly()
    or (loai not in ('ph','kv','clients','ctvreq','pts','fb','sched'))
    or (loai in ('clients','ctvreq','sched') and nguoi_tao = auth.uid())))
  with check (public.la_anh_em() and (
    public.la_quan_ly()
    or (loai not in ('ph','kv','clients','ctvreq','pts','fb','sched'))
    or (loai in ('clients','ctvreq','sched') and nguoi_tao = auth.uid())));
