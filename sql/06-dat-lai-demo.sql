-- CT-02, việc 3. ĐẶT LẠI DEMO. Dán hết vào SQL Editor rồi bấm Run. Chạy bao nhiêu lần cũng cho cùng kết quả.
-- Chạy sau mỗi lần tập, trước giờ trình bày, và sau mỗi lần chạy lại sql/02. Xong thì tải lại các trang đang mở.
-- Chỉ đụng đến: hai tài khoản có vai trò sinh-vien-demo, và các dòng kg mẫu do chính file này tạo (id âm).
-- Số kg do Chủ dự án nhập có id dương nên không bị xóa.
begin;
do $dl$
declare
  tk uuid[];
  dv text[];
  quan text[];
  hd text[];
  v_nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  d record;
begin
  select coalesce(array_agg(tai_khoan order by tai_khoan), '{}') into tk from public.phan_quyen where vai_tro = 'sinh-vien-demo';
  if cardinality(tk) <> 2 then
    raise exception 'Cần đúng 2 tài khoản có vai trò sinh-vien-demo, hiện có %. Hãy chạy lại sql/03 để gán vai trò. Chưa có gì bị thay đổi.', cardinality(tk);
  end if;
  select coalesce(array_agg(ma order by ma), '{}') into dv from public.don_vi where chon_duoc;
  select coalesce(array_agg(ma order by ma), '{}') into quan from public.diem_quet where loai = 'quan' and dang_dung;
  select coalesce(array_agg(ma order by ma), '{}') into hd from public.diem_quet where loai = 'check-in' and dang_dung;
  if cardinality(dv) = 0 or cardinality(quan) = 0 then
    raise exception 'Chưa có đơn vị hoặc quán nào đang dùng. Hãy chạy lại sql/02. Chưa có gì bị thay đổi.';
  end if;

  -- Khóa hồ sơ trước, cùng thứ tự với hàm gửi và xác nhận.
  perform 1 from public.ho_so where tai_khoan = any (tk) order by tai_khoan for update;
  for i in 1..2 loop
    insert into public.ho_so (tai_khoan, ten_hien_thi, don_vi)
      select tk[i], t.ten, dv[least(i, cardinality(dv))]
      from (select 'SV-' || upper(left(gen_random_uuid()::text, 4)) ten from generate_series(1, 50)) t
      where not exists (select 1 from public.ho_so h where h.ten_hien_thi = t.ten) limit 1
    on conflict (tai_khoan) do update
      set don_vi = case when public.ho_so.don_vi = any (dv) then public.ho_so.don_vi else excluded.don_vi end;
  end loop;

  delete from public.luot_tich_diem where tai_khoan = any (tk);
  delete from public.check_in where tai_khoan = any (tk);

  -- 9 lượt mẫu, 90 điểm, từ hôm qua trở về trước, mỗi ngày hai lượt lúc 11:30 và 07:30.
  insert into public.luot_tich_diem (tai_khoan, quan, loai, trang_thai, ma_doi_chieu, tao_luc, het_han_luc, xu_ly_luc, so_diem, don_vi, mau)
    select h.tai_khoan, quan[1 + g % cardinality(quan)], case when g % 3 = 2 then 'hop' else 'binh' end, 'XAC_NHAN',
      lpad((1000 + g)::text, 4, '0'), t.luc - interval '1 minute', t.luc + interval '4 minutes', t.luc, 10, h.don_vi, true
    from public.ho_so h, generate_series(0, 8) g,
      lateral (select (v_nay - 1 - g / 2 + time '11:30' - g % 2 * interval '4 hours') at time zone 'Asia/Ho_Chi_Minh' luc) t
    where h.tai_khoan = any (tk)
    order by t.luc;

  -- Check-in mẫu: tài khoản thứ nhất 3 lượt, tài khoản thứ hai 5 lượt.
  if cardinality(hd) > 0 then
    insert into public.check_in (tai_khoan, diem, ngay, don_vi, mau, tao_luc)
      select h.tai_khoan, hd[1 + g % cardinality(hd)], v_nay - 1 - g, h.don_vi, true,
        (v_nay - 1 - g + time '09:00') at time zone 'Asia/Ho_Chi_Minh'
      from public.ho_so h, generate_series(0, 4) g
      where h.tai_khoan = tk[2] or (h.tai_khoan = tk[1] and g < 3);
  end if;

  -- Kg mẫu: luôn chừa ít nhất một đơn vị không có kg, và có một dòng chưa phân đơn vị.
  for d in select * from (values (-1, 12.5, dv[1], cardinality(dv) >= 2), (-2, 7.5, dv[2], cardinality(dv) >= 3), (-3, 4, null, true)) x(id, kg, don_vi, dung) loop
    if d.dung then
      insert into public.thu_gom_nhua (id, kg, ngay, don_vi, nguoi_nhap, mau) overriding system value
        values (d.id, d.kg, v_nay - 1, d.don_vi, null, true)
      on conflict (id) do update set kg = excluded.kg, ngay = excluded.ngay, don_vi = excluded.don_vi, mau = true;
    else
      delete from public.thu_gom_nhua where id = d.id;
    end if;
  end loop;

  for d in select ma from public.don_vi order by ma loop
    perform noi_bo.tinh_lai_thong_ke(d.ma);
  end loop;
end $dl$;
commit;

-- Bảng kết quả: mọi dòng phải ghi ĐÚNG.
with sv as (
  select h.ten_hien_thi, v.ten as don_vi, v.chon_duoc, l.*, c.ci_nay
  from public.phan_quyen p join public.ho_so h using (tai_khoan) join public.don_vi v on v.ma = h.don_vi,
    lateral (select coalesce(sum(so_diem), 0) diem, count(*) filter (where mau) luot_mau, count(*) filter (where not mau) luot_khac,
        count(*) filter (where (tao_luc at time zone 'Asia/Ho_Chi_Minh')::date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date) luot_nay
      from public.luot_tich_diem where tai_khoan = p.tai_khoan) l,
    lateral (select count(*) ci_nay from public.check_in where tai_khoan = p.tai_khoan and not mau) c
  where p.vai_tro = 'sinh-vien-demo')
select 'Sinh viên demo ' || ten_hien_thi as muc,
  case when diem = 90 and luot_mau = 9 and luot_khac = 0 and luot_nay = 0 and ci_nay = 0 and chon_duoc then 'ĐÚNG' else 'SAI' end as ket_qua,
  format('%s điểm, %s lượt mẫu, %s lượt khác, %s check-in phát sinh, đơn vị: %s', diem, luot_mau, luot_khac, ci_nay, don_vi) as chi_tiet
from sv
union all
select 'Thống kê khớp dữ liệu gốc', case when bool_and(
    (k.kg_mau, k.kg_demo) is not distinct from (g.mau, g.demo)
    and (k.luot_mau, k.luot_demo, k.check_in_mau, k.check_in_demo) = (l.mau, l.demo, c.mau, c.demo)) then 'ĐÚNG' else 'SAI' end,
  format('Toàn trường: %s kg, %s lượt bình hộp, %s check-in (gồm cả mẫu và phát sinh)',
    sum(coalesce(k.kg_mau, 0) + coalesce(k.kg_demo, 0)), sum(k.luot_mau + k.luot_demo), sum(k.check_in_mau + k.check_in_demo))
from public.thong_ke k,
  lateral (select sum(kg) filter (where mau) mau, sum(kg) filter (where not mau) demo from public.thu_gom_nhua where coalesce(don_vi, '_CHUA') = k.don_vi) g,
  lateral (select count(*) filter (where mau) mau, count(*) filter (where not mau) demo from public.luot_tich_diem where don_vi = k.don_vi and trang_thai = 'XAC_NHAN') l,
  lateral (select count(*) filter (where mau) mau, count(*) filter (where not mau) demo from public.check_in where don_vi = k.don_vi) c;
