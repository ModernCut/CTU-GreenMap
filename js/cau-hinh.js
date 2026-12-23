// Cấu hình chung. Khóa publishable là khóa công khai, được phép nằm ở trình duyệt.
// Không bao giờ đặt khóa secret hoặc service_role vào kho này.
window.CAU_HINH = {
  supabase: {
    url: 'https://qjmqemlomlomqwupwnox.supabase.co',
    khoaCongKhai: 'sb_publishable_hTqPHmxk4TIp5cbotQf-PA_6FHV5Nuq'
  },
  banDo: {
    tam: [10.0314, 105.7723],
    zoom: 16,
    zoomToiDa: 19,
    nen: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    ghiNguon: '&copy; Những người đóng góp <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }
};
