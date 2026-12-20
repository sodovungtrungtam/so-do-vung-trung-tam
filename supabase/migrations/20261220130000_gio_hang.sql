-- Di 20/12/2026: Giỏ hàng của tôi = kho hàng cá nhân (giống app Hoa Vinh): căn thêm từ Lọc nhà, mỗi người 1 giỏ riêng.
create table if not exists public.gio_hang (
  nguoi_dung_id uuid not null default auth.uid() references public.nguoi_dung(id) on delete cascade,
  dtk_id text not null,
  du_lieu jsonb not null,
  ghi_chu text,
  tao_luc timestamptz not null default now(),
  primary key (nguoi_dung_id, dtk_id)
);
create index if not exists gio_hang_tao_idx on public.gio_hang (nguoi_dung_id, tao_luc desc);
alter table public.gio_hang enable row level security;
drop policy if exists "gio cua toi" on public.gio_hang;
create policy "gio cua toi" on public.gio_hang for all
  using (nguoi_dung_id = auth.uid() and public.la_anh_em())
  with check (nguoi_dung_id = auth.uid() and public.la_anh_em());
grant select, insert, update, delete on public.gio_hang to authenticated;
grant all on public.gio_hang to service_role;

-- Nhà giảm chào: giá cũ + lúc giảm mà kho Sổ Đỏ ghi nhận được (trigger dtk_tin_ghi_giam).
create or replace function public.dtk_giam_luc(p_ids text[])
returns table (id text, gia numeric, gia_cu numeric, giam_luc timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, t.gia, t.gia_cu, t.giam_luc from public.dtk_tin t
  where public.la_anh_em() and t.id = any(p_ids) and t.giam_luc is not null
$$;
revoke all on function public.dtk_giam_luc(text[]) from public, anon;
grant execute on function public.dtk_giam_luc(text[]) to authenticated, service_role;
