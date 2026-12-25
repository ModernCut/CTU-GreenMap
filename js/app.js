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

/* Bản đồ và danh sách. Hai danh sách tra riêng: diem (dia-diem.json) và V.noi (ban-do.json).
   Không gộp theo mã, vì KT vừa là Trường Kinh tế vừa là lối vào kho kiến thức. */
let diem = [], map = null, V = null;
let khungNha = null; // khung nhìn ở mức toàn khu
let soDo = null, tuyen = null, rongCu = 0; // mã nơi đang mở sơ đồ; đường đang vẽ; bề rộng khung lần canh gần nhất
let ghimDiem = new Map(), ghimNoi = new Map(), dangHien = [], lopPhu, khungTruong;
const tat = new Set();
const noiCua = ma => V?.noi.find(n => n.ma === ma);
const tramCua = ma => diem.filter(d => d.noiDat === ma);
const loiVao = n => n.cua ?? [n.viDo, n.kinhDo]; // nơi đến của đường đi: lối vào nếu biết, không thì tâm tòa nhà
const linkGoogle = n => `<a class="google" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${loiVao(n)}&travelmode=walking">Mở Google Maps từ chỗ bạn đứng</a>`;
const nutNoi = n => `<div class="nut-noi"><button type="button" class="nut" data-duong="${n.ma}">Chỉ đường</button><button type="button" class="nut" data-so-do="${n.ma}">Xem sơ đồ</button></div>`;

// n: địa điểm chung trùng chỗ với điểm hoạt động (Hội trường Rùa, Văn phòng Đoàn - Hội), nếu có
function htmlDiem(d, n) {
  const toaDo = d.viDo === null ? 'Chưa có tọa độ' : `${d.viDo}, ${d.kinhDo}`, nhom = NHOM.find(x => x.ma === d.nhom);
  return `<div class="dia-diem" style="--nhom:${nhom.mau}"><h3>${thoat(d.ten)}</h3>
    <div class="nhom">${thoat(nhom.ten)}</div>
    ${d.daXacMinh ? '' : '<div class="nhan">Vị trí minh họa</div>'}
    ${d.nhom === 'hoat-dong' && window.CAU_HINH.tuThuDemo ? `<p><a class="thu" href="?checkin=${encodeURIComponent(d.ma)}">Thử check-in (bản demo)</a></p>` : ''}
    <p><b>Vị trí:</b> ${n ? thoat(n.viTri) : `${thoat(d.viTri || 'Chưa có mô tả')} <span class="toa-do">(${toaDo})</span>`}</p>
    <p><b>Tiện ích:</b> ${thoat(d.noiDung || 'Chưa có thông tin')}</p>
    ${d.gio ? `<p><b>Giờ hoạt động:</b> ${thoat(d.gio)}</p>` : ''}
    ${d.nhom === 'kien-thuc' ? '<p><a href="?muc=kien-thuc">Mở kho kiến thức</a></p>' : ''}
    ${n ? `<p class="nguon">${thoat(n.nguon)}.</p>${nutNoi(n)}` : ''}</div>`;
}
function htmlNoi(n) {
  const tram = tramCua(n.ma);
  return `<div class="dia-diem"><h3>${thoat(n.ten)}</h3>
    <p><b>Vị trí:</b> ${thoat(n.viTri)}</p>
    <p><b>Tiện ích xanh:</b> ${tram.length ? `${tram.length} trạm minh họa, chưa có thật: ${tram.map(d => thoat(d.ten)).join(', ')}.` : 'Bản demo chưa có tiện ích xanh ở đây.'}</p>
    <p class="nguon">${thoat(n.nguon)}.</p>${nutNoi(n)}</div>`;
}

function veDiem() {
  if (map) hienGhim();
  const ds = diem.filter(d => !tat.has(d.nhom));
  $('danh-sach').innerHTML = ds.map(d => `<li>${bieuTuong(d.nhom, d.daXacMinh)}<div>${htmlDiem(d)}
    ${ghimDiem.has(d.ma) ? `<button type="button" data-xem="${thoat(d.ma)}" aria-label="Xem ${thoat(d.ten)} trên bản đồ">Xem trên bản đồ</button>` : ''}</div></li>`).join('')
    || '<li>Bạn đang tắt hết các nhóm. Bật một nhóm để xem địa điểm.</li>';
}

const MAU = {
  co: '#bfe3a8', ruong: '#d3e6a2', san: '#8fcf9b', nuoc: '#4a9cc9', nha: '#fbf6e6', 'don-vi': '#f0a070', 'noi-chung': '#f2cf72'
};
const HINH_NOI = {
  nha: '<path d="M3 10 12 4l9 6M5 10v9h14v-9M9.5 19v-5h5v5"/>', sach: '<path d="M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2ZM12 6v14"/>',
  tt: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>', giuong: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/>',
  hoc: '<path d="M3 9.5 12 5l9 4.5-9 4.5ZM7 12v4.5c3 2 7 2 10 0V12"/>', yte: '<path d="M12 5v14M5 12h14"/>'
};

// Cổng trường: hai trụ, mái ngang, hai cánh cửa mở
const HINH_CONG = '<i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 7.5 12 3l10 4.5M4.5 8v13M19.5 8v13M4.5 10.5h15M8 21v-7l-3.5-1.5M16 21v-7l3.5-1.5"/></svg></i>';

/* Mỗi biểu tượng khai báo cỡ xa/gần (nửa bề rộng, px) và mức hiện; vị trí cuối do xepCho() quyết định */
function taoGhim(o, html, the, { ten = '', lop = '', xa, gan, muc = 1, batBuoc = false, dungYen = false }) {
  const g = L.marker([o.viDo, o.kinhDo], {
    title: the ? o.ten : '', interactive: !!the, keyboard: !!the, zIndexOffset: batBuoc ? 1000 : 0,
    icon: L.divIcon({ className: `ghim ${lop}`, iconSize: null, html: html + (ten ? `<span class="ten">${ten}</span>` : '') })
  });
  if (the) g.bindPopup(the, { maxWidth: Math.min(270, innerWidth - 92), minWidth: Math.min(220, innerWidth - 92), maxHeight: 375, autoPanPaddingTopLeft: [10, 10], autoPanPaddingBottomRight: [10, 10] });
  return Object.assign(g, { xa, gan, muc, batBuoc, dungYen });
}

function taoBanDo() {
  map = L.map('khung-ban-do', { zoomSnap: .05, zoomDelta: .75, renderer: L.svg({ padding: .6 }), maxZoom: BD.zoomToiDa, zoomControl: false, maxBoundsViscosity: .9 });
  L.control.zoom({ position: 'bottomright', zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(map);
  map.attributionControl.setPrefix(false).setPosition('bottomleft').addAttribution(BD.ghiNguon);
  const to = (c, mau, them) => L.polygon(c, { stroke: false, fillColor: mau, fillOpacity: 1, interactive: false, ...them }).addTo(map);
  // Chiếc xuồng là một phần của bản vẽ: đi theo bản đồ, nằm dưới lớp đất nên không đè lên nhà hay tên
  const o = L.polygon(V.ranh).getBounds(), tai = (x, y) => [o.getNorth() - y * (o.getNorth() - o.getSouth()), o.getWest() + x * (o.getEast() - o.getWest())];
  L.svgOverlay($('xuong'), [tai(.03, .08), tai(.3, .23)], { pane: 'tilePane' }).addTo(map);
  const theo = (...l) => V.lop.filter(x => l.includes(x.l));
  to(V.ranh.map(p => [p[0] - .00022, p[1] + .00006]), '#4f9fb8');
  to(V.ranh.map(p => [p[0] - .00012, p[1] + .00003]), '#c79a5b');
  khungTruong = to(V.ranh, '#d9efb8', { stroke: true, color: '#fff', weight: 2.5 }).getBounds();
  for (const x of theo('co', 'ruong', 'san', 'nuoc')) x.c.forEach(c => to(c, MAU[x.l]));
  for (const x of theo('muong')) L.polyline(x.c, { color: MAU.nuoc, weight: 3, interactive: false }).addTo(map);
  const duong = [];
  for (const [mau, them] of [['#c9d6c4', 2.5], ['#fff', 0]]) for (const x of theo('duong', 'nho'))
    duong.push([L.polyline(x.c, { color: mau, interactive: false, lineCap: 'round' }).addTo(map), x.l === 'duong' ? 6 : 2.5, them]);
  V.cay.forEach((p, i) => L.circle(p, { stroke: false, fillOpacity: 1, interactive: false, radius: 4 + i % 3 * 1.2, fillColor: ['#6dbb74', '#86c96f', '#58aa6c'][i % 3] }).addTo(map));
  const nha = theo('nha'), loaiNha = x => noiCua(x.u)?.loai ?? 'nha';
  for (const x of nha) x.c.forEach(c => to(c.map(v => v.map(p => [p[0] - .000035, p[1] + .00003])), { 'don-vi': '#a35a35', 'noi-chung': '#a8832f', nha: '#b9b694' }[loaiNha(x)]));
  for (const x of nha) x.c.forEach(c => to(c, MAU[loaiNha(x)], { stroke: true, weight: 1, color: { 'don-vi': '#c46a3c', 'noi-chung': '#b98f2c', nha: '#cdbf9b' }[loaiNha(x)] }));
  lopPhu = L.layerGroup().addTo(map);

  const cong = V.cong.map(c => Object.assign(taoGhim(c, HINH_CONG, null, { ten: c.ten, lop: 'cong', xa: 10, gan: 13, batBuoc: true, dungYen: true }), { cong: c.ma }));
  for (const n of V.noi) {
    if (!n.muc) continue; // mức 0: đã có biểu tượng hoạt động ở đó
    ghimNoi.set(n.ma, taoGhim(n, `<i><svg viewBox="0 0 24 24" aria-hidden="true">${HINH_NOI[n.hinh] ?? HINH_NOI.nha}</svg></i>`
      + ['tram-nuoc', 'thu-gom'].filter(k => tramCua(n.ma).some(d => d.nhom === k)).map(k => `<em data-nhom="${k}">${bieuTuong(k, false)}</em>`).join(''),
      () => htmlNoi(n), { ten: thoat(n.ngan), lop: `noi ${n.loai}`, xa: 10, gan: n.muc === 2 ? 12 : 14, muc: BD.anTrenDienThoai.includes(n.ma) ? 'may-tinh' : n.muc }));
  }
  for (const d of diem) {
    if (d.viDo === null) continue;
    const n = noiCua(BD.trungNoi[d.ma]);
    ghimDiem.set(d.ma, taoGhim(d, bieuTuong(d.nhom, d.daXacMinh), () => htmlDiem(d, n), {
      ten: d.noiDat ? `${thoat(d.ten)}<b>minh họa</b>` : n ? thoat(n.ngan) : '', lop: d.noiDat ? 'nhom-bd tram' : 'nhom-bd', xa: 14, gan: 19, batBuoc: !!d.noiDat
    }));
  }
  hienGhim.cong = cong;

  map.on('zoomend', () => {
    const k = 2 ** (map.getZoom() - 17.5);
    for (const [p, w, them] of duong) p.setStyle({ weight: Math.max(1.4, w * k) + them * Math.min(1, k) });
    $('bao-ban-do').classList.toggle('phong-to', map.getZoom() > map.getMinZoom() + .01);
    xepCho();
  });
  // Mở thẻ thì bản đồ tự trượt cho đủ thẻ: thả giới hạn kéo trong lúc trượt rồi khóa lại ở chỗ mới.
  let hen;
  map.on('autopanstart', () => { map.setMaxBounds(null); clearTimeout(hen); hen = setTimeout(khoaKeo, 350); });
  // Đang ở mức toàn khu mà đóng thẻ thì canh lại toàn khu. Đang phóng to thì chỉ khóa lại giới hạn kéo.
  // Chờ hết lượt bấm, vì bấm sang nơi khác, mở sơ đồ hay chỉ đường cũng đóng thẻ cũ trước.
  map.on('popupclose', () => setTimeout(() => {
    const conThe = [...ghimDiem.values(), ...ghimNoi.values()].some(g => g.isPopupOpen());
    if (conThe || soDo || tuyen) return;
    if (map.getZoom() <= map.getMinZoom() + .01) canhTruong(); else khoaKeo();
  }, 300)); // bản đồ còn trượt 0,25 giây sau khi mở thẻ, canh lúc đó sẽ bị kéo lệch
  $('chu-giai-bd').insertAdjacentHTML('afterbegin', bieuTuong('tram-nuoc', false) + bieuTuong('thu-gom', false));
  // Trang có thể mở ở mục khác, lúc đó khung rộng 0. Canh khi khung hiện ra và mỗi khi đổi bề rộng.
  new ResizeObserver(() => {
    const rong = $('khung-ban-do').clientWidth;
    if (!rong || rong === rongCu) return;
    rongCu = rong;
    map.invalidateSize({ animate: false });
    map.setMaxBounds(null).setMinZoom(0);
    const z = map.getBoundsZoom(khungTruong, false, L.point(28, 28));
    map.setMinZoom(z);
    canhTruong();
    if (tuyen) canhTuyen(); else if (soDo) canhSoDo();
    xepCho(); // lần đầu, biểu tượng chỉ có mặt sau zoomend
  }).observe($('khung-ban-do'));
  document.fonts.addEventListener('loadingdone', xepCho); // phông về sau thì bề rộng tên đổi
}
// Chỉ kéo được trong phần nhìn thấy ở mức toàn khu, cộng khung nhìn mà trang vừa tự canh. Kéo quá thì bản đồ tự về.
const khoaKeo = () => { khungNha ??= map.getBounds(); map.setMaxBounds(map.getBounds().extend(khungNha)); };
const canh = (vung, chon) => { map.setMaxBounds(null).fitBounds(vung, { animate: false, ...chon }); khoaKeo(); };
const canhTruong = () => {
  khungNha = null;
  canh(khungTruong, { paddingTopLeft: [3, 14], paddingBottomRight: [25, 14] }); // lề phải chừa cho nhãn Cổng A
};

function hienGhim() {
  dangHien = [];
  const dat = (g, hien) => { if (hien) { g.addTo(map); dangHien.push(g); } else g.remove(); };
  for (const g of hienGhim.cong) dat(g, !tuyen || g.cong === tuyen.cong);
  for (const [ma, g] of ghimDiem) {
    const d = diem.find(x => x.ma === ma);
    dat(g, !tat.has(d.nhom) && (tuyen ? BD.trungNoi[ma] === tuyen.ma : soDo ? d.noiDat === soDo : !d.noiDat));
  }
  for (const [ma, g] of ghimNoi) dat(g, tuyen ? ma === tuyen.ma : !soDo);
  for (const g of lopPhu.getLayers()) if (g.xa) dangHien.push(g); // tên các tòa bên cạnh trong sơ đồ
  xepCho();
}

/* Xếp chỗ bằng điểm ảnh, sau mỗi lần phóng hoặc bật tắt nhóm:
   1. đẩy các biểu tượng quá sát nhau ra; 2. đặt hình thu nhỏ của trạm; 3. chọn phía đặt tên không đè lên thứ khác.
   Tên không còn chỗ thì ẩn, phóng to sẽ hiện. ponytail: so từng cặp, đủ nhanh với khoảng 40 biểu tượng. */
const KHOANG = 30; // tiêu chí là 28px giữa hai tâm, chừa 2px để làm tròn
function xepCho() {
  const z = map.getZoom();
  if (z === undefined || !rongCu) return;
  const xa = z < BD.zoomXa, may = matchMedia('(min-width: 800px)').matches;
  $('khung-ban-do').classList.toggle('xa', xa);
  const o = [], trong = map.getBounds(); // trong sơ đồ chỉ xét tên những tòa nằm trong khung
  for (const g of dangHien) {
    const el = g.getElement(), an = tuyen ? false : soDo && (g.dungYen || !g.batBuoc) ? !trong.contains(g.getLatLng()) : g.muc === 2 ? z < BD.zoomChiTiet : g.muc === 'may-tinh' && !may && z < BD.zoomChiTiet;
    if (!el) continue;
    el.hidden = an;
    if (!an) { const goc = map.latLngToLayerPoint(g.getLatLng()); o.push({ g, el, goc, nho: !!el.querySelector('em'), r: xa ? g.xa : g.gan, x: goc.x, y: goc.y }); }
  }
  for (let lan = 0, dung = false; lan < 80 && !dung; lan++) {
    dung = true;
    for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++) {
      const a = o[i], b = o[j], cong = a.g.dungYen || b.g.dungYen, can = cong ? a.r + b.r + 4 : Math.max(KHOANG, a.r + b.r + 4) + (a.nho || b.nho ? 8 : 0);
      const dx = b.x - a.x || .1, dy = b.y - a.y || .1, xaNhau = Math.hypot(dx, dy);
      if (xaNhau >= can - .05 || (a.g.dungYen && b.g.dungYen) || !a.r || !b.r) continue;
      dung = false;
      const day = (can - xaNhau) / xaNhau, ta = a.g.dungYen ? 0 : b.g.dungYen ? 1 : .5;
      a.x -= dx * day * ta; a.y -= dy * day * ta; b.x += dx * day * (1 - ta); b.y += dy * day * (1 - ta);
    }
  }
  const vat = o.filter(v => v.r).map(v => [v.x - v.r, v.y - v.r, v.x + v.r, v.y + v.r, v]);
  // Tên không ra ngoài bản vẽ; trong sơ đồ và chỉ đường thì không ra ngoài khung, không chui dưới thanh tiêu đề và nút phóng to
  const diemAnh = (x, y) => map.containerPointToLayerPoint([x, y]), { x: rong, y: cao } = map.getSize();
  const bien = soDo || tuyen ? L.bounds([diemAnh(6, $('thanh-bd').offsetHeight + 12), diemAnh(rong - 6, cao - map.attributionControl.getContainer().offsetHeight - 4)])
    : L.bounds([map.latLngToLayerPoint(khungTruong.getNorthWest()).subtract([4, 8]), map.latLngToLayerPoint(khungTruong.getSouthEast()).add([25, 8])]);
  if (soDo || tuyen) { const a = diemAnh(rong - 60, cao - 100); vat.push([a.x, a.y, a.x + 60, a.y + 100, null]); }
  if (tuyen) { // tên nơi đến không che đoạn nét đứt vào tòa nhà
    const [p, q] = [tuyen.qua.at(-1), tuyen.dich].map(d => map.latLngToLayerPoint(d));
    vat.push([Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y), null]);
  }
  const xau = ([x1, y1, x2, y2], bo) => vat.reduce((s, v) => v[4] === bo ? s
    : s + Math.max(0, Math.min(x2, v[2]) - Math.max(x1, v[0]) + 2) * Math.max(0, Math.min(y2, v[3]) - Math.max(y1, v[1]) + 2), 0)
    + 50 * (Math.max(0, bien.min.x - x1) + Math.max(0, x2 - bien.max.x) + Math.max(0, bien.min.y - y1) + Math.max(0, y2 - bien.max.y));
  const chon = (cho, rong, cao, bo) => {
    let tot = null;
    for (const [x, y] of cho) {
      const h = [x, y, x + rong, y + cao], s = xau(h, bo);
      if (!tot || s < tot.s - .5) tot = { h, s };
      if (s <= 0) break;
    }
    return tot;
  };
  const datTen = v => {
    const t = v.el.querySelector('.ten');
    if (!t) return;
    t.hidden = false;
    const w = t.offsetWidth, h = t.offsetHeight, { x, y } = v, r = v.r + (v.g.dungYen ? 2 : 3);
    const cho = v.r ? [[x - w / 2, y + r], [x - w / 2, y - r - h], [x + r, y - h / 2], [x - r - w, y - h / 2],
      ...[.2, .8, 0, 1].flatMap(k => [[x - w * k, y + r], [x - w * k, y - r - h]]),
      ...[-1, 1].flatMap(k => [[x + r, y - h / 2 + k * h * .6], [x - r - w, y - h / 2 + k * h * .6]]),
      ...(v.g.muc === 1 || v.g.batBuoc ? [[x - w / 2, y + r + 8], [x - w / 2, y - r - h - 8]] : [])] : [[x - w / 2, y - h / 2]];
    const tot = chon(soDo || tuyen ? cho : cho.map(([a, b]) => [Math.max(bien.min.x, Math.min(a, bien.max.x - w)), b]), w, h);
    t.hidden = tot.s > 0 && !v.g.batBuoc && !tuyen;
    if (t.hidden) return;
    t.style.left = tot.h[0] - x + v.r + 'px'; t.style.top = tot.h[1] - y + v.r + 'px';
    vat.push([...tot.h, null]);
  };
  for (const v of o) {
    const c = v.r * 2, s = v.el.style;
    s.width = s.height = c + 'px';
    s.marginLeft = v.x - v.goc.x - v.r + 'px'; s.marginTop = v.y - v.goc.y - v.r + 'px';
    v.g.options.icon.options.popupAnchor = [v.x - v.goc.x, v.y - v.goc.y - v.r + 6];
    if (v.g.isPopupOpen()) v.g.getPopup().update();
  }
  // Thứ tự giành chỗ: nhãn cổng, tên trạm trong sơ đồ, nơi có trạm mẫu, hình thu nhỏ, nơi còn lại, nơi chỉ hiện khi phóng to
  const bac = v => v.g.dungYen ? 0 : v.g.batBuoc ? 1 : v.nho ? 2 : v.g.muc === 2 ? 4 : 3;
  o.sort((a, b) => bac(a) - bac(b));
  const datHinh = v => {
    let ket = 0; // phần hình nhỏ phải đè lên thứ khác vì hết chỗ
    for (const em of v.el.querySelectorAll('em')) {
      em.hidden = tat.has(em.dataset.nhom);
      if (em.hidden) continue;
      const w = xa ? 16 : 20, k = v.r + w * .4;
      // Góc quanh biểu tượng, ưu tiên hai góc trên rồi hai góc dưới, hết chỗ thì ra xa hơn 5px
      const { h, s } = chon([0, 5].flatMap(xa => [-45, -135, 45, 135, 0, 180, -90, -20, -160, -70, -110, 20, 160, 70, 110, 90].map(g => g * Math.PI / 180)
        .map(g => [v.x + (k + xa) * Math.cos(g) - w / 2, v.y + (k + xa) * Math.sin(g) - w / 2])), w, w, v);
      em.style.left = h[0] - v.x + v.r + 'px'; em.style.top = h[1] - v.y + v.r + 'px'; em.style.width = em.style.height = w + 'px';
      vat.push([...h, null]);
      ket += s;
    }
    return ket;
  };
  o.filter(v => bac(v) < 2).forEach(datTen);
  for (const v of o) {
    const n = vat.length;
    if (bac(v) === 2) datTen(v);
    // Tên chiếm mất chỗ của hình nhỏ thì đặt hình trước, tên sau
    if (datHinh(v) > 0 && bac(v) === 2) { vat.length = n; datHinh(v); datTen(v); }
  }
  o.filter(v => bac(v) >= 3).forEach(datTen);
}

/* Sơ đồ: khung nhìn phóng to tòa nhà của một nơi. Chưa có sơ đồ tầng hay phòng nào được công khai nên không vẽ. */
function moSoDo(ma) {
  const n = noiCua(ma), coTram = tramCua(ma).length;
  map.closePopup();
  tuyen = null;
  soDo = ma;
  lopPhu.clearLayers();
  for (const x of V.lop) if (x.u === ma) x.c.forEach(c => L.polygon(c, { color: '#12492f', weight: 3, fill: false, interactive: false }).addTo(lopPhu));
  for (const k of V.noi) if (k.ma !== ma) taoGhim(k, '', null, { ten: thoat(k.ngan), lop: 'ten-nha', xa: .01, gan: 0 }).addTo(lopPhu);
  datThanh(`<button type="button" class="ve" data-dong aria-label="Về bản đồ toàn trường">←</button><div><b>${thoat(n.ten)}</b>
    <small>${n.coToa ? 'Hình tòa nhà theo OpenStreetMap.' : 'Bản đồ gốc chỉ có một điểm ghi tên, chưa rõ gồm những tòa nào.'} ${coTram ? 'Trạm ở đây là minh họa, chưa có thật.' : 'Bản demo chưa có tiện ích xanh ở đây.'}</small></div>`);
  hienGhim();
  canhSoDo();
  xepCho();
}
function canhSoDo() {
  const n = noiCua(soDo), k = n.coToa ? L.latLngBounds([]) : L.latLng(n.viDo, n.kinhDo).toBounds(120);
  for (const x of V.lop) if (x.u === soDo) k.extend(L.polygon(x.c).getBounds());
  for (const d of tramCua(soDo)) k.extend([d.viDo, d.kinhDo]);
  canh(k, { paddingTopLeft: [44, $('thanh-bd').offsetHeight + 40], paddingBottomRight: [44, 52], maxZoom: 19.5 });
}
function datThanh(html) {
  $('thanh-bd').innerHTML = html;
  $('thanh-bd').hidden = !html;
}
function veTruong() {
  soDo = tuyen = null;
  lopPhu.clearLayers();
  datThanh('');
  hienGhim();
  canhTruong();
}

/* Chỉ đường: ngắn nhất theo đường nội bộ, tính ngay trên trình duyệt, không hỏi vị trí người dùng */
const met = (a, b) => Math.hypot((a[0] - b[0]) * 110574, (a[1] - b[1]) * 109640); // mét trên 1 độ ở vĩ độ 10
function timDuong(cong, noi) {
  const { nut, canh } = V.doThi, N = [...nut], ke = nut.map(() => []);
  const noiHai = (a, b, m) => { ke[a].push([b, m]); ke[b].push([a, m]); };
  for (const c of canh) noiHai(...c);
  const ghep = p => { // chân đường vuông góc trên đoạn gần nhất, không phải nút gần nhất
    let g = null;
    for (const [a, b] of canh) {
      const A = nut[a], B = nut[b], x = (B[0] - A[0]) * 110574, y = (B[1] - A[1]) * 109640;
      const k = Math.min(1, Math.max(0, ((p[0] - A[0]) * 110574 * x + (p[1] - A[1]) * 109640 * y) / (x * x + y * y || 1)));
      const m = [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k], xa = met(m, p);
      if (!g || xa < g.xa) g = { m, xa, a, b };
    }
    g.i = N.push(g.m) - 1; ke.push([]);
    noiHai(g.i, g.a, met(g.m, nut[g.a])); noiHai(g.i, g.b, met(g.m, nut[g.b]));
    return g;
  };
  const dau = ghep([cong.viDo, cong.kinhDo]), cuoi = ghep(loiVao(noi));
  if (dau.a === cuoi.a && dau.b === cuoi.b) noiHai(dau.i, cuoi.i, met(dau.m, cuoi.m));
  // Dijkstra. ponytail: quét tìm nút gần nhất, đủ nhanh với khoảng 320 nút
  const kc = N.map(() => Infinity), truoc = [], cho = new Set(N.keys());
  kc[dau.i] = 0;
  while (cho.size) {
    let m = -1;
    for (const i of cho) if (m < 0 || kc[i] < kc[m]) m = i;
    if (m === cuoi.i || kc[m] === Infinity) break;
    cho.delete(m);
    for (const [v, w] of ke[m]) if (kc[m] + w < kc[v]) { kc[v] = kc[m] + w; truoc[v] = m; }
  }
  const diemQua = [];
  for (let i = cuoi.i; i !== undefined; i = truoc[i]) diemQua.unshift(N[i]);
  return { ma: noi.ma, cong: cong.ma, dai: kc[cuoi.i] + dau.xa + cuoi.xa, qua: [[cong.viDo, cong.kinhDo], ...diemQua], dich: loiVao(noi) };
}
/* Chưa chọn cổng thì lấy cổng gần nhất, cũng là cổng ghi trong câu vị trí của thẻ */
function chiDuong(ma, cong) {
  const n = noiCua(ma);
  map.closePopup();
  soDo = null;
  lopPhu.clearLayers();
  tuyen = V.cong.filter(c => !cong || c.ma === cong).map(c => timDuong(c, n)).sort((a, b) => a.dai - b.dai)[0];
  const ve = (d, o) => L.polyline(d, { interactive: false, lineCap: 'round', lineJoin: 'round', color: '#0f6f86', ...o }).addTo(lopPhu);
  ve(tuyen.qua, { color: '#fff', weight: 10 });
  ve(tuyen.qua, { weight: 5.5 });
  ve([tuyen.qua.at(-1), tuyen.dich], { weight: 4, dashArray: '2 8' }); // từ đường vào tòa nhà, chưa rõ lối vào
  const dai = Math.round(tuyen.dai / 10) * 10;
  datThanh(`<button type="button" class="ve" data-dong aria-label="Về bản đồ toàn trường">←</button><div><b>Đến ${thoat(n.ten)}</b>
    <small>Khoảng ${dai} m, ${Math.max(1, Math.round(dai / 75))} phút đi bộ. Đường tham khảo.</small>
    <div class="chon-cong">Từ cổng ${V.cong.map(c => `<button type="button" data-cong="${c.ma}" aria-label="${thoat(c.ten)}" aria-pressed="${c.ma === tuyen.cong}">${c.ma}</button>`).join('')}</div>${linkGoogle(n)}</div>`);
  hienGhim();
  canhTuyen();
  xepCho();
  $('thanh-bd').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
}
const ghimToaDo = ma => { const n = noiCua(ma); return [n.viDo, n.kinhDo]; };
// Lề phải chừa nút phóng to, lề dưới chừa dòng ghi nguồn và nhãn cổng
const canhTuyen = () => canh(L.latLngBounds([...tuyen.qua, tuyen.dich, ghimToaDo(tuyen.ma)]), { paddingTopLeft: [40, $('thanh-bd').offsetHeight + 46], paddingBottomRight: [70, Math.max(56, map.attributionControl.getContainer().offsetHeight + 40)], maxZoom: 18.5 });

async function moBanDo() {
  $('loc').innerHTML = NHOM.map(n => `<button type="button" aria-pressed="true" data-nhom="${n.ma}">${bieuTuong(n.ma)}${n.ten}</button>`).join('');
  const taiHinh = docJson('du-lieu/ban-do.json').catch(e => { console.error(e); return null; }); // thiếu hình thì vẫn còn danh sách
  try { diem = [...await docJson('du-lieu/dia-diem.json'), loiVaoKienThuc]; }
  catch (e) {
    console.error(e);
    $('danh-sach').innerHTML = '<li>Chưa tải được danh sách địa điểm. Kiểm tra mạng rồi tải lại trang.</li>';
    diem = [];
    return;
  }
  veDiem();
  try {
    V = await taiHinh;
    if (!V) throw new Error('Không có hình bản đồ');
    taoBanDo();
  } catch (e) {
    console.error(e);
    map = null; ghimDiem = new Map();
    $('bao-ban-do').hidden = true;
    $('loi-nen').hidden = false;
  }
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
$('bao-ban-do').onclick = e => {
  const nut = e.target.closest('button');
  if (nut?.dataset.soDo) moSoDo(nut.dataset.soDo);
  else if (nut?.dataset.duong) chiDuong(nut.dataset.duong);
  else if (nut?.dataset.cong) chiDuong(tuyen.ma, nut.dataset.cong);
  else if (nut && 'dong' in nut.dataset) veTruong();
};
$('danh-sach').onclick = e => {
  const g = ghimDiem.get(e.target.dataset.xem);
  if (!g) return;
  const { noiDat } = diem.find(d => d.ma === e.target.dataset.xem);
  $('bao-ban-do').scrollIntoView({ block: 'center' });
  if (noiDat) { moSoDo(noiDat); return; }
  if (soDo || tuyen) veTruong();
  map.setView(g.getLatLng(), Math.max(map.getZoom(), 17), { animate: false });
  g.openPopup();
};

/* Kho kiến thức */
const CHUA_XONG = 'Nội dung đang được cập nhật';
let khoKienThuc;
// Hình minh họa của từng thẻ, mã thẻ lấy từ kien-thuc.json. Thẻ không có hình riêng thì dùng hình chiếc lá.
const THUNG = (than, nap, vat) => `${vat}<path d="M24 52H96L90 112A6 6 0 0 1 84 117H36A6 6 0 0 1 30 112Z" fill="${than}"/><path d="M60 52H96L90 112A6 6 0 0 1 84 117H60Z" fill="#0002"/><rect x="18" y="42" width="84" height="13" rx="4" fill="${nap}"/>`;
const HINH_THE = {
  'rac-huu-co': THUNG('#2f9e58', '#17663a', '<path d="M44 44C38 26 44 12 56 6C52 18 54 32 62 44Z" fill="#ffc933"/><path d="M56 6C62 14 64 30 62 44H52C50 30 52 16 56 6Z" fill="#fff0b3"/><path d="M62 44C64 30 74 20 86 20C80 28 76 36 74 44Z" fill="#ffc933"/><path d="M53 3l6 1-2 6-5-1Z" fill="#7a4a12"/>') + '<path d="M50 96C48 78 58 70 74 70C74 88 66 97 54 95M50 102C53 92 59 86 66 80" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  'rac-tai-che': THUNG('#2f86c9', '#1b5f96', '<path d="M50 6h14v8l6 9v22H44V23l6-9Z" fill="#c9ecf7"/><rect x="49" y="2" width="16" height="7" rx="2" fill="#f26b3a"/><path d="M44 28h26v9H44Z" fill="#fff"/><rect x="74" y="20" width="16" height="26" rx="3" fill="#e4e9ea"/><path d="M74 27h16v7H74Z" fill="#f26b3a"/>') + '<path d="M46 84a15 15 0 0 1 26-9M74 84a15 15 0 0 1-26 9M73 66v10H63M47 102V92h10" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
  'rac-nguy-hai': THUNG('#d6452f', '#9c2a1a', '<rect x="38" y="14" width="18" height="32" rx="3" fill="#10352a"/><rect x="43" y="9" width="8" height="6" fill="#a9b7b0"/><path d="M38 14h18v10H38Z" fill="#ffc933"/><path d="M76 8a12 12 0 0 1 6 22v14H70V30A12 12 0 0 1 76 8Z" fill="#fff3cf"/><path d="M70 34h12M70 39h12" stroke="#a9b7b0" stroke-width="3"/>') + '<path d="M60 70L76 98H44Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/><path d="M60 80v8M60 93v.5" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
  'mang-binh-hop': '<path d="M28 34h24v10c10 6 12 12 12 20v44a8 8 0 0 1-8 8H24a8 8 0 0 1-8-8V64c0-8 2-14 12-20Z" fill="#2f86c9"/><path d="M40 34h12v10c10 6 12 12 12 20v44a8 8 0 0 1-8 8H40Z" fill="#0002"/><rect x="24" y="18" width="32" height="18" rx="4" fill="#10352a"/><path d="M31 18v-6h18v6" fill="none" stroke="#10352a" stroke-width="5"/><path d="M30 92c-2-16 6-23 21-23 0 16-7 24-18 22" fill="#c8ec5a"/><rect x="56" y="78" width="58" height="38" rx="7" fill="#f26b3a"/><path d="M52 74a6 6 0 0 1 6-6h54a6 6 0 0 1 6 6v8H52Z" fill="#fff3cf"/><rect x="78" y="78" width="14" height="10" rx="2" fill="#10352a"/>',
  'the-le-diem-xanh': '<g transform="rotate(-7 60 62)"><rect x="8" y="26" width="104" height="72" rx="8" fill="#10352a"/><g fill="none" stroke="#ffffff66" stroke-width="2" stroke-dasharray="3 3"><circle cx="78" cy="78" r="9"/><circle cx="99" cy="78" r="9"/></g><g fill="#ffc933"><circle cx="24" cy="54" r="9"/><circle cx="45" cy="54" r="9"/><circle cx="66" cy="54" r="9"/><circle cx="87" cy="54" r="9"/><circle cx="24" cy="78" r="9"/><circle cx="51" cy="78" r="9"/></g><path d="M16 36h40" stroke="#c8ec5a" stroke-width="5" stroke-linecap="round"/></g>',
  'di-cho-khong-tui-ni-long': '<path d="M38 52V34a22 22 0 0 1 44 0v18" fill="none" stroke="#9a6a2c" stroke-width="6"/><path d="M34 48C28 32 34 22 46 16C48 30 46 40 44 50ZM70 50C70 30 78 18 92 14C92 30 88 42 82 50Z" fill="#2f9e58"/><path d="M20 48H100L94 112A5 5 0 0 1 89 117H31A5 5 0 0 1 26 112Z" fill="#fff3cf"/><path d="M60 48H100L94 112A5 5 0 0 1 89 117H60Z" fill="#10352a14"/><path d="M50 94c-2-17 8-24 23-24 0 17-8 26-19 23" fill="#f26b3a"/>',
  'van-de-moi-truong': '<circle cx="60" cy="62" r="46" fill="#2f86c9"/><path d="M26 40c12-14 26-16 36-12 2 10-8 12-6 20s-10 8-14 16c-8 2-16-6-20-10ZM66 62c12-8 26-4 36 2-2 18-12 30-26 36-2-10-12-14-10-24Z" fill="#7fbf4d"/><path d="M60 16a46 46 0 0 1 0 92Z" fill="#0001"/>',
  'giai-phap': '<path d="M34 78H86L80 112A5 5 0 0 1 75 116H45A5 5 0 0 1 40 112Z" fill="#c9632f"/><rect x="30" y="70" width="60" height="12" rx="3" fill="#e2874f"/><path d="M60 72V40" stroke="#17663a" stroke-width="6" stroke-linecap="round"/><path d="M60 46C38 46 28 32 28 14C50 14 62 26 60 46Z" fill="#2f9e58"/><path d="M60 56C60 38 72 28 94 30C94 48 80 58 60 56Z" fill="#7fbf4d"/>'
};
const hinhThe = ma => `<svg class="hinh-the" viewBox="0 0 120 120" aria-hidden="true">${HINH_THE[ma] ?? HINH_THE['giai-phap']}</svg>`;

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
    o.innerHTML = `<div class="bai"><p class="ve-kho"><a href="?muc=kien-thuc">Tất cả chuyên mục</a></p><h1>${thoat(the.ten)}</h1>${hinhThe(the.ma)}`
      + (the.noiDung?.map(p => {
        const kieu = p.danhSo ? 'ol' : 'ul';
        return `<section class="doan"><h2>${thoat(p.tieuDe)}</h2><${kieu}>${p.muc.map(m => `<li>${thoat(m)}</li>`).join('')}</${kieu}>`
          + [p.lienKet ?? []].flat().map(l => `<p><a href="${thoat(l.den)}"${/^https:/.test(l.den) ? ' target="_blank" rel="noopener"' : ''}>${thoat(l.chu)}</a></p>`).join('') + '</section>';
      }).join('') ?? `<p class="bao">${CHUA_XONG}</p>`) + '</div>';
  } else {
    // Chuyên mục chỉ có một thẻ trùng tên thì không ghi tiêu đề hai lần.
    o.innerHTML = '<h1>Kiến thức môi trường</h1><div class="kho">' + khoKienThuc.map(m => `<div class="chuyen-muc">`
      + (m.the.length === 1 && m.the[0].ten === m.ten ? '' : `<h2>${thoat(m.ten)}</h2>`) + '<div class="luoi">'
      + m.the.map(t => `<a class="the${t.noiDung ? '' : ' cho-xong'}" href="?muc=kien-thuc&the=${t.ma}">${hinhThe(t.ma)}<span class="chu"><b>${thoat(t.ten)}</b><span>${thoat(t.noiDung ? t.tomTat : CHUA_XONG)}</span></span></a>`).join('')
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
  document.body.dataset.muc = muc; // màu nền theo mục, xem css
  for (const m of MUC) $(m).hidden = m !== muc;
  for (const a of document.querySelectorAll('nav a')) {
    if (a.search === `?muc=${muc}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  if (muc === 'tich-diem') TichDiem.mo(checkin ? { checkin } : quan ? { quan } : {}); else TichDiem.dong();
  if (muc === 'thong-ke') ThongKe.mo(); else ThongKe.dong();
  if (muc === 'kien-thuc') veKienThuc(ts.get('the'));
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
