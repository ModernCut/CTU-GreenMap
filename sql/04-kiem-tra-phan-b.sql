-- PHẦN B của bộ tự kiểm tra (mục 3.11 của kế hoạch). Chạy sau 05.
-- Dán hết vào SQL Editor rồi bấm Run. Mọi dữ liệu thử nằm trong một khối tự hoàn tác, không để lại gì.
-- Kết quả đúng: mọi dòng ghi ĐẠT.
do $kt$
declare
  kq jsonb := '[]';
  c public.cau_hinh;
  sv uuid := gen_random_uuid();
  sv2 uuid := gen_random_uuid();
  nv uuid := gen_random_uuid();
  nv2 uuid := gen_random_uuid();
  qt uuid := gen_random_uuid();
  r jsonb;
  v_id bigint;
  v_id2 bigint;
  t public.thong_ke;
  v_loi text;
begin
  begin -- khối con này luôn bị hoàn tác ở cuối
    select * into c from public.cau_hinh;
    kq := kq || jsonb_build_object('phep_thu', 'Cấu hình: 10 điểm, 2 lượt một ngày, cách 120 phút, hạn 5 phút',
      'dat', (c.diem_moi_luot, c.so_luot_ngay, c.cach_nhau_phut, c.han_phut) = (10, 2, 120, 5));

    insert into auth.users (id) values (sv), (sv2), (nv), (nv2), (qt);
    insert into public.don_vi (ma, ten) values ('_THU1', 'Thử 1'), ('_THU2', 'Thử 2');
    insert into public.diem_quet (ma, loai, ten) values ('_Q1', 'quan', 'Quán thử 1'), ('_Q2', 'quan', 'Quán thử 2'),
      ('_H1', 'check-in', 'Điểm thử 1'), ('_H2', 'check-in', 'Điểm thử 2');
    insert into public.phan_quyen (tai_khoan, vai_tro, quan) values (nv, 'nhan-vien', '_Q1'), (nv2, 'nhan-vien', '_Q2'), (qt, 'quan-tri', null);

    -- Hồ sơ
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv)::text, true);
    r := public.gui_yeu_cau('_Q1', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Gửi khi chưa có hồ sơ: bị từ chối', 'dat', r->>'ma_loi' = 'CHUA_CO_HO_SO', 'chi_tiet', r);
    r := public.tao_ho_so('_THU1');
    kq := kq || jsonb_build_object('phep_thu', 'Tạo hồ sơ, tên tự sinh', 'dat', r->>'ten_hien_thi' ~ '^SV-[0-9A-F]{4}$', 'chi_tiet', r);
    r := public.tao_ho_so('_THU2');
    kq := kq || jsonb_build_object('phep_thu', 'Tạo hồ sơ lần hai: bị từ chối', 'dat', r->>'ma_loi' = 'DA_CO_HO_SO', 'chi_tiet', r);
    r := public.gui_yeu_cau('KHONG_CO', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Gửi đến quán không có: bị từ chối', 'dat', r->>'ma_loi' = 'QUAN_SAI', 'chi_tiet', r);

    -- Hết hạn
    r := public.gui_yeu_cau('_Q1', 'binh'); v_id := (r->>'id')::bigint;
    kq := kq || jsonb_build_object('phep_thu', 'Gửi yêu cầu, có mã 4 số', 'dat', r->>'ma_doi_chieu' ~ '^[0-9]{4}$', 'chi_tiet', r);
    r := public.gui_yeu_cau('_Q1', 'hop');
    kq := kq || jsonb_build_object('phep_thu', 'Gửi khi còn yêu cầu chờ: bị từ chối', 'dat', r->>'ma_loi' = 'DANG_CHO', 'chi_tiet', r);
    update public.luot_tich_diem set tao_luc = tao_luc - interval '6 minutes', het_han_luc = het_han_luc - interval '6 minutes' where id = v_id;
    r := public.gui_yeu_cau('_Q1', 'hop'); v_id2 := (r->>'id')::bigint;
    kq := kq || jsonb_build_object('phep_thu', 'Yêu cầu quá 5 phút rồi gửi lại: được, yêu cầu cũ thành HẾT HẠN',
      'dat', (r->>'ok')::boolean and (select trang_thai from public.luot_tich_diem where id = v_id) = 'HET_HAN', 'chi_tiet', r);

    update public.luot_tich_diem set tao_luc = tao_luc - interval '6 minutes', het_han_luc = het_han_luc - interval '6 minutes' where id = v_id2;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.xac_nhan_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Xác nhận yêu cầu quá 5 phút: bị từ chối, ghi HẾT HẠN, điểm không đổi',
      'dat', r->>'ma_loi' = 'HET_HAN' and (select trang_thai from public.luot_tich_diem where id = v_id2) = 'HET_HAN'
        and (select coalesce(sum(so_diem), 0) from public.luot_tich_diem where tai_khoan = sv) = 0, 'chi_tiet', r);

    -- Quyền xử lý
    r := public.gui_yeu_cau('_Q1', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Nhân viên gửi yêu cầu tích điểm: bị từ chối', 'dat', r->>'ma_loi' = 'KHONG_PHAI_SINH_VIEN', 'chi_tiet', r);
    r := public.tao_ho_so('_THU1');
    kq := kq || jsonb_build_object('phep_thu', 'Nhân viên tạo hồ sơ sinh viên: bị từ chối', 'dat', r->>'ma_loi' = 'KHONG_PHAI_SINH_VIEN', 'chi_tiet', r);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv)::text, true);
    r := public.gui_yeu_cau('_Q1', 'binh'); v_id := (r->>'id')::bigint;
    r := public.xac_nhan_yeu_cau(v_id);
    kq := kq || jsonb_build_object('phep_thu', 'Sinh viên tự xác nhận: bị từ chối', 'dat', r->>'ma_loi' = 'KHONG_PHAI_NHAN_VIEN', 'chi_tiet', r);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv2)::text, true);
    r := public.xac_nhan_yeu_cau(v_id);
    kq := kq || jsonb_build_object('phep_thu', 'Nhân viên quán 2 xác nhận lượt quán 1: bị từ chối', 'dat', r->>'ma_loi' = 'KHAC_QUAN', 'chi_tiet', r);

    -- Cộng điểm một lần
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.xac_nhan_yeu_cau(v_id);
    kq := kq || jsonb_build_object('phep_thu', 'Xác nhận hợp lệ: cộng 10 điểm', 'dat', (r->>'so_diem')::int = 10, 'chi_tiet', r);
    r := public.xac_nhan_yeu_cau(v_id);
    kq := kq || jsonb_build_object('phep_thu', 'Xác nhận hai lần: điểm chỉ cộng một lần',
      'dat', r->>'ma_loi' = 'DA_XU_LY' and (select sum(so_diem) from public.luot_tich_diem where tai_khoan = sv) = 10, 'chi_tiet', r);
    select * into t from public.thong_ke where don_vi = '_THU1';
    kq := kq || jsonb_build_object('phep_thu', 'thong_ke tăng đúng 1 lượt phát sinh, 0 lượt mẫu', 'dat', (t.luot_demo, t.luot_mau) = (1, 0));

    -- Cách nhau 2 giờ
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv)::text, true);
    r := public.gui_yeu_cau('_Q1', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Gửi khi chưa đủ 2 giờ: bị từ chối, có giờ gửi lại',
      'dat', r->>'ma_loi' = 'CHUA_DU_GIO' and r ? 'gui_lai_luc', 'chi_tiet', r);
    insert into public.luot_tich_diem (tai_khoan, quan, loai, ma_doi_chieu, het_han_luc, don_vi)
      values (sv, '_Q1', 'hop', '0001', clock_timestamp() + interval '5 minutes', '_THU1') returning id into v_id2;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.xac_nhan_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Xác nhận khi chưa đủ 2 giờ: bị từ chối, điểm không đổi',
      'dat', r->>'ma_loi' = 'CHUA_DU_GIO' and (select sum(so_diem) from public.luot_tich_diem where tai_khoan = sv) = 10, 'chi_tiet', r);

    -- Hai lượt một ngày. Tạm bỏ khoảng cách 2 giờ để phép thử đúng cả khi chạy lúc nửa đêm.
    update public.cau_hinh set cach_nhau_phut = 0 where id;
    r := public.xac_nhan_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Lượt thứ hai trong ngày: được', 'dat', (r->>'ok')::boolean, 'chi_tiet', r);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv)::text, true);
    r := public.gui_yeu_cau('_Q1', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Gửi lượt thứ ba trong ngày: bị từ chối', 'dat', r->>'ma_loi' = 'DU_LUOT_NGAY', 'chi_tiet', r);
    insert into public.luot_tich_diem (tai_khoan, quan, loai, ma_doi_chieu, het_han_luc, don_vi)
      values (sv, '_Q1', 'hop', '0002', clock_timestamp() + interval '5 minutes', '_THU1') returning id into v_id2;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.xac_nhan_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Xác nhận lượt thứ ba trong ngày: bị từ chối, điểm không đổi',
      'dat', r->>'ma_loi' = 'DU_LUOT_NGAY' and (select sum(so_diem) from public.luot_tich_diem where tai_khoan = sv) = 20, 'chi_tiet', r);
    r := public.tu_choi_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Từ chối: được, không cộng điểm',
      'dat', (r->>'ok')::boolean and (select sum(so_diem) from public.luot_tich_diem where tai_khoan = sv) = 20, 'chi_tiet', r);
    update public.cau_hinh set cach_nhau_phut = c.cach_nhau_phut where id;
    update public.luot_tich_diem set xu_ly_luc = xu_ly_luc - interval '1 day' where tai_khoan = sv and trang_thai = 'XAC_NHAN';
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv)::text, true);
    r := public.gui_yeu_cau('_Q1', 'binh');
    kq := kq || jsonb_build_object('phep_thu', 'Sang ngày sau và đủ 2 giờ: gửi được', 'dat', (r->>'ok')::boolean, 'chi_tiet', r);

    -- Người gửi trùng người xác nhận: dựng thẳng trong bảng, vì hàm gửi đã chặn từ trước.
    insert into public.luot_tich_diem (tai_khoan, quan, loai, ma_doi_chieu, het_han_luc, don_vi)
      values (nv, '_Q1', 'hop', '0003', clock_timestamp() + interval '5 minutes', '_THU1') returning id into v_id2;
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.xac_nhan_yeu_cau(v_id2);
    kq := kq || jsonb_build_object('phep_thu', 'Người gửi trùng người xác nhận: bị từ chối', 'dat', r->>'ma_loi' = 'TU_XAC_NHAN', 'chi_tiet', r);

    -- Số kg nhựa: thêm, sửa, đổi đơn vị, xóa
    select * into t from public.thong_ke where don_vi = '_THU1';
    kq := kq || jsonb_build_object('phep_thu', 'Chưa nhập kg lần nào: để trống, không phải 0', 'dat', t.kg_mau is null and t.kg_demo is null);
    insert into public.thu_gom_nhua (kg, don_vi, nguoi_nhap, mau) values (3.5, '_THU1', null, false) returning id into v_id;
    insert into public.thu_gom_nhua (kg, don_vi, nguoi_nhap) values (2, '_THU1', null);
    select * into t from public.thong_ke where don_vi = '_THU1';
    kq := kq || jsonb_build_object('phep_thu', 'Thêm kg: phần thật 3.5, phần mẫu 2, không gộp', 'dat', (t.kg_demo, t.kg_mau) = (3.5, 2));
    update public.thu_gom_nhua set kg = 4 where id = v_id;
    select * into t from public.thong_ke where don_vi = '_THU1';
    kq := kq || jsonb_build_object('phep_thu', 'Sửa kg: thong_ke đổi theo', 'dat', t.kg_demo = 4);
    update public.thu_gom_nhua set don_vi = '_THU2' where id = v_id;
    kq := kq || jsonb_build_object('phep_thu', 'Đổi đơn vị: đơn vị cũ và mới đều được tính lại',
      'dat', (select kg_demo from public.thong_ke where don_vi = '_THU1') is null
        and (select kg_demo from public.thong_ke where don_vi = '_THU2') = 4);
    delete from public.thu_gom_nhua where id = v_id;
    kq := kq || jsonb_build_object('phep_thu', 'Xóa: thong_ke đổi theo', 'dat', (select kg_demo from public.thong_ke where don_vi = '_THU2') is null);
    select * into t from public.thong_ke where don_vi = '_CHUA';
    insert into public.thu_gom_nhua (kg, nguoi_nhap, mau) values (1, null, false);
    kq := kq || jsonb_build_object('phep_thu', 'Kg không gắn đơn vị: vào dòng "Chưa phân đơn vị"',
      'dat', (select kg_demo from public.thong_ke where don_vi = '_CHUA') = coalesce(t.kg_demo, 0) + 1);

    -- Check-in
    perform set_config('request.jwt.claims', jsonb_build_object('sub', sv2)::text, true);
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in khi chưa có hồ sơ: bị từ chối',
      'dat', r->>'ma_loi' = 'CHUA_CO_HO_SO', 'chi_tiet', r);
    r := public.tao_ho_so('_THU2');
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in: được, thống kê tăng 1, điểm không đổi',
      'dat', (r->>'ok')::boolean and (select check_in_demo from public.thong_ke where don_vi = '_THU2') = 1
        and not exists (select 1 from public.luot_tich_diem where tai_khoan = sv2), 'chi_tiet', r);
    kq := kq || jsonb_build_object('phep_thu', 'Ngày check-in tính theo giờ Việt Nam',
      'dat', (select ngay from public.check_in where tai_khoan = sv2) = (now() at time zone 'Asia/Ho_Chi_Minh')::date, 'chi_tiet', r);
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in lại cùng điểm cùng ngày: bị từ chối, thống kê không tăng',
      'dat', r->>'ma_loi' = 'DA_CHECK_IN' and (select check_in_demo from public.thong_ke where don_vi = '_THU2') = 1, 'chi_tiet', r);
    r := public.ghi_check_in('_H2');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in điểm khác cùng ngày: được',
      'dat', (r->>'ok')::boolean, 'chi_tiet', r);
    update public.check_in set ngay = ngay - 1 where tai_khoan = sv2;
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Sang ngày sau, check-in lại điểm cũ: được',
      'dat', (r->>'ok')::boolean, 'chi_tiet', r);
    r := public.ghi_check_in('KHONG_CO');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in điểm không có: bị từ chối',
      'dat', r->>'ma_loi' = 'DIEM_SAI', 'chi_tiet', r);
    r := public.ghi_check_in('_Q1');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in bằng mã quán: bị từ chối',
      'dat', r->>'ma_loi' = 'DIEM_SAI', 'chi_tiet', r);
    update public.diem_quet set dang_dung = false where ma = '_H2';
    r := public.ghi_check_in('_H2');
    kq := kq || jsonb_build_object('phep_thu', 'Check-in điểm đã ngừng dùng: bị từ chối',
      'dat', r->>'ma_loi' = 'DIEM_SAI', 'chi_tiet', r);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', nv)::text, true);
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Nhân viên check-in: bị từ chối',
      'dat', r->>'ma_loi' = 'KHONG_PHAI_SINH_VIEN', 'chi_tiet', r);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', qt)::text, true);
    r := public.ghi_check_in('_H1');
    kq := kq || jsonb_build_object('phep_thu', 'Quản trị check-in: bị từ chối',
      'dat', r->>'ma_loi' = 'KHONG_PHAI_SINH_VIEN', 'chi_tiet', r);

    -- Đối chiếu mọi đơn vị với dữ liệu gốc
    kq := kq || jsonb_build_object('phep_thu', 'Mọi dòng thong_ke khớp với dữ liệu gốc', 'dat', not exists (
      select 1 from public.thong_ke k where
        coalesce(k.kg_mau, 0) + coalesce(k.kg_demo, 0) <> (select coalesce(sum(kg), 0) from public.thu_gom_nhua g where coalesce(g.don_vi, '_CHUA') = k.don_vi)
        or k.luot_mau + k.luot_demo <> (select count(*) from public.luot_tich_diem l where l.don_vi = k.don_vi and l.trang_thai = 'XAC_NHAN')
        or k.check_in_mau + k.check_in_demo <> (select count(*) from public.check_in i where i.don_vi = k.don_vi)));

    raise exception 'HOAN_TAC';
  exception when others then
    get stacked diagnostics v_loi = message_text;
    if v_loi <> 'HOAN_TAC' then
      kq := kq || jsonb_build_object('phep_thu', 'Bộ kiểm tra dừng giữa chừng vì lỗi', 'dat', false, 'chi_tiet', v_loi);
    end if;
  end;
  kq := kq || jsonb_build_object('phep_thu', 'Đã hoàn tác, không còn dữ liệu thử', 'dat',
    not exists (select 1 from public.don_vi where ma in ('_THU1', '_THU2')) and not exists (select 1 from auth.users where id in (sv, sv2, nv, nv2, qt)));
  perform set_config('gm.ket_qua', kq::text, false);
end $kt$;

select n as stt, case when (x->>'dat')::boolean then 'ĐẠT' else 'KHÔNG ĐẠT' end as ket_qua, x->>'phep_thu' as phep_thu, x->>'chi_tiet' as chi_tiet
from jsonb_array_elements(current_setting('gm.ket_qua')::jsonb) with ordinality k(x, n)
order by (x->>'dat')::boolean nulls first, n;
