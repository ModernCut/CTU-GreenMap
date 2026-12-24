/* Màn hình Tích điểm và Check-in của sinh viên. Hai màn hình dùng chung cách vào tài khoản. */
const TichDiem = (() => {
  const o = $('tich-diem');
  const TEN_TT = { CHO: 'Đang chờ quán', XAC_NHAN: 'Đã xác nhận', TU_CHOI: 'Bị từ chối', HET_HAN: 'Hết hạn' };
  const DU_DIEM = 'Đủ điều kiện quy đổi theo quy định được phê duyệt';
  // Bình nước của thẻ điểm, day là phần đã đầy từ 0 đến 1.
  const THAN_BINH = 'M22 32H58C60 40 70 43 70 56V112A12 12 0 0 1 58 124H22A12 12 0 0 1 10 112V56C10 43 20 40 22 32Z';
  const binhNuoc = day => `<svg class="binh" viewBox="0 0 80 130" aria-hidden="true"><clipPath id="than-binh"><path d="${THAN_BINH}"/></clipPath>
    <path d="${THAN_BINH}" fill="#fff" fill-opacity=".14"/><g clip-path="url(#than-binh)"><path transform="translate(0 ${(92 * (1 - day)).toFixed(1)})" d="M-40 34Q-25 28 -10 34T20 34T50 34T80 34T110 34T140 34V240H-40Z" fill="#5fc3d6"/></g>
    <path d="${THAN_BINH}" fill="none" stroke="#fff" stroke-width="3.5"/><rect x="18" y="18" width="44" height="14" rx="4" fill="#c5e36b"/><path d="M30 18V10a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v8" fill="none" stroke="#c5e36b" stroke-width="4"/>
    <path d="M28 86C27 73 36 66 51 66C52 80 44 89 32 87M28 93C31 85 36 79 42 75" fill="#c5e36b" stroke="#12492f" stroke-width="2" stroke-linecap="round"/></svg>`;
  let k = null, mo = false, ts = {}, d = null, lanTai = 0;
  let form = '';          // '', 'canh-bao', 'dang-nhap'
  let theoId = null;      // lượt vừa gửi hoặc đang chờ, để báo kết quả
  let daCheckIn = null, matMang = false, dungNghe = null, htmlCu = '';

  const trangThai = l => (l.trang_thai === 'CHO' && !conHan(l) ? 'HET_HAN' : l.trang_thai);
  const dangCho = () => d?.luot?.find(l => trangThai(l) === 'CHO');
  const tenDiem = ma => d.diemQuet.find(q => q.ma === ma)?.ten ?? ma;
  const timDiem = (ma, loai) => d.diemQuet.find(q => q.loai === loai && q.dang_dung && q.ma.toLowerCase() === ma.trim().toLowerCase());
  const nhanMau = q => (q.da_xac_minh ? '' : ' <span class="nhan">Địa điểm minh họa</span>');

  async function doc() {
    k ??= taoKhach('gm-sinh-vien');
    const phien = await layPhien(k);
    const bang = (ten, loc = x => x) => goi(k, () => loc(k.from(ten).select()));
    const cua = ten => (phien ? bang(ten, x => x.eq('tai_khoan', phien.user.id)) : []);
    const [, [cauHinh], diemQuet, donVi, [vaiTro], [hoSo], luot] = await Promise.all([layGio(k), bang('cau_hinh'), bang('diem_quet'),
      bang('don_vi', x => x.order('ma')), cua('phan_quyen'), cua('ho_so'),
      phien ? bang('luot_tich_diem', x => x.eq('tai_khoan', phien.user.id).order('tao_luc', { ascending: false })) : []]);
    return { phien, cauHinh, diemQuet, donVi, vaiTro, hoSo, luot };
  }

  async function tai() {
    const lan = ++lanTai;
    try {
      const moi = await doc();
      if (lan !== lanTai || !mo) return;
      d = moi;
      matMang = false;
    } catch (e) {
      console.error(e);
      if (lan !== lanTai || !mo) return;
      matMang = true;
    }
    const cho = dangCho();
    if (cho) theoId = cho.id;
    ve();
    if (cho && !dungNghe) dungNghe = theoDoi(k, 'luot_tich_diem', `tai_khoan=eq.${d.phien.user.id}`, tai);
    if (!cho && !matMang) ngungNghe();
  }
  function ngungNghe() { dungNghe?.(); dungNghe = null; }

  /* Các mảnh giao diện */
  function luat() {
    const c = d.cauHinh, cach = c.cach_nhau_phut % 60 ? `${c.cach_nhau_phut} phút` : `${c.cach_nhau_phut / 60} giờ`;
    return `<h2>Cách tính điểm</h2><ul class="luat">
      <li>Mỗi lượt được quán xác nhận: <b>${c.diem_moi_luot} điểm</b>. Đây là mức tạm dùng.</li>
      <li>Mỗi ngày tối đa <b>${c.so_luot_ngay} lượt</b>, hai lượt cách nhau ít nhất <b>${cach}</b>.</li>
      <li>Yêu cầu hết hạn sau <b>${c.han_phut} phút</b> nếu quán chưa xác nhận.</li></ul>
      <p><a href="?muc=kien-thuc&the=mang-binh-hop">Xem cách mang bình, hộp cá nhân</a></p>`;
  }
  const baoDemo = () => (window.CAU_HINH.tuThuDemo
    ? `<p class="bao-demo">Bản demo: ngoài buổi trình bày không có nhân viên trực, nên yêu cầu sẽ tự hết hạn sau ${d.cauHinh.han_phut} phút và điểm không đổi.</p>` : '');
  const LUU_Y = '<p class="luu-y">Điểm trong bản demo này không dùng để xét điểm rèn luyện.</p>';

  function vaoTaiKhoan() {
    if (form === 'dang-nhap') return `<div class="khoi"><h2>Đăng nhập tài khoản demo</h2>${FORM_DANG_NHAP}<button type="button" class="nut-chu" data-nut="huy">Hủy</button></div>`;
    if (form === 'canh-bao') return `<div class="khoi canh-bao" role="alert"><h2>Bạn sẽ mất điểm của tài khoản đang dùng</h2>
      <p>Tài khoản ${thoat(d.hoSo?.ten_hien_thi ?? 'hiện tại')} là tài khoản tạm trên trình duyệt này. Đăng nhập tài khoản demo rồi thì điểm của tài khoản tạm sẽ không lấy lại được.</p>
      <button type="button" class="nut chinh" data-nut="huy">Hủy, giữ tài khoản này</button>
      <button type="button" class="nut" data-nut="dong-y">Vẫn đăng nhập tài khoản demo</button></div>`;
    if (!d.phien) return `<div class="khoi"><p>Bấm "Bắt đầu" để có một tài khoản tạm trên trình duyệt này. Không cần họ tên, email hay mã số sinh viên.</p>
      ${ts.checkin ? '' : baoDemo()}<form data-viec="bat-dau"><button class="nut chinh">Bắt đầu</button></form>
      <button type="button" class="nut-chu" data-nut="dang-nhap">Đăng nhập tài khoản demo</button></div>`;
    if (['nhan-vien', 'quan-tri'].includes(d.vaiTro?.vai_tro)) return `<div class="khoi"><p>Đây là tài khoản nhân viên hoặc quản trị, không tích điểm và không check-in.</p>
      <p><a href="nhan-vien.html">Mở trang nhân viên</a></p><form data-viec="dang-xuat"><button class="nut">Đăng xuất</button></form></div>`;
    if (!d.hoSo) return `<form data-viec="tao-ho-so" class="khoi bieu-mau"><h2>Chọn đơn vị của bạn</h2>
      <label>Đơn vị<select name="don_vi" required><option value="">Chọn một đơn vị</option>
      ${d.donVi.filter(x => x.chon_duoc).map(x => `<option value="${thoat(x.ma)}">${thoat(x.ten)}</option>`).join('')}</select></label>
      <p>Trang sẽ tự đặt cho bạn một tên hiển thị.</p><button class="nut chinh">Tiếp tục</button></form>${doiTaiKhoan()}`;
    return '';
  }

  const doiTaiKhoan = () => (d.phien.user.is_anonymous
    ? '<p class="nho">Tài khoản tạm gắn với trình duyệt này. Hãy quét QR bằng camera của điện thoại, vì trình duyệt bên trong ứng dụng khác có thể ra tài khoản khác.</p><button type="button" class="nut-chu" data-nut="dang-nhap">Đăng nhập tài khoản demo</button>'
    : '<form data-viec="dang-xuat"><button class="nut-chu">Đăng xuất tài khoản demo</button></form>');

  function nhapMa(loi = '') {
    return `<form data-viec="nhap-ma" class="khoi bieu-mau">${loi}<h2>Đang ở quán?</h2><p>Dùng camera của điện thoại quét mã QR tại quầy. Camera hỏng thì nhập mã in dưới QR.</p>
      <label>Mã quán<input name="ma" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="Ví dụ: ${thoat(d.diemQuet.find(q => q.loai === 'quan' && q.dang_dung)?.ma ?? '')}" required></label>
      <button class="nut chinh">Mở quán</button></form>`;
  }

  function guiYeuCau(vuaHetHan) {
    if (!ts.quan) return nhapMa();
    const q = timDiem(ts.quan, 'quan');
    if (!q) return nhapMa(`<p class="loi" role="alert">Không tìm thấy quán có mã "${thoat(ts.quan)}".</p>`);
    return `<form data-viec="gui" class="khoi bieu-mau"><h2>${thoat(q.ten)}${nhanMau(q)}</h2>
      <fieldset><legend>Bạn mang gì đến quán?</legend><div class="chon">
      ${Object.entries(LOAI).map(([ma, ten]) => `<label><input type="radio" name="loai" value="${ma}" required><span>${ten}</span></label>`).join('')}</div></fieldset>
      ${vuaHetHan ? '' : baoDemo()}<button class="nut chinh">Gửi yêu cầu cho quán</button></form>
      <p><a href="?muc=tich-diem">Nhập mã quán khác</a></p>`;
  }

  function ketQua() {
    const l = theoId && d.luot.find(x => x.id === theoId);
    if (!l) return '';
    const tt = trangThai(l);
    if (tt === 'XAC_NHAN') return `<div class="khoi duoc"><h2>${thoat(tenDiem(l.quan))} đã xác nhận</h2><p class="so-lon">+${l.so_diem} điểm</p></div>`;
    if (tt === 'TU_CHOI') return `<div class="khoi canh-bao"><h2>${thoat(tenDiem(l.quan))} đã từ chối yêu cầu</h2><p>Điểm không đổi. Hỏi lại nhân viên rồi gửi yêu cầu mới.</p></div>`;
    if (tt === 'HET_HAN') return `<div class="khoi canh-bao"><h2>Hết hạn</h2>${window.CAU_HINH.tuThuDemo
      ? `<p>Chưa có ai xác nhận nên yêu cầu đã tự đóng. Điểm không đổi.</p><p class="bao-demo">Bản demo: ngoài buổi trình bày không có nhân viên trực. Bạn gửi lại thì yêu cầu cũng sẽ tự hết hạn sau ${d.cauHinh.han_phut} phút.</p>
        <p>Phần khác vẫn dùng được: <a href="?muc=ban-do">Bản đồ</a>, <a href="?muc=kien-thuc">Kiến thức</a>, <a href="?muc=thong-ke">Thống kê</a>.</p>`
      : '<p>Quán chưa xác nhận kịp. Điểm không đổi, bạn gửi lại được ngay.</p>'}</div>`;
    return `<div class="khoi cho"><h2>Đưa mã này cho nhân viên ${thoat(tenDiem(l.quan))}</h2><p class="ma-so">${l.ma_doi_chieu}</p>
      <p>${LOAI[l.loai]}. Còn lại <b class="dem" data-dem></b></p><p>Giữ màn hình này mở. Kết quả tự hiện khi quán xác nhận.</p>${baoDemo()}</div>`;
  }

  function diemSo() {
    const tong = d.luot.reduce((a, l) => a + l.so_diem, 0), moc = d.cauHinh.moc_quy_doi;
    return `<div class="khoi diem-the">${binhNuoc(Math.min(tong / moc, 1))}<div><p class="nho">${thoat(d.hoSo.ten_hien_thi)}, ${thoat(d.donVi.find(x => x.ma === d.hoSo.don_vi)?.ten)}</p>
      <h2>Điểm của bạn</h2><p class="so-lon" id="tong-diem">${tong} <small>/ ${moc} điểm</small></p>
      <progress max="${moc}" value="${Math.min(tong, moc)}" aria-label="Tiến độ đến ${moc} điểm"></progress>
      ${tong >= moc ? `<p class="du-diem">${DU_DIEM}</p>` : `<p>Còn ${moc - tong} điểm nữa là đến mốc ${moc}.</p>`}</div></div>`;
  }

  function lichSu() {
    return `<h2>Lịch sử lượt</h2>` + (d.luot.length ? `<ul class="lich-su">${d.luot.map(l => {
      const tt = trangThai(l);
      return `<li><div><b>${LOAI[l.loai]}</b>, ${thoat(tenDiem(l.quan))}${l.mau ? ' <span class="nhan">Lượt mẫu</span>' : ''}<br><span class="nho">${gioPhut(l.tao_luc)}</span></div>
        <div class="tt ${tt}">${TEN_TT[tt]}${tt === 'XAC_NHAN' ? `<br>+${l.so_diem}` : ''}</div></li>`;
    }).join('')}</ul>` : '<p>Chưa có lượt nào.</p>');
  }

  function checkIn() {
    const q = timDiem(ts.checkin, 'check-in');
    if (!q) return `<p class="loi" role="alert">Không tìm thấy điểm check-in có mã "${thoat(ts.checkin)}".</p><p><a href="?muc=ban-do">Về bản đồ</a></p>`;
    return `<h2>${thoat(q.ten)}${nhanMau(q)}</h2>`;
  }

  function ve() {
    let h = `<h1>${ts.checkin ? 'Check-in' : 'Tích điểm'}</h1>`;
    if (!d) h += matMang ? `<div class="bao" role="alert"><p>${LOI_MANG}</p><p>Bản đồ và kho kiến thức vẫn dùng được.</p><button type="button" class="nut" data-nut="thu-lai">Thử lại</button></div>` : '<p>Đang tải...</p>';
    else {
      if (matMang) h += '<p class="loi" role="status">Mất kết nối. Trang đang tự thử lại.</p>';
      const vao = vaoTaiKhoan();
      if (ts.checkin) {
        h += checkIn();
        if (timDiem(ts.checkin, 'check-in')) {
          h += '<p>Check-in chỉ được đếm vào thống kê, không cộng điểm. Mỗi điểm một lượt mỗi ngày.</p>' + (vao || (daCheckIn
            ? `<div class="khoi duoc" role="status"><h2>Đã check-in tại ${thoat(daCheckIn)}</h2><p>Điểm của bạn không đổi.</p><p><a href="?muc=thong-ke">Xem thống kê</a></p></div>`
            : '<form data-viec="check-in" class="khoi"><button class="nut chinh">Check-in tại đây</button></form>') + doiTaiKhoan());
        }
      } else {
        const q = ts.quan && timDiem(ts.quan, 'quan');
        if (vao && q) h += `<p>Quán: <b>${thoat(q.ten)}</b></p>`;
        const l = d.luot.find(x => x.id === theoId), tt = l && trangThai(l);
        // Mã quán sai thì báo ngay, chưa mời tạo tài khoản.
        if (vao) h += (ts.quan && !q ? guiYeuCau() : vao) + LUU_Y + luat();
        else h += `<div class="hai-ben"><div><div role="status">${ketQua()}</div>${tt === 'CHO' || tt === 'XAC_NHAN' ? '' : guiYeuCau(tt === 'HET_HAN')}</div>
          <div class="phu">${diemSo()}${LUU_Y}</div><div class="duoi">${lichSu()}${luat()}${doiTaiKhoan()}</div></div>`;
      }
    }
    if (h !== htmlCu) o.innerHTML = htmlCu = h; // không vẽ lại khi không có gì đổi, để khỏi mất chữ đang gõ
    nhip();
  }

  function nhip() {
    const the = o.querySelector('[data-dem]');
    if (!the) return;
    const l = d.luot.find(x => x.id === theoId);
    if (conHan(l)) the.textContent = demNguoc(l); else { ve(); tai(); }
  }
  setInterval(() => mo && nhip(), 1000);

  /* Việc của người dùng. Trả về chuỗi HTML nếu bị từ chối, ném lỗi nếu mất mạng. */
  const ham = async (ten, thamSo) => goi(k, () => k.rpc(ten, thamSo));
  const viec = {
    'bat-dau': async () => {
      const { error } = await k.auth.signInAnonymously();
      if (error?.status === 429) return 'Mạng này vừa tạo quá nhiều tài khoản. Đợi một lúc rồi thử lại, hoặc chuyển sang 4G.';
      if (error) throw error;
    },
    'dang-nhap': async f => {
      try { await dangNhap(k, f); } catch (e) { return e.message; }
      form = ''; theoId = null; daCheckIn = null;
    },
    'dang-xuat': async () => {
      const { error } = await k.auth.signOut({ scope: 'local' }); // chỉ thoát máy này
      if (error) throw error;
      theoId = null; daCheckIn = null;
    },
    'tao-ho-so': async f => {
      const r = await ham('tao_ho_so', { p_don_vi: f.don_vi.value });
      if (!r.ok && r.ma_loi !== 'DA_CO_HO_SO') return thongBao(r);
    },
    'nhap-ma': async f => {
      const ma = f.ma.value.trim(), q = timDiem(ma, 'quan');
      if (!q) return `Không tìm thấy quán có mã "${thoat(ma)}".`;
      theoId = null;
      denTrang(`?quan=${encodeURIComponent(q.ma)}`);
    },
    gui: async f => {
      const r = await ham('gui_yeu_cau', { p_quan: timDiem(ts.quan, 'quan').ma, p_loai: f.loai.value });
      if (r.ma_loi === 'DANG_CHO') { theoId = r.id; return; }
      if (!r.ok) return thongBao(r);
      theoId = r.id;
    },
    'check-in': async () => {
      const r = await ham('ghi_check_in', { p_diem: timDiem(ts.checkin, 'check-in').ma });
      if (!r.ok) return thongBao(r, 'Check-in lại');
      daCheckIn = r.ten;
    }
  };
  o.onsubmit = async e => {
    e.preventDefault();
    const f = e.target, nut = f.querySelector('button');
    if (nut.disabled) return;
    nut.disabled = true;
    let loi;
    try { loi = await viec[f.dataset.viec](f); } catch (x) { console.error(x); loi = LOI_MANG; }
    if (loi) {
      let p = f.querySelector('.loi-viec');
      if (!p) { p = document.createElement('p'); p.className = 'loi loi-viec'; p.setAttribute('role', 'alert'); f.append(p); }
      p.innerHTML = loi;
    } else await tai();
    nut.disabled = false;
  };
  o.onclick = e => {
    const nut = e.target.closest('[data-nut]')?.dataset.nut;
    if (!nut) return;
    if (nut === 'thu-lai') { matMang = false; ve(); tai(); return; }
    form = { 'dang-nhap': d.phien?.user.is_anonymous ? 'canh-bao' : 'dang-nhap', 'dong-y': 'dang-nhap', huy: '' }[nut];
    ve();
  };
  // Đang chờ quán thì theoDoi đã lo phần đọc lại.
  const moLai = () => { if (mo && !dungNghe && document.visibilityState === 'visible') { canLayGio = true; tai(); } };
  document.addEventListener('visibilitychange', moLai);
  addEventListener('online', moLai);

  return {
    mo(thamSo) {
      const doi = JSON.stringify(thamSo) !== JSON.stringify(ts);
      ts = thamSo; mo = true;
      if (doi) { form = ''; daCheckIn = null; if (!dangCho()) theoId = null; }
      ve();
      tai();
    },
    dong() { if (!mo) return; mo = false; ngungNghe(); }
  };
})();
