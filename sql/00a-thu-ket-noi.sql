-- CT-01, việc 1d. BƯỚC 1: tạo bảng thử. Chạy lại nhiều lần không sao.
create table if not exists public.thu_ket_noi (
  id int primary key,
  gia_tri int not null,
  cap_nhat_luc timestamptz not null default now()
);
alter table public.thu_ket_noi enable row level security;
revoke all on public.thu_ket_noi from anon, authenticated;
grant select on public.thu_ket_noi to anon, authenticated;

drop policy if exists "doc bang thu" on public.thu_ket_noi;
create policy "doc bang thu" on public.thu_ket_noi for select to anon, authenticated using (true);

insert into public.thu_ket_noi (id, gia_tri) values (1, 100) on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'thu_ket_noi') then
    alter publication supabase_realtime add table public.thu_ket_noi;
  end if;
end $$;

select * from public.thu_ket_noi;
