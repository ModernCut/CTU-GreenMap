-- CT-01, việc 3. Bảng, quyền, luật truy cập, trigger, hàm. Chạy lại nhiều lần không mất dữ liệu.
-- Kho này công khai: không ghi email, mật khẩu hay khóa bí mật vào đây.
begin;

-- Hàm nội bộ nằm ở schema riêng, trình duyệt không gọi được.
create schema if not exists noi_bo;
revoke all on schema noi_bo from public, anon, authenticated;

------------------------------------------------------------ BẢNG

create table if not exists public.cau_hinh (
  id boolean primary key default true check (id),          -- luôn chỉ có một dòng
  diem_moi_luot int not null default 10 check (diem_moi_luot > 0),
  so_luot_ngay int not null default 2 check (so_luot_ngay > 0),
  cach_nhau_phut int not null default 120 check (cach_nhau_phut >= 0),
  han_phut int not null default 5 check (han_phut > 0),
  moc_quy_doi int not null default 100 check (moc_quy_doi > 0),
  he_so_co2 numeric not null default 1.14 check (he_so_co2 >= 0),
  nhan_co2 text not null default 'Ước tính, giả định toàn bộ nhựa thu gom được tái chế. Hệ số EPA WARM 2015 của Hoa Kỳ, chưa hiệu chỉnh cho Việt Nam',
  nguon_co2 text not null default 'https://archive.epa.gov/epawaste/conserve/tools/warm/pdfs/Plastics.pdf'
);
insert into public.cau_hinh default values on conflict do nothing;

create table if not exists public.don_vi (
  ma text primary key,
  ten text not null,
  chon_duoc boolean not null default true,                 -- sinh viên chọn được khi tạo hồ sơ
  mau boolean not null default false
);

create table if not exists public.diem_quet (
  ma text primary key,
  loai text not null check (loai in ('quan', 'check-in')),
  ten text not null,
  da_xac_minh boolean not null default false,
  dang_dung boolean not null default true
);

create table if not exists public.ho_so (
  tai_khoan uuid primary key references auth.users (id) on delete cascade,
  ten_hien_thi text not null unique,
  don_vi text not null references public.don_vi (ma),
  tao_luc timestamptz not null default now()
);

create table if not exists public.phan_quyen (
  tai_khoan uuid primary key references auth.users (id) on delete cascade,
  vai_tro text not null check (vai_tro in ('nhan-vien', 'quan-tri', 'sinh-vien-demo')),
  quan text references public.diem_quet (ma),
  check ((vai_tro = 'nhan-vien') = (quan is not null))
);

create table if not exists public.luot_tich_diem (
  id bigint generated always as identity primary key,
  tai_khoan uuid not null references auth.users (id) on delete cascade,
  quan text not null references public.diem_quet (ma),
  loai text not null check (loai in ('binh', 'hop')),
  trang_thai text not null default 'CHO' check (trang_thai in ('CHO', 'XAC_NHAN', 'TU_CHOI', 'HET_HAN')),
  ma_doi_chieu text not null check (ma_doi_chieu ~ '^[0-9]{4}$'),
  tao_luc timestamptz not null default now(),
  het_han_luc timestamptz not null,
  xu_ly_luc timestamptz,
  nguoi_xu_ly uuid references auth.users (id) on delete set null,
  so_diem int not null default 0 check (so_diem >= 0),
  don_vi text not null references public.don_vi (ma),
  mau boolean not null default false,
  check (trang_thai = 'XAC_NHAN' or so_diem = 0),
  check ((trang_thai = 'CHO') = (xu_ly_luc is null))
);
create unique index if not exists mot_yeu_cau_cho on public.luot_tich_diem (tai_khoan) where trang_thai = 'CHO';
create index if not exists luot_theo_tai_khoan on public.luot_tich_diem (tai_khoan, xu_ly_luc);
create index if not exists luot_theo_quan on public.luot_tich_diem (quan, trang_thai);
create index if not exists luot_theo_don_vi on public.luot_tich_diem (don_vi);

create table if not exists public.check_in (
  id bigint generated always as identity primary key,
  tai_khoan uuid not null references auth.users (id) on delete cascade,
  diem text not null references public.diem_quet (ma),
  ngay date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  don_vi text not null references public.don_vi (ma),
  mau boolean not null default false,
  tao_luc timestamptz not null default now(),
  unique (tai_khoan, diem, ngay)
);
create index if not exists check_in_theo_don_vi on public.check_in (don_vi);

create table if not exists public.thu_gom_nhua (
  id bigint generated always as identity primary key,
  kg numeric(10, 2) not null check (kg > 0),
  ngay date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  don_vi text references public.don_vi (ma),               -- để trống: tính vào "Chưa phân đơn vị"
  nguoi_nhap uuid default auth.uid() references auth.users (id) on delete set null,
  mau boolean not null default true
);
create index if not exists thu_gom_theo_don_vi on public.thu_gom_nhua (don_vi);

-- kg để NULL nghĩa là chưa có lần nhập nào, giao diện phải hiện "Chưa có số liệu theo đơn vị", không hiện 0.
create table if not exists public.thong_ke (
  don_vi text primary key references public.don_vi (ma) on delete cascade,
  kg_mau numeric,
  kg_demo numeric,
  check_in_mau int not null default 0,
  check_in_demo int not null default 0,
  luot_mau int not null default 0,
  luot_demo int not null default 0,
  cap_nhat_luc timestamptz not null default now()
);

------------------------------------------------------------ THỐNG KÊ

create or replace function noi_bo.tinh_lai_thong_ke(p_don_vi text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Khóa trước, rồi mới đọc dữ liệu gốc ở câu lệnh SAU để thấy được dữ liệu người khác vừa ghi xong.
  perform 1 from public.thong_ke where don_vi = p_don_vi for update;
  update public.thong_ke t set
    kg_mau = g.kg_mau, kg_demo = g.kg_demo,
    check_in_mau = c.mau, check_in_demo = c.demo,
    luot_mau = l.mau, luot_demo = l.demo,
    cap_nhat_luc = clock_timestamp()
  from
    (select sum(kg) filter (where mau) kg_mau, sum(kg) filter (where not mau) kg_demo
       from public.thu_gom_nhua where coalesce(don_vi, '_CHUA') = p_don_vi) g,
    (select count(*) filter (where mau) mau, count(*) filter (where not mau) demo
       from public.check_in where don_vi = p_don_vi) c,
    (select count(*) filter (where mau) mau, count(*) filter (where not mau) demo
       from public.luot_tich_diem where don_vi = p_don_vi and trang_thai = 'XAC_NHAN') l
  where t.don_vi = p_don_vi;
end $$;

create or replace function noi_bo.khi_du_lieu_goc_doi() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  -- Đổi đơn vị thì tính lại cả hai. Xếp theo thứ tự để hai giao dịch không khóa chéo nhau.
  for v in
    select distinct x from unnest(array[
      case when tg_op <> 'INSERT' then coalesce(old.don_vi, '_CHUA') end,
      case when tg_op <> 'DELETE' then coalesce(new.don_vi, '_CHUA') end]) x
    where x is not null order by x
  loop
    perform noi_bo.tinh_lai_thong_ke(v);
  end loop;
  return null;
end $$;

create or replace function noi_bo.khi_them_don_vi() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.thong_ke (don_vi) values (new.ma) on conflict do nothing;
  return null;
end $$;

create or replace trigger tinh_thong_ke after insert or update or delete on public.luot_tich_diem
  for each row execute function noi_bo.khi_du_lieu_goc_doi();
create or replace trigger tinh_thong_ke after insert or update or delete on public.check_in
  for each row execute function noi_bo.khi_du_lieu_goc_doi();
create or replace trigger tinh_thong_ke after insert or update or delete on public.thu_gom_nhua
  for each row execute function noi_bo.khi_du_lieu_goc_doi();
create or replace trigger tao_dong_thong_ke after insert on public.don_vi
  for each row execute function noi_bo.khi_them_don_vi();

insert into public.don_vi (ma, ten, chon_duoc) values ('_CHUA', 'Chưa phân đơn vị', false) on conflict do nothing;

------------------------------------------------------------ HÀM NGHIỆP VỤ
-- Mọi hàm trả về jsonb: {"ok": true, ...} hoặc {"ok": false, "ma_loi": "...", "thong_bao": "..."}.
-- Không ném lỗi khi từ chối, vì ném lỗi sẽ hoàn tác luôn lần ghi HET_HAN.

create or replace function noi_bo.loi(p_ma text, p_thong_bao text, p_them jsonb default '{}') returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('ok', false, 'ma_loi', p_ma, 'thong_bao', p_thong_bao) || p_them
$$;

-- NULL nghĩa là còn được tích điểm.
create or replace function noi_bo.kiem_tra_gioi_han(p_tai_khoan uuid, p_luc timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c public.cau_hinh;
  v_ngay date := (p_luc at time zone 'Asia/Ho_Chi_Minh')::date;
  v_so int;
  v_du_gio timestamptz;
begin
  select * into c from public.cau_hinh;
  select count(*) filter (where (xu_ly_luc at time zone 'Asia/Ho_Chi_Minh')::date = v_ngay),
         max(xu_ly_luc) + make_interval(mins => c.cach_nhau_phut)
    into v_so, v_du_gio
    from public.luot_tich_diem where tai_khoan = p_tai_khoan and trang_thai = 'XAC_NHAN';
  if v_so >= c.so_luot_ngay then
    return noi_bo.loi('DU_LUOT_NGAY', format('Đã đủ %s lượt trong hôm nay.', c.so_luot_ngay),
      jsonb_build_object('gui_lai_luc', greatest((v_ngay + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh', v_du_gio)));
  elsif v_du_gio > p_luc then
    return noi_bo.loi('CHUA_DU_GIO', format('Hai lượt phải cách nhau ít nhất %s phút.', c.cach_nhau_phut),
      jsonb_build_object('gui_lai_luc', v_du_gio));
  end if;
  return null;
end $$;

create or replace function public.tao_ho_so(p_don_vi text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_toi uuid := auth.uid();
  h public.ho_so;
begin
  if v_toi is null then return noi_bo.loi('CHUA_DANG_NHAP', 'Bạn chưa đăng nhập.'); end if;
  if exists (select 1 from public.phan_quyen where tai_khoan = v_toi and vai_tro in ('nhan-vien', 'quan-tri')) then
    return noi_bo.loi('KHONG_PHAI_SINH_VIEN', 'Tài khoản nhân viên và quản trị không tích điểm.');
  end if;
  if not exists (select 1 from public.don_vi where ma = p_don_vi and chon_duoc) then
    return noi_bo.loi('DON_VI_SAI', 'Đơn vị không có trong danh sách.');
  end if;
  for i in 1..50 loop
    insert into public.ho_so (tai_khoan, ten_hien_thi, don_vi)
      values (v_toi, 'SV-' || upper(left(gen_random_uuid()::text, 4)), p_don_vi)
      on conflict do nothing returning * into h;
    if found then
      return jsonb_build_object('ok', true, 'ten_hien_thi', h.ten_hien_thi, 'don_vi', h.don_vi);
    end if;
    if exists (select 1 from public.ho_so where tai_khoan = v_toi) then
      return noi_bo.loi('DA_CO_HO_SO', 'Tài khoản này đã có hồ sơ.');
    end if;                                                -- còn lại là trùng tên, thử tên khác
  end loop;
  return noi_bo.loi('HET_TEN', 'Chưa tạo được tên hiển thị, hãy thử lại.');
end $$;

create or replace function public.gui_yeu_cau(p_quan text, p_loai text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_toi uuid := auth.uid();
  v_luc timestamptz;
  v_don_vi text;
  v_loi jsonb;
  y public.luot_tich_diem;
begin
  if v_toi is null then return noi_bo.loi('CHUA_DANG_NHAP', 'Bạn chưa đăng nhập.'); end if;
  if exists (select 1 from public.phan_quyen where tai_khoan = v_toi and vai_tro in ('nhan-vien', 'quan-tri')) then
    return noi_bo.loi('KHONG_PHAI_SINH_VIEN', 'Tài khoản nhân viên và quản trị không tích điểm.');
  end if;
  -- Khóa hồ sơ để các lần gửi và xác nhận của cùng một sinh viên đi lần lượt.
  select don_vi into v_don_vi from public.ho_so where tai_khoan = v_toi for update;
  if not found then return noi_bo.loi('CHUA_CO_HO_SO', 'Bạn cần chọn đơn vị trước khi tích điểm.'); end if;
  v_luc := clock_timestamp();

  update public.luot_tich_diem set trang_thai = 'HET_HAN', xu_ly_luc = v_luc
    where tai_khoan = v_toi and trang_thai = 'CHO' and het_han_luc <= v_luc;

  if p_loai is null or p_loai not in ('binh', 'hop') then
    return noi_bo.loi('LOAI_SAI', 'Hãy chọn bình nước hoặc hộp đựng.');
  end if;
  if not exists (select 1 from public.diem_quet where ma = p_quan and loai = 'quan' and dang_dung) then
    return noi_bo.loi('QUAN_SAI', 'Không tìm thấy quán này.');
  end if;
  v_loi := noi_bo.kiem_tra_gioi_han(v_toi, v_luc);
  if v_loi is not null then return v_loi; end if;
  select * into y from public.luot_tich_diem where tai_khoan = v_toi and trang_thai = 'CHO';
  if found then
    return noi_bo.loi('DANG_CHO', 'Bạn còn một yêu cầu đang chờ quán xác nhận.', jsonb_build_object('id', y.id));
  end if;

  insert into public.luot_tich_diem (tai_khoan, quan, loai, ma_doi_chieu, tao_luc, het_han_luc, don_vi)
  select v_toi, p_quan, p_loai, m.ma, v_luc, v_luc + make_interval(mins => c.han_phut), v_don_vi
  from public.cau_hinh c,
    (select lpad(n::text, 4, '0') ma from generate_series(0, 9999) n   -- mã chưa ai đang dùng tại quán này
      where lpad(n::text, 4, '0') not in
        (select ma_doi_chieu from public.luot_tich_diem where quan = p_quan and trang_thai = 'CHO' and het_han_luc > v_luc)
      order by random() limit 1) m
  returning * into y;
  return jsonb_build_object('ok', true, 'id', y.id, 'ma_doi_chieu', y.ma_doi_chieu, 'het_han_luc', y.het_han_luc);
end $$;

create or replace function noi_bo.xu_ly_yeu_cau(p_id bigint, p_dong_y boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_toi uuid := auth.uid();
  v_quan text;
  v_luc timestamptz;
  v_loi jsonb;
  y public.luot_tich_diem;
begin
  if v_toi is null then return noi_bo.loi('CHUA_DANG_NHAP', 'Bạn chưa đăng nhập.'); end if;
  select quan into v_quan from public.phan_quyen where tai_khoan = v_toi and vai_tro = 'nhan-vien';
  if not found then return noi_bo.loi('KHONG_PHAI_NHAN_VIEN', 'Chỉ nhân viên quán xử lý được yêu cầu.'); end if;
  select * into y from public.luot_tich_diem where id = p_id;
  if not found then return noi_bo.loi('KHONG_TIM_THAY', 'Không tìm thấy yêu cầu.'); end if;
  if y.quan <> v_quan then return noi_bo.loi('KHAC_QUAN', 'Yêu cầu này thuộc quán khác.'); end if;
  if y.tai_khoan = v_toi then return noi_bo.loi('TU_XAC_NHAN', 'Không thể tự xử lý yêu cầu của chính mình.'); end if;

  -- Khóa theo cùng thứ tự với gui_yeu_cau (hồ sơ trước, yêu cầu sau), rồi đọc lại.
  perform 1 from public.ho_so where tai_khoan = y.tai_khoan for update;
  select * into y from public.luot_tich_diem where id = p_id for update;
  if not found then return noi_bo.loi('KHONG_TIM_THAY', 'Không tìm thấy yêu cầu.'); end if;
  v_luc := clock_timestamp();
  if y.trang_thai = 'CHO' and y.het_han_luc <= v_luc then
    update public.luot_tich_diem set trang_thai = 'HET_HAN', xu_ly_luc = v_luc where id = p_id;
    y.trang_thai := 'HET_HAN';
  end if;
  if y.trang_thai = 'HET_HAN' then
    return noi_bo.loi('HET_HAN', 'Yêu cầu đã hết hạn. Sinh viên cần gửi lại.');
  elsif y.trang_thai <> 'CHO' then
    return noi_bo.loi('DA_XU_LY', 'Yêu cầu này đã được xử lý.', jsonb_build_object('trang_thai', y.trang_thai));
  end if;

  if not p_dong_y then
    update public.luot_tich_diem set trang_thai = 'TU_CHOI', xu_ly_luc = v_luc, nguoi_xu_ly = v_toi where id = p_id;
    return jsonb_build_object('ok', true, 'trang_thai', 'TU_CHOI');
  end if;
  v_loi := noi_bo.kiem_tra_gioi_han(y.tai_khoan, v_luc);
  if v_loi is not null then return v_loi; end if;
  update public.luot_tich_diem l
    set trang_thai = 'XAC_NHAN', xu_ly_luc = v_luc, nguoi_xu_ly = v_toi, so_diem = c.diem_moi_luot
    from public.cau_hinh c where l.id = p_id returning l.* into y;
  return jsonb_build_object('ok', true, 'trang_thai', 'XAC_NHAN', 'so_diem', y.so_diem);
end $$;

create or replace function public.xac_nhan_yeu_cau(p_id bigint) returns jsonb
language sql security definer set search_path = '' as $$ select noi_bo.xu_ly_yeu_cau(p_id, true) $$;
create or replace function public.tu_choi_yeu_cau(p_id bigint) returns jsonb
language sql security definer set search_path = '' as $$ select noi_bo.xu_ly_yeu_cau(p_id, false) $$;

------------------------------------------------------------ QUYỀN VÀ LUẬT TRUY CẬP
-- Supabase có thể tự cấp quyền cho bảng, hàm mới. Thu hết rồi chỉ cấp lại phần cần dùng.

revoke all on all functions in schema noi_bo from public, anon, authenticated;
revoke all on function public.tao_ho_so(text), public.gui_yeu_cau(text, text),
  public.xac_nhan_yeu_cau(bigint), public.tu_choi_yeu_cau(bigint) from public, anon, authenticated;
grant execute on function public.tao_ho_so(text), public.gui_yeu_cau(text, text),
  public.xac_nhan_yeu_cau(bigint), public.tu_choi_yeu_cau(bigint) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['cau_hinh', 'don_vi', 'diem_quet', 'ho_so', 'phan_quyen', 'luot_tich_diem', 'check_in', 'thu_gom_nhua', 'thong_ke'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;

  -- Ai cũng đọc được, kể cả chưa đăng nhập.
  foreach t in array array['cau_hinh', 'don_vi', 'diem_quet', 'thong_ke'] loop
    execute format('grant select on public.%I to anon', t);
    execute format('drop policy if exists "ai cung doc" on public.%I', t);
    execute format('create policy "ai cung doc" on public.%I for select to anon, authenticated using (true)', t);
  end loop;

  -- Chỉ chính chủ đọc.
  foreach t in array array['ho_so', 'phan_quyen', 'luot_tich_diem', 'check_in'] loop
    execute format('drop policy if exists "chinh chu doc" on public.%I', t);
    execute format('create policy "chinh chu doc" on public.%I for select to authenticated using (tai_khoan = (select auth.uid()))', t);
  end loop;

  -- Quản trị ghi. Luôn xét bảng phan_quyen, vì tài khoản ẩn danh cũng mang vai trò authenticated.
  foreach t in array array['cau_hinh', 'don_vi', 'diem_quet', 'thu_gom_nhua'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
    execute format('drop policy if exists "quan tri" on public.%I', t);
    execute format('create policy "quan tri" on public.%I for all to authenticated
      using (exists (select 1 from public.phan_quyen p where p.tai_khoan = (select auth.uid()) and p.vai_tro = ''quan-tri''))
      with check (exists (select 1 from public.phan_quyen p where p.tai_khoan = (select auth.uid()) and p.vai_tro = ''quan-tri''))', t);
  end loop;
end $$;

drop policy if exists "nhan vien doc luot cua quan minh" on public.luot_tich_diem;
create policy "nhan vien doc luot cua quan minh" on public.luot_tich_diem for select to authenticated
  using (quan = (select p.quan from public.phan_quyen p where p.tai_khoan = (select auth.uid()) and p.vai_tro = 'nhan-vien'));

------------------------------------------------------------ THỜI GIAN THỰC

do $$
declare t text;
begin
  foreach t in array array['thong_ke', 'luot_tich_diem'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

commit;

select count(*) as so_bang_da_tao from pg_tables where schemaname = 'public'
  and tablename in ('cau_hinh', 'don_vi', 'diem_quet', 'ho_so', 'phan_quyen', 'luot_tich_diem', 'check_in', 'thu_gom_nhua', 'thong_ke');
