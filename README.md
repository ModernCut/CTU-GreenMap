# CTU GreenMap

Sơ đồ tương tác xanh khuôn viên Khu II, Đại học Cần Thơ. Bản demo, có dữ liệu minh họa.

Trang tĩnh, không có bước build. Thư viện chép sẵn trong `thu-vien`: Leaflet 1.9.4, supabase-js 2.121.0.

- Chạy trên máy: `npx serve .` hoặc `python -m http.server`, rồi mở địa chỉ hiện ra.
- Đổi địa điểm: điền `06-du-lieu/dia-diem.csv` ở folder dự án, chạy `node cong-cu/tao-du-lieu.mjs`. File trống thì dùng `cong-cu/dia-diem-mau.csv`.
- Nội dung kiến thức: `du-lieu/kien-thuc.json`. Thẻ không có `noiDung` tự hiện "Nội dung đang được cập nhật".
- Cơ sở dữ liệu: các file trong `sql`, chạy theo số thứ tự trong SQL Editor của Supabase.

Không đưa khóa secret, khóa service_role, mật khẩu hay email vào kho này.

Dữ liệu nền bản đồ © Những người đóng góp OpenStreetMap, giấy phép ODbL.
