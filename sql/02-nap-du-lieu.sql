-- File sinh tự động bằng cong-cu/tao-du-lieu.mjs, đừng sửa tay. Chạy sau 01, chạy lại được.
-- Đơn vị và điểm không còn trong danh sách thì ngừng dùng, không xóa, để giữ lượt đã ghi.
begin;
update public.don_vi set chon_duoc = false where chon_duoc;
insert into public.don_vi (ma, ten, mau) values
  ('BK', 'Trường Bách khoa', false),
  ('CNTT', 'Trường Công nghệ Thông tin và Truyền thông', false),
  ('KHTN', 'Trường Khoa học Tự nhiên', false),
  ('KT', 'Trường Kinh tế', false),
  ('NN', 'Trường Nông nghiệp', false),
  ('SP', 'Trường Sư phạm', false),
  ('TS', 'Trường Thủy sản', false),
  ('KHXH', 'Khoa Khoa học Chính trị, Xã hội và Nhân văn', false),
  ('LUAT', 'Khoa Luật', false),
  ('MT', 'Khoa Môi trường và Tài nguyên Thiên nhiên', false),
  ('NNGU', 'Khoa Ngoại ngữ', false),
  ('CNSH', 'Viện Công nghệ Sinh học và Thực phẩm', false),
  ('MEKONG', 'Viện Mekong', false),
  ('DV_A', 'Đơn vị mẫu A', true),
  ('DV_B', 'Đơn vị mẫu B', true)
on conflict (ma) do update set ten = excluded.ten, mau = excluded.mau, chon_duoc = true;

update public.diem_quet set dang_dung = false where dang_dung;
insert into public.diem_quet (ma, loai, ten, da_xac_minh) values
  ('CT01', 'quan', 'Căn tin Trường Khoa học Tự nhiên (ví dụ demo)', false),
  ('CT02', 'quan', 'Căn tin Ký túc xá B (ví dụ demo)', false),
  ('HD01', 'check-in', 'Hội trường Rùa', false),
  ('HD02', 'check-in', 'Văn phòng Đoàn Thanh niên - Hội Sinh viên', false)
on conflict (ma) do update set loai = excluded.loai, ten = excluded.ten, da_xac_minh = excluded.da_xac_minh, dang_dung = true;
commit;

select ma, ten, 'don_vi' as bang from public.don_vi where chon_duoc union all select ma, ten, loai from public.diem_quet where dang_dung order by 3, 1;
