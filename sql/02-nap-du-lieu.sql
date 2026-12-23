-- File sinh tự động bằng cong-cu/tao-du-lieu.mjs, đừng sửa tay. Chạy sau 01, chạy lại được.
-- Đơn vị và điểm không còn trong danh sách thì ngừng dùng, không xóa, để giữ lượt đã ghi.
begin;
update public.don_vi set chon_duoc = false where chon_duoc;
insert into public.don_vi (ma, ten, mau) values
  ('DV_A', 'Đơn vị mẫu A', true),
  ('DV_B', 'Đơn vị mẫu B', true),
  ('DV_C', 'Đơn vị mẫu C', true)
on conflict (ma) do update set ten = excluded.ten, mau = excluded.mau, chon_duoc = true;

update public.diem_quet set dang_dung = false where dang_dung;
insert into public.diem_quet (ma, loai, ten, da_xac_minh) values
  ('CT01', 'quan', 'Quán mẫu 1', false),
  ('CT02', 'quan', 'Quán mẫu 2', false),
  ('HD01', 'check-in', 'Điểm hoạt động mẫu 1', false),
  ('HD02', 'check-in', 'Điểm hoạt động mẫu 2', false)
on conflict (ma) do update set loai = excluded.loai, ten = excluded.ten, da_xac_minh = excluded.da_xac_minh, dang_dung = true;
commit;

select ma, ten, 'don_vi' as bang from public.don_vi where chon_duoc union all select ma, ten, loai from public.diem_quet where dang_dung order by 3, 1;
