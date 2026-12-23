/* Trang nhân viên quán. Khóa lưu phiên khác với trang sinh viên. */
const o = $('nhan-vien');
let k, quan = null, dung = null;
const the = new Map(); // id yêu cầu -> { l, li, xong }

async function vao() {
  let phien, vaiTro, ten;
  try {
    k ??= taoKhach('gm-nhan-vien');
    phien = await layPhien(k);
    if (phien) {
      [vaiTro] = await goi(k, () => k.from('phan_quyen').select().eq('tai_khoan', phien.user.id));
      if (vaiTro?.vai_tro === 'nhan-vien') [{ ten }] = await goi(k, () => k.from('diem_quet').select().eq('ma', vaiTro.quan));
    }
  } catch (e) {
    console.error(e);
    o.innerHTML = `<h1>Trang nhân viên quán</h1><div class="bao" role="alert"><p>${LOI_MANG}</p><button type="button" class="nut" data-nut="thu-lai">Thử lại</button></div>`;
    return;
  }
  if (!phien) {
    o.innerHTML = `<h1>Trang nhân viên quán</h1><div class="khoi"><h2>Đăng nhập</h2>${FORM_DANG_NHAP}</div><p><a href="./">Về trang chính</a></p>`;
    return;
  }
  const thoatRa = '<button type="button" class="nut-chu" data-nut="dang-xuat">Đăng xuất</button>';
  if (vaiTro?.vai_tro !== 'nhan-vien') {
    o.innerHTML = `<h1>Trang nhân viên quán</h1><div class="bao" role="alert"><p>Tài khoản này không phải nhân viên quán.</p>${thoatRa}</div>`;
    return;
  }
  quan = vaiTro.quan;
  o.innerHTML = `<h1>${thoat(ten)} <small>(${thoat(quan)})</small></h1>
    <p>Nhìn bình hoặc hộp thật, so mã 4 số trên máy sinh viên, rồi bấm Xác nhận.</p>
    <p id="tinh-trang" role="status">Đang tải...</p><ul id="yeu-cau" aria-live="polite"></ul><p id="trong" class="bao" hidden>Chưa có yêu cầu nào đang chờ.</p>${thoatRa}`;
  dung = theoDoi(k, 'luot_tich_diem', `quan=eq.${quan}`, doc);
}

async function doc() {
  let ds;
  try {
    ds = await goi(k, () => k.from('luot_tich_diem').select().eq('quan', quan).eq('trang_thai', 'CHO').order('id', { ascending: false }).limit(50));
  } catch (e) {
    console.error(e);
    if (dung) $('tinh-trang').textContent = 'Mất kết nối, đang tự thử lại.';
    return;
  }
  if (!dung) return;
  $('tinh-trang').textContent = `Cập nhật lúc ${gioGiay(gio())}`;
  const con = new Set(ds.map(l => l.id));
  for (const [id, t] of the) if (!con.has(id) && !t.giu) bo(id); // máy khác đã xử lý
  for (const l of ds.reverse()) if (!the.has(l.id) && conHan(l)) them(l);
  nhip();
}

// Mỗi yêu cầu là một phần tử giữ nguyên chỗ, để danh sách không nhảy lúc nhân viên đang bấm.
function them(l) {
  const li = document.createElement('li');
  li.className = 'khoi';
  li.dataset.id = l.id;
  li.innerHTML = `<p class="ma-so">${thoat(l.ma_doi_chieu)}</p><p><b>${LOAI[l.loai]}</b>. Còn lại <b class="dem"></b></p>
    <div class="hai-nut"><button type="button" class="nut chinh" data-ham="xac_nhan_yeu_cau">Xác nhận</button><button type="button" class="nut" data-ham="tu_choi_yeu_cau">Từ chối</button></div>
    <p class="tra-loi" role="alert" hidden></p>`;
  $('yeu-cau').append(li);
  the.set(l.id, { l, li, giu: false });
}
function bo(id) { the.get(id)?.li.remove(); the.delete(id); }

function nhip() {
  if (!dung) return;
  for (const [id, t] of the) {
    if (!t.giu && !conHan(t.l)) bo(id);
    else t.li.querySelector('.dem').textContent = demNguoc(t.l);
  }
  $('trong').hidden = the.size > 0 || $('tinh-trang').textContent === 'Đang tải...';
}
setInterval(nhip, 1000);

function traLoi(t, chu, lop, conBam) {
  const p = t.li.querySelector('.tra-loi');
  p.hidden = false;
  p.className = `tra-loi ${lop}`;
  p.innerHTML = chu;
  for (const b of t.li.querySelectorAll('.hai-nut button')) b.disabled = !conBam;
  if (!conBam) setTimeout(() => { bo(t.l.id); nhip(); }, 10000);
}

async function xuLy(nut) {
  const id = Number(nut.closest('li').dataset.id), t = the.get(id);
  t.giu = true; // giữ thẻ lại để hiện kết quả
  for (const b of t.li.querySelectorAll('.hai-nut button')) b.disabled = true;
  try {
    const r = await goi(k, () => k.rpc(nut.dataset.ham, { p_id: id }));
    if (r.ok) traLoi(t, r.trang_thai === 'XAC_NHAN' ? `Đã xác nhận, cộng ${r.so_diem} điểm.` : 'Đã từ chối.', 'duoc', false);
    else {
      const conCho = ['CHUA_DU_GIO', 'DU_LUOT_NGAY'].includes(r.ma_loi); // vẫn từ chối được
      const them = { XAC_NHAN: ' Kết quả: đã xác nhận.', TU_CHOI: ' Kết quả: đã từ chối.' }[r.trang_thai] ?? '';
      traLoi(t, thongBao(r) + them, 'loi', conCho);
      if (conCho) t.giu = false;
    }
  } catch (e) {
    console.error(e);
    traLoi(t, 'Chưa nhận được trả lời của máy chủ. Kiểm tra mạng rồi bấm lại, bấm lại không bị cộng hai lần.', 'loi', true);
  }
}

o.onsubmit = async e => {
  e.preventDefault();
  const f = e.target, nut = f.querySelector('button');
  if (nut.disabled) return;
  nut.disabled = true;
  try { await dangNhap(k, f); await vao(); } catch (x) {
    let p = f.querySelector('.loi');
    if (!p) { p = document.createElement('p'); p.className = 'loi'; p.setAttribute('role', 'alert'); f.append(p); }
    p.textContent = x.message;
  }
  nut.disabled = false;
};
o.onclick = async e => {
  const nut = e.target.closest('button');
  if (nut?.dataset.ham) xuLy(nut);
  else if (nut?.dataset.nut === 'thu-lai') vao();
  else if (nut?.dataset.nut === 'dang-xuat') {
    dung?.(); dung = null; the.clear(); quan = null;
    await k.auth.signOut({ scope: 'local' }); // chỉ thoát máy này
    vao();
  }
};
vao();
