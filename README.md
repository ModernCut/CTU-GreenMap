# CTU GreenMap

Sơ đồ tương tác xanh khuôn viên Khu II, Đại học Cần Thơ. Bản demo, có dữ liệu minh họa.

Trang tĩnh, không có bước build. Thư viện chép sẵn trong `thu-vien`: Leaflet 1.9.4, supabase-js 2.121.0.

- Chạy trên máy: `npx serve .` hoặc `python -m http.server`, rồi mở địa chỉ hiện ra.
- Đổi địa điểm, đơn vị: điền CSV trong `06-du-lieu` ở folder dự án, chạy `node cong-cu/tao-du-lieu.mjs`, rồi chạy lại `sql/02`. CSV trống thì dùng file `-mau.csv` trong `cong-cu`.
- Nội dung kiến thức: `du-lieu/kien-thuc.json`. Thẻ không có `noiDung` tự hiện "Nội dung đang được cập nhật".
- Cơ sở dữ liệu: chạy `sql/01` đến `sql/03` theo thứ tự trong SQL Editor của Supabase. Tự kiểm tra: phần A là trang `kiem-tra.html`, phần B là `sql/04-kiem-tra-phan-b.sql`. File `sql/00` chỉ để thử kết nối.

Không đưa khóa secret, khóa service_role, mật khẩu hay email vào kho này.

Dữ liệu nền bản đồ © Những người đóng góp OpenStreetMap, giấy phép ODbL.
