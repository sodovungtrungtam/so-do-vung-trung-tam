-- Gmail sodovungtrungtam@gmail.com là Admin / Sếp cao nhất của Sổ Đỏ (vai trò ct, toàn quyền)
-- Luôn được duyệt sẵn, người khác không hạ quyền, khóa hay reset máy của Admin được.

create or replace function public.la_admin(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nguoi_dung where id = p_id and gmail = 'sodovungtrungtam@gmail.com')
$$;

create or replace function public.tao_nguoi_dung_moi() returns trigger
language plpgsql security definer set search_path = public as $$
declare dau_tien boolean; la_ad boolean := lower(new.email) = 'sodovungtrungtam@gmail.com';
begin
  perform pg_advisory_xact_lock(20261220);
  select not exists (select 1 from public.nguoi_dung) into dau_tien;
  insert into public.nguoi_dung (id, gmail, vai_tro, trang_thai, duyet_luc)
  values (new.id, lower(new.email),
          case when la_ad then 'ct' when dau_tien then 'tl' end,
          case when la_ad or dau_tien then 'hoat_dong' else 'cho_duyet' end,
          case when la_ad or dau_tien then now() end)
  on conflict (id) do nothing;
  return new;
end $$;

-- Nếu Admin đã đăng ký trước đó thì nâng lên luôn
update public.nguoi_dung set vai_tro = 'ct', trang_thai = 'hoat_dong', duyet_luc = coalesce(duyet_luc, now())
 where gmail = 'sodovungtrungtam@gmail.com';

create or replace function public.duyet_nguoi_dung(p_id uuid, p_vai_tro text, p_trang_thai text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Chỉ quản lý vùng mới duyệt được'; end if;
  if public.la_admin(p_id) then raise exception 'Đây là tài khoản Admin của Sổ Đỏ, không đổi được'; end if;
  if p_id = auth.uid() and p_trang_thai <> 'hoat_dong' then raise exception 'Không tự khóa chính mình được'; end if;
  perform set_config('sodo.dang_duyet', 'co', true);
  update public.nguoi_dung
     set vai_tro = coalesce(p_vai_tro, vai_tro), trang_thai = p_trang_thai,
         nguoi_duyet_id = auth.uid(), duyet_luc = now()
   where id = p_id;
end $$;

create or replace function public.reset_thiet_bi(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.la_quan_ly() then raise exception 'Bạn không có quyền reset đăng nhập'; end if;
  if public.la_admin(p_id) and not public.la_admin(auth.uid()) then raise exception 'Chỉ Admin tự đổi máy của Admin'; end if;
  if not exists (select 1 from public.nguoi_dung where id = p_id) then raise exception 'Không tìm thấy người này'; end if;
  delete from public.thiet_bi_dang_nhap where nguoi_dung_id = p_id;
end $$;
