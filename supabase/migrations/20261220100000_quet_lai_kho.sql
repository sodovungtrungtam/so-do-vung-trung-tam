-- Di 20/12/2026: đổi phạm vi kho (Vùng Trung Tâm có Quận 5, giá 0 – 10.000 tỷ, từ 01/01/2026)
-- → cho robot quét lại từ đầu để gom thêm các căn trước đây bị bỏ (Q5, dưới 3 tỷ, trên 20 tỷ).
update public.dtk_dong_bo
   set gia_tri = coalesce(gia_tri, '{}'::jsonb) - 'xong_lan_dau' - 'lan_dau_off' - 'lan_dau_bat_dau' - 'don_xong' - 'don_tong',
       luc = now()
 where khoa = 'trang_thai';
