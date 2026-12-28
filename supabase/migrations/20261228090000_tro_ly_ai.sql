-- Di 28/12/2026: ô "Trợ lý AI" (trạm tro-ly-ai).
-- Kho bài học là tài liệu nội bộ nên KHÔNG nằm trong GitHub (kho code đang công khai).
-- Admin nạp tệp .zip trong app; chỉ trạm (service_role) đọc được hai bảng này, app không đọc thẳng.
create table if not exists public.tro_ly_kien_thuc (
  id bigint generated always as identity primary key,
  bai text not null, muc text not null default '', nd text not null
);
alter table public.tro_ly_kien_thuc enable row level security;

create table if not exists public.tro_ly_cau_hinh (
  id int primary key check (id = 1),
  -- Ai được hỏi kho bài học: ql = quản lý Vùng · sep = quản lý + Sếp phòng · tat_ca = cả Vùng
  pham_vi text not null default 'ql' check (pham_vi in ('ql','sep','tat_ca')),
  muc_luc text not null default '', thuat_ngu text not null default '', mau_cau text not null default '',
  ten_tep text, so_bai int not null default 0, so_muc int not null default 0,
  nap_luc timestamptz, nguoi_nap uuid
);
alter table public.tro_ly_cau_hinh enable row level security;
insert into public.tro_ly_cau_hinh (id) values (1) on conflict (id) do nothing;

-- Thay trọn kho trong một lần: lỗi giữa chừng thì kho cũ còn nguyên
create or replace function public.nap_kien_thuc_tro_ly(p jsonb, p_nguoi uuid) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from public.tro_ly_kien_thuc where true;
  insert into public.tro_ly_kien_thuc (bai, muc, nd)
    select x->>'bai', coalesce(x->>'muc', ''), x->>'nd' from jsonb_array_elements(p->'doan') x;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Kho bài học trống'; end if;
  update public.tro_ly_cau_hinh set
    muc_luc = coalesce(p->>'muc_luc', ''), thuat_ngu = coalesce(p->>'thuat_ngu', ''), mau_cau = coalesce(p->>'mau_cau', ''),
    ten_tep = p->>'ten_tep', so_bai = (p->>'so_bai')::int, so_muc = n, nap_luc = clock_timestamp(), nguoi_nap = p_nguoi
  where id = 1;
  return n;
end $$;
revoke execute on function public.nap_kien_thuc_tro_ly(jsonb, uuid) from public, anon, authenticated;
grant execute on function public.nap_kien_thuc_tro_ly(jsonb, uuid) to service_role;
revoke all on public.tro_ly_kien_thuc, public.tro_ly_cau_hinh from anon, authenticated;
grant all on public.tro_ly_kien_thuc, public.tro_ly_cau_hinh to service_role;
