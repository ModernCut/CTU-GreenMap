const { banDo: BD, nhom: NHOM, loiVaoKienThuc } = window.CAU_HINH;
const docJson = async duong => {
  const r = await fetch(duong, { cache: 'no-cache' }); // luôn hỏi lại máy chủ, để điện thoại không giữ nội dung cũ
  if (!r.ok) throw new Error(`${duong}: ${r.status}`);
  return r.json();
};

/* Biểu tượng: mỗi nhóm một hình ngoài khác nhau, để không phải dựa vào màu */
const HINH = {
  'tram-nuoc': ['M20 2C20 2 34 16 34 25A14 14 0 0 1 6 25C6 16 20 2 20 2Z', 'M13 25a7 7 0 0 0 7 7'],
  'thu-gom': ['M7 3H33A4 4 0 0 1 37 7V33A4 4 0 0 1 33 37H7A4 4 0 0 1 3 33V7A4 4 0 0 1 7 3Z', 'M11 13H29M17 13V10H23V13M13 13L14.5 30H25.5L27 13M18 18V25M22 18V25'],
  'can-tin': ['M20 3A17 17 0 1 1 20 37A17 17 0 1 1 20 3Z', 'M12 15H25V23A5 5 0 0 1 20 28H17A5 5 0 0 1 12 23ZM25 17H28A2 2 0 0 1 28 23H25'],
  'kien-thuc': ['M20 1L39 20L20 39L1 20Z', 'M20 15C17 13 14 13 11 13V25C14 25 17 25 20 27C23 25 26 25 29 25V13C26 13 23 13 20 15ZM20 15V27'],
  'hoat-dong': ['M20 2L36 11V29L20 38L4 29V11Z', 'M15 30V11L27 15.5L15 20']
};
function bieuTuong(nhom, daXacMinh = true) {
  const [ngoai, trong] = HINH[nhom], { mau } = NHOM.find(n => n.ma === nhom);
  const vien = daXacMinh ? `stroke="#fff" stroke-width="1.5"` : `stroke="#fff" stroke-width="2.5" stroke-dasharray="4 3"`;
  return `<svg viewBox="-1 -1 42 42" aria-hidden="true"><path d="${ngoai}" fill="${mau}" stroke="${mau}" stroke-width="3"/>`
    + `<path d="${ngoai}" fill="none" ${vien}/><path d="${trong}" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/* Bản đồ và danh sách */
let diem = [], map = null;
const tat = new Set(), ghim = new Map();

function htmlDiem(d) {
  const toaDo = d.viDo === null ? 'Chưa có tọa độ' : `${d.viDo}, ${d.kinhDo}`;
  return `<div class="dia-diem"><h3>${thoat(d.ten)}</h3>
    <div class="nhom">${thoat(NHOM.find(n => n.ma === d.nhom).ten)}</div>
    ${d.daXacMinh ? '' : '<div class="nhan">Vị trí minh họa</div>'}
    ${d.nhom === 'hoat-dong' && window.CAU_HINH.tuThuDemo ? `<p><a class="thu" href="?checkin=${encodeURIComponent(d.ma)}">Thử check-in (bản demo)</a></p>` : ''}
    <p><b>Vị trí:</b> ${thoat(d.viTri || 'Chưa có mô tả')} (${toaDo})</p>
    <p><b>Tiện ích:</b> ${thoat(d.noiDung || 'Chưa có thông tin')}</p>
    ${d.gio ? `<p><b>Giờ hoạt động:</b> ${thoat(d.gio)}</p>` : ''}
    ${d.nhom === 'kien-thuc' ? '<p><a href="?muc=kien-thuc">Mở kho kiến thức</a></p>' : ''}</div>`;
}

function veDiem() {
  for (const [ma, g] of ghim) {
    const hien = !tat.has(diem.find(d => d.ma === ma).nhom);
    if (hien) g.addTo(map); else g.remove();
  }
  const ds = diem.filter(d => !tat.has(d.nhom));
  $('danh-sach').innerHTML = ds.map(d => `<li>${bieuTuong(d.nhom, d.daXacMinh)}<div>${htmlDiem(d)}
    ${ghim.has(d.ma) ? `<button type="button" data-xem="${thoat(d.ma)}" aria-label="Xem ${thoat(d.ten)} trên bản đồ">Xem trên bản đồ</button>` : ''}</div></li>`).join('')
    || '<li>Bạn đang tắt hết các nhóm. Bật một nhóm để xem địa điểm.</li>';
}

function taoBanDo() {
  if (!window.L) { $('loi-nen').hidden = false; return; }
  map = L.map('khung-ban-do').setView(BD.tam, BD.zoom);
  map.attributionControl.setPrefix(false);
  map.zoomControl.setPosition('topright');
  L.tileLayer(BD.nen, { maxZoom: BD.zoomToiDa, attribution: BD.ghiNguon })
    .on('tileerror', () => { $('loi-nen').hidden = false; })
    .on('tileload', () => { $('loi-nen').hidden = true; })
    .addTo(map);
  for (const d of diem) {
    if (d.viDo === null) continue;
    ghim.set(d.ma, L.marker([d.viDo, d.kinhDo], {
      title: d.ten,
      icon: L.divIcon({ className: 'bieu-tuong', html: bieuTuong(d.nhom, d.daXacMinh), iconSize: [40, 40], popupAnchor: [0, -16] })
    }).bindPopup(htmlDiem(d), { maxWidth: 250, maxHeight: 230 }));
  }
}

async function moBanDo() {
  $('loc').innerHTML = NHOM.map(n => `<button type="button" aria-pressed="true" data-nhom="${n.ma}">${bieuTuong(n.ma)}${n.ten}</button>`).join('');
  try { diem = [...await docJson('du-lieu/dia-diem.json'), loiVaoKienThuc]; }
  catch (e) {
    console.error(e);
    $('danh-sach').innerHTML = '<li>Chưa tải được danh sách địa điểm. Kiểm tra mạng rồi tải lại trang.</li>';
    return;
  }
  try { taoBanDo(); } catch (e) { console.error(e); $('loi-nen').hidden = false; }
  veDiem();
}
$('loc').onclick = e => {
  const nut = e.target.closest('[data-nhom]');
  if (!nut) return;
  const ma = nut.dataset.nhom;
  if (!tat.delete(ma)) tat.add(ma);
  nut.setAttribute('aria-pressed', !tat.has(ma));
  veDiem();
};
$('danh-sach').onclick = e => {
  const g = ghim.get(e.target.dataset.xem);
  if (!g) return;
  $('khung-ban-do').scrollIntoView({ block: 'center' });
  map.setView(g.getLatLng(), Math.max(map.getZoom(), 17), { animate: false });
  g.openPopup();
};

/* Kho kiến thức */
const CHUA_XONG = 'Nội dung đang được cập nhật';
let khoKienThuc;
async function veKienThuc(maThe) {
  const o = $('kien-thuc');
  try { khoKienThuc ??= await docJson('du-lieu/kien-thuc.json'); }
  catch (e) {
    console.error(e);
    o.innerHTML = '<h1>Kiến thức môi trường</h1><p class="bao">Chưa tải được kho kiến thức. Kiểm tra mạng rồi tải lại trang.</p>';
    return;
  }
  const the = maThe && khoKienThuc.flatMap(m => m.the).find(t => t.ma === maThe);
  if (the) {
    o.innerHTML = `<div class="bai"><p class="ve-kho"><a href="?muc=kien-thuc">Tất cả chuyên mục</a></p><h1>${thoat(the.ten)}</h1>`
      + (the.noiDung?.map(p => {
        const kieu = p.danhSo ? 'ol' : 'ul';
        return `<section class="doan"><h2>${thoat(p.tieuDe)}</h2><${kieu}>${p.muc.map(m => `<li>${thoat(m)}</li>`).join('')}</${kieu}>`
          + [p.lienKet ?? []].flat().map(l => `<p><a href="${thoat(l.den)}"${/^https:/.test(l.den) ? ' target="_blank" rel="noopener"' : ''}>${thoat(l.chu)}</a></p>`).join('') + '</section>';
      }).join('') ?? `<p class="bao">${CHUA_XONG}</p>`) + '</div>';
  } else {
    o.innerHTML = '<h1>Kiến thức môi trường</h1><div class="kho">' + khoKienThuc.map(m => `<div class="chuyen-muc"><h2>${thoat(m.ten)}</h2><div class="luoi">`
      + m.the.map(t => `<a class="the${t.noiDung ? '' : ' cho-xong'}" href="?muc=kien-thuc&the=${t.ma}"><b>${thoat(t.ten)}</b><span>${thoat(t.noiDung ? t.tomTat : CHUA_XONG)}</span></a>`).join('')
      + '</div></div>').join('') + '</div>';
  }
}

/* Chuyển màn hình bằng tham số địa chỉ, để GitHub Pages không báo 404 */
const MUC = ['ban-do', 'tich-diem', 'kien-thuc', 'thong-ke'];
function hien() {
  const ts = new URLSearchParams(location.search);
  const quan = ts.get('quan')?.trim(), checkin = ts.get('checkin')?.trim(); // hai dạng link in trong mã QR
  let muc = quan || checkin ? 'tich-diem' : ts.get('muc');
  if (!MUC.includes(muc)) muc = 'ban-do';
  for (const m of MUC) $(m).hidden = m !== muc;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.search === `?muc=${muc}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (muc === 'tich-diem') TichDiem.mo(checkin ? { checkin } : quan ? { quan } : {}); else TichDiem.dong();
  if (muc === 'thong-ke') ThongKe.mo(); else ThongKe.dong();
  if (muc === 'kien-thuc') veKienThuc(ts.get('the'));
  if (muc === 'ban-do') map?.invalidateSize();
}
function denTrang(diaChi) {
  history.pushState(null, '', diaChi);
  hien();
  scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="?"]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  e.preventDefault();
  denTrang(a.href);
});
addEventListener('popstate', hien);
hien();
moBanDo();
