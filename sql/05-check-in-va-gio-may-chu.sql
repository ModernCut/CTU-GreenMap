-- CT-02, việc 1.10 và việc 4. Hàm lấy giờ máy chủ và hàm check-in. Chạy sau 01, 02, 03. Chạy lại được.
begin;

create or replace function public.gio_may_chu() returns timestamptz
language sql volatile set search_path = '' as $$ select clock_timestamp() $$;

-- 1 lượt mỗi điểm mỗi ngày (giờ Việt Nam) cho mỗi tài khoản. Không cộng điểm.
create or replace function public.ghi_check_in(p_diem text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_toi uuid := auth.uid();
  v_ngay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_don_vi text;
  v_ten text;
begin
  if v_toi is null then return noi_bo.loi('CHUA_DANG_NHAP', 'Bạn chưa đăng nhập.'); end if;
  if exists (select 1 from public.phan_quyen where tai_khoan = v_toi and vai_tro in ('nhan-vien', 'quan-tri')) then
    return noi_bo.loi('KHONG_PHAI_SINH_VIEN', 'Tài khoản nhân viên và quản trị không check-in.');
  end if;
  select don_vi into v_don_vi from public.ho_so where tai_khoan = v_toi;
  if not found then return noi_bo.loi('CHUA_CO_HO_SO', 'Bạn cần chọn đơn vị trước khi check-in.'); end if;
  select ten into v_ten from public.diem_quet where ma = p_diem and loai = 'check-in' and dang_dung;
  if not found then return noi_bo.loi('DIEM_SAI', 'Không tìm thấy điểm check-in này.'); end if;
  insert into public.check_in (tai_khoan, diem, ngay, don_vi) values (v_toi, p_diem, v_ngay, v_don_vi)
    on conflict (tai_khoan, diem, ngay) do nothing;
  if not found then
    return noi_bo.loi('DA_CHECK_IN', 'Hôm nay bạn đã check-in ở điểm này rồi.',
      jsonb_build_object('gui_lai_luc', (v_ngay + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh'));
  end if;
  return jsonb_build_object('ok', true, 'ten', v_ten);
end $$;

revoke all on function public.gio_may_chu(), public.ghi_check_in(text) from public, anon, authenticated;
grant execute on function public.gio_may_chu() to anon, authenticated;
grant execute on function public.ghi_check_in(text) to authenticated;
commit;

select 'ĐÃ XONG' as ket_qua, to_char(public.gio_may_chu() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI:SS DD/MM/YYYY') as gio_viet_nam;
