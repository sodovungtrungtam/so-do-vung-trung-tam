-- Dự án Supabase mới không tự cấp quyền bảng cho app → cấp rõ ràng (RLS vẫn kiểm soát từng dòng)
grant usage on schema public to anon, authenticated;
grant select, update on public.nguoi_dung to authenticated;
grant select, insert, delete on public.nha_da_coc to authenticated;
grant usage, select on all sequences in schema public to authenticated;

grant execute on function public.vai_tro_cua_toi() to authenticated;
grant execute on function public.la_anh_em() to anon, authenticated;
grant execute on function public.la_quan_ly() to authenticated;
grant execute on function public.la_admin(uuid) to authenticated;
grant execute on function public.duyet_nguoi_dung(uuid, text, text) to authenticated;
grant execute on function public.kiem_tra_dang_nhap(text, text) to anon, authenticated;
grant execute on function public.ghi_otp_sai(text, text) to anon, authenticated;
grant execute on function public.xoa_otp_sai(text) to authenticated;
grant execute on function public.mo_khoa_dang_nhap(text) to authenticated;
grant execute on function public.giu_thiet_bi(text, text) to authenticated;
grant execute on function public.tha_thiet_bi(text) to authenticated;
grant execute on function public.reset_thiet_bi(uuid) to authenticated;
grant execute on function public.ds_thiet_bi() to authenticated;

-- Trạm dtk-tim-nha dùng khóa service_role để đọc/ghi kho tin
grant all on public.dtk_tin, public.dtk_tin_luu_tru, public.dtk_dong_bo, public.nha_da_coc, public.nguoi_dung to service_role;
grant usage, select on all sequences in schema public to service_role;
