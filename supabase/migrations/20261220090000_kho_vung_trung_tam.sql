-- Di 20/12/2026: kho nhà ĐTK của Sổ Đỏ chỉ giữ nhà trong Vùng Trung Tâm
-- (Q1 760, Q3 770, Q5 774, Q10 771, Q11 772, Tân Bình 766). Phường lẻ được trạm lọc tiếp.
delete from public.dtk_tin where quan is not null and quan not in ('760','770','771','772','774','766');
