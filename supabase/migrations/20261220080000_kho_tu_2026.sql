-- Di 20/12/2026: kho nhà ĐTK của Sổ Đỏ chỉ lấy tin đăng từ 01/01/2026 (giờ VN).
delete from public.dtk_tin where created is not null and created < 1767200400;
