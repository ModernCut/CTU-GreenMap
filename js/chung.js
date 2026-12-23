// Dùng chung cho trang chính và trang nhân viên: kết nối Supabase, giờ máy chủ, đọc lại tự động, định dạng.
const $ = id => document.getElementById(id);
const thoat = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const LOAI = { binh: 'Bình nước', hop: 'Hộp đựng' };
const LOI_MANG = 'Chưa kết nối được máy chủ dữ liệu. Kiểm tra mạng rồi thử lại.';

/* Kết nối. Mỗi nơi một khóa lưu phiên riêng, để trang nhân viên và trang sinh viên không đẩy nhau ra. */
function taoKhach(khoaPhien, luuPhien = true) {
  if (!window.supabase) throw new Error('Chưa tải được thư viện kết nối');
  const { url, khoaCongKhai } = window.CAU_HINH.supabase;
  return supabase.createClient(url, khoaCongKhai, {
    auth: { storageKey: khoaPhien, persistSession: luuPhien, autoRefreshToken: luuPhien, detectSessionInUrl: false },
    db: { retry: false }, // đã có vòng tự đọc lại
    global: { fetch: (u, o) => fetch(u, { ...o, signal: o?.signal ?? AbortSignal.timeout(12000) }) }
  });
}

// Trả về data, ném lỗi khi máy chủ không trả lời được. Thẻ đăng nhập hết hạn thì làm mới rồi gọi lại một lần,
// vì điện thoại chạy chậm giờ sẽ không tự làm mới đúng lúc.
async function goi(khach, viec) {
  let r = await viec();
  if (r.error?.code === 'PGRST303') {
    await khach.auth.refreshSession();
    r = await viec();
  }
  if (r.error) throw r.error;
  return r.data;
}

// getSession tự thử lại khá lâu khi mất mạng. Lỗi mạng thì ném lỗi, KHÔNG được coi là chưa có tài khoản.
async function layPhien(khach) {
  let hen;
  const het = new Promise((_, loi) => { hen = setTimeout(loi, 12000, new Error('Hết giờ chờ phiên đăng nhập')); });
  const { data, error } = await Promise.race([khach.auth.getSession(), het]).finally(() => clearTimeout(hen));
  if (error) throw error;
  return data.session;
}

/* Giờ máy chủ. Đếm bằng performance.now() nên chỉnh đồng hồ máy cũng không ảnh hưởng. */
let mocGio = null, canLayGio = true;
const gio = () => (mocGio ? mocGio.may + performance.now() - mocGio.luc : Date.now());
async function layGio(khach) {
  if (!canLayGio) return;
  const dau = performance.now();
  const { data, error } = await khach.rpc('gio_may_chu');
  if (error) { console.warn('Chưa lấy được giờ máy chủ', error); return; } // lần đọc sau thử lại
  const cuoi = performance.now();
  mocGio = { may: Date.parse(data) + (cuoi - dau) / 2, luc: cuoi };
  canLayGio = false;
}
const conHan = l => Date.parse(l.het_han_luc) > gio();
const demNguoc = l => {
  const s = Math.max(0, Math.ceil((Date.parse(l.het_han_luc) - gio()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/* Nghe thời gian thực, và luôn tự đọc lại sau mỗi 9 giây.
   Không đợi báo mất kết nối mới đọc lại, vì điện thoại mất sóng có khi gần một phút sau mới biết.
   docLai trả về promise. Hàm trả về dùng để dừng. */
let soKenh = 0;
function theoDoi(khach, bang, loc, docLai) {
  let hen, dangDoc = false, docNua = false, dung = false;
  const doc = async () => {
    if (dung) return;
    if (dangDoc) { docNua = true; return; }
    dangDoc = true;
    try { await layGio(khach); await docLai(); } finally {
      dangDoc = false;
      if (docNua) { docNua = false; doc(); }
    }
  };
  const gomLai = () => { clearTimeout(hen); hen = setTimeout(doc, 150); }; // nhiều thay đổi liền nhau thì đọc một lần
  // Lần đọc dở trước khi khóa màn hình có thể treo, nên không đợi nó.
  const moLai = () => { if (document.visibilityState === 'visible') { canLayGio = true; dangDoc = false; doc(); } };
  const kenh = khach.channel(`theo-doi-${++soKenh}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: bang, ...(loc && { filter: loc }) }, gomLai)
    .subscribe(tt => { if (tt === 'SUBSCRIBED') gomLai(); });
  const dinhKy = setInterval(doc, 9000);
  document.addEventListener('visibilitychange', moLai);
  addEventListener('pageshow', moLai);
  addEventListener('online', moLai);
  doc();
  return () => {
    dung = true;
    clearTimeout(hen);
    clearInterval(dinhKy);
    document.removeEventListener('visibilitychange', moLai);
    removeEventListener('pageshow', moLai);
    removeEventListener('online', moLai);
    khach.removeChannel(kenh);
  };
}

/* Định dạng, luôn theo giờ Việt Nam */
const dinhGio = (kieu => x => new Date(x).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', ...kieu }));
const gioPhut = x => `${dinhGio({ hour: '2-digit', minute: '2-digit' })(x)} ngày ${dinhGio({ day: 'numeric' })(x)}/${dinhGio({ month: 'numeric' })(x)}`;
const gioGiay = dinhGio({ hour: '2-digit', minute: '2-digit', second: '2-digit' });
const so = n => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
const thongBao = (r, viec = 'Gửi lại') => thoat(r.thong_bao) + (r.gui_lai_luc ? ` ${viec} được từ <b>${gioPhut(r.gui_lai_luc)}</b>.` : '');

/* Đăng nhập bằng email và mật khẩu do Chủ dự án tạo sẵn */
const FORM_DANG_NHAP = `<form data-viec="dang-nhap" class="bieu-mau">
  <label>Email<input type="email" name="email" autocomplete="username" required></label>
  <label>Mật khẩu<input type="password" name="mat_khau" autocomplete="current-password" required></label>
  <button class="nut chinh">Đăng nhập</button></form>`;
async function dangNhap(khach, form) {
  const { error } = await khach.auth.signInWithPassword({ email: form.email.value.trim(), password: form.mat_khau.value });
  if (error) throw new Error(error.code === 'invalid_credentials' ? 'Email hoặc mật khẩu chưa đúng.' : error.status === 429 ? 'Bạn thử quá nhiều lần. Đợi vài phút rồi thử lại.' : LOI_MANG);
}
