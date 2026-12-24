// Cấu hình chung. Khóa publishable là khóa công khai, được phép nằm ở trình duyệt.
// Không bao giờ đặt khóa secret hoặc service_role vào kho này.
window.CAU_HINH = {
  supabase: {
    url: 'https://qjmqemlomlomqwupwnox.supabase.co',
    khoaCongKhai: 'sb_publishable_hTqPHmxk4TIp5cbotQf-PA_6FHV5Nuq'
  },
  // true: báo rõ không có nhân viên trực và hiện lối "Thử check-in". Triển khai thật thì đổi thành false.
  tuThuDemo: true,
  // Đi cùng he_so_co2 trong bảng cau_hinh. Đổi hệ số thì sửa cả câu này.
  giaiThichCo2: 'Hệ số chỉ dựa trên hai loại nhựa HDPE và PET, và là mức giảm so với sản xuất từ nguyên liệu mới.',
  // Bản vẽ Khu II nằm trong du-lieu/ban-do.json. Mức phóng: dưới zoomXa thì biểu tượng nhỏ, từ zoomChiTiet mới hiện các nơi mức 2.
  banDo: {
    zoomXa: 16.2,
    zoomChiTiet: 16.9,
    zoomToiDa: 20,
    // Nơi chỉ hiện khi phóng to nếu màn hình hẹp, máy tính hiện ngay (mã trong noi-tren-ban-do.csv)
    anTrenDienThoai: ['NDH'],
    // Điểm hoạt động (dia-diem.csv) trùng địa điểm chung (noi-tren-ban-do.csv): dùng một biểu tượng, một thẻ
    trungNoi: { HD01: 'RUA', HD02: 'VPD' },
    ghiNguon: 'Bản vẽ lại, dữ liệu &copy; Những người đóng góp <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  },
  // Thứ tự này là thứ tự nút lọc. Hình của từng nhóm nằm trong js/app.js (HINH).
  nhom: [
    { ma: 'tram-nuoc', ten: 'Trạm nước', mau: '#1565a8' },
    { ma: 'thu-gom', ten: 'Thu gom nhựa, pin', mau: '#8a4b00' },
    { ma: 'can-tin', ten: 'Căn tin, quán nước', mau: '#b02a37' },
    { ma: 'kien-thuc', ten: 'Kiến thức', mau: '#6a3d9a' },
    { ma: 'hoat-dong', ten: 'Hoạt động, check-in', mau: '#17663a' }
  ],
  // Nhóm kiến thức không có trong dia-diem.csv vì là lối vào kho nội dung, không phải nơi có thật.
  loiVaoKienThuc: {
    ma: 'KT', nhom: 'kien-thuc', ten: 'Lối vào kho kiến thức',
    viTri: 'Biểu tượng đặt trên bản đồ để mở kho kiến thức, không phải một phòng có thật.',
    viDo: 10.0306, kinhDo: 105.7706,
    noiDung: 'Phân loại rác, vấn đề môi trường, giải pháp và lối sống xanh.',
    gio: '', daXacMinh: false
  }
};
