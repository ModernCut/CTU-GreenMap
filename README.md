# CTU GreenMap

Sơ đồ tương tác xanh khuôn viên Khu II, Đại học Cần Thơ. Bản demo, có dữ liệu minh họa.

Trang tĩnh, không có bước build. Thư viện chép sẵn trong `thu-vien`: Leaflet 1.9.4, supabase-js 2.121.0.

- Chạy trên máy: `npx serve .` hoặc `python -m http.server`, rồi mở địa chỉ hiện ra.
- Đổi địa điểm, đơn vị: điền CSV trong `06-du-lieu` ở folder dự án, chạy `node cong-cu/tao-du-lieu.mjs`, rồi chạy lại `sql/02`. CSV trống thì dùng file `-mau.csv` trong `cong-cu`.
- Báo "không có nhân viên trực" và lối "Thử check-in (bản demo)": bật, tắt bằng dòng `tuThuDemo` trong `js/cau-hinh.js`. Triển khai thật thì đổi thành `false`.
- Nội dung kiến thức: `du-lieu/kien-thuc.json`. Thẻ không có `noiDung` tự hiện "Nội dung đang được cập nhật".
- Trang nhân viên quán: `nhan-vien.html`. Link quán dạng `?quan=CT01`, link check-in dạng `?checkin=HD01`.
- Cơ sở dữ liệu: chạy trong SQL Editor của Supabase theo thứ tự `sql/01`, `02`, `03`, `05`, `06`. File `sql/00` chỉ để thử kết nối.
- Đặt lại demo: chạy `sql/06` sau mỗi lần tập, bao nhiêu lần cũng được. Mỗi lần nạp CSV mới thì chạy lại `sql/02` rồi `sql/06`.
- `sql/07` xóa hẳn lượt của mọi tài khoản ẩn danh. Mặc định không dùng.
- Mã QR: `cong-cu/tao-qr.cjs` tạo file PNG khổ A5 rồi tự giải mã để so với link. Cách chạy ghi ở đầu file.
- Số minh họa chỉ gắn với đơn vị `DV_A`, `DV_B` và dòng "Chưa phân đơn vị". Thiếu một trong hai đơn vị này thì `sql/06` báo lỗi và không đổi gì.
- Tự kiểm tra: phần A là trang `kiem-tra.html`, phần B là `sql/04-kiem-tra-phan-b.sql`.
- Sửa file trong `js` hoặc `css` thì tăng số `?v=` trong mọi file html, cùng một số, để điện thoại không dùng bản cũ.

Phông chữ Be Vietnam Pro 5.3.1 (gói `@fontsource/be-vietnam-pro`), giấy phép SIL OFL 1.1, xem `phong-chu/LICENSE`. Tựa và số lớn dùng Phudu, cùng loại giấy phép, xem `phong-chu/LICENSE-Phudu`. Cả hai nằm trong kho, không gọi Google Fonts. Tranh và logo trong trang là hình tự vẽ.

Không đưa khóa secret, khóa service_role, mật khẩu hay email vào kho này.

## Bản đồ

- Bản đồ Khu II là hình vẽ từ `du-lieu/ban-do.json`, không gọi máy chủ bản đồ nào. Dữ liệu © Những người đóng góp OpenStreetMap, giấy phép ODbL 1.0, xem `du-lieu/GHI_CHU_DU_LIEU_BAN_DO.txt`. Dòng ghi nguồn trên bản đồ phải giữ.
- Tên, tọa độ, câu vị trí của các nơi: sửa `06-du-lieu/noi-tren-ban-do.csv`. Tiện ích và trạm mẫu: sửa `06-du-lieu/dia-diem.csv`, cột `noi_dat` là mã nơi đặt trạm. Xong thì chạy `node cong-cu/tao-du-lieu.mjs`. Tọa độ không lấy từ Google Maps.
- Hai cột `loi_vao_vi_do`, `loi_vao_kinh_do` không bắt buộc. Điền khi biết cửa nằm phía nào, để chỉ đường không dẫn ra sau nhà. Để trống thì đường nối vào chỗ gần tâm tòa nhà nhất.
- Đường đi là đường ngắn nhất theo dữ liệu, chưa đi thử ngoài thực tế.

## Cách đọc số liệu

- Số minh họa và số "Phát sinh trong demo" luôn tách riêng, không cộng chung.
- CO₂ là ước tính từ số kg nhựa theo hệ số của Hoa Kỳ, chưa hiệu chỉnh cho Việt Nam.
- Điểm trong bản demo chưa dùng để xét điểm rèn luyện.
