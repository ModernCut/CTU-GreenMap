/* Dashboard. Đọc được khi chưa đăng nhập, dùng kết nối riêng không lưu phiên. */
const ThongKe = (() => {
  const o = $('thong-ke');
  const CHI_SO = [['kg', 'Nhựa thu gom', 'kg'], ['check_in', 'Lượt check-in xanh', 'lượt'], ['luot', 'Lượt dùng bình, hộp đã xác nhận', 'lượt'], ['co2', 'CO₂ ước tính cắt giảm', 'kg CO₂e']];
  const HINH_CS = {
    kg: 'M9 3h6v3l2 3v11a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V9l2-3ZM7 12h10M7 16h10',
    check_in: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21ZM9 9.5l2.2 2.2L15.2 7.6',
    luot: 'M5 8h12v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5ZM17 10h2a2 2 0 0 1 0 4h-2M8 5V3M12 5V3',
    co2: 'M5 19C4 9 10 4 20 4C20.5 14 15 20 7 18.5M5 21C7 15 10.5 11 15 8.5'
  };
  const CHUA_CO = 'Chưa có số liệu theo đơn vị';
  let k = null, d = null, chon = '', loi = false, luc = '', dung = null, htmlCu = '';

  // Cộng các dòng thong_ke. kg là null khi không dòng nào có lần nhập; CO2 đi theo kg.
  function cong(dong) {
    const kq = {};
    for (const phan of ['mau', 'demo']) {
      const kg = dong.map(x => x[`kg_${phan}`]).filter(x => x !== null);
      kq[phan] = {
        kg: kg.length ? kg.reduce((a, b) => a + Number(b), 0) : null,
        check_in: dong.reduce((a, x) => a + x[`check_in_${phan}`], 0),
        luot: dong.reduce((a, x) => a + x[`luot_${phan}`], 0)
      };
      kq[phan].co2 = kq[phan].kg === null ? null : kq[phan].kg * Number(d.cauHinh.he_so_co2);
    }
    return kq;
  }
  const coSo = x => x.kg_mau !== null || x.kg_demo !== null || x.check_in_mau + x.check_in_demo + x.luot_mau + x.luot_demo > 0;
  const chuaNhapKg = s => s.mau.kg === null && s.demo.kg === null;
  const tenDonVi = v => v.ten + (v.mau && !/mẫu/i.test(v.ten) ? ' (đơn vị mẫu)' : '') + (v.chon_duoc || v.ma === '_CHUA' ? '' : ' (đã ngừng dùng)');

  function cacDonVi() {
    const dong = new Map(d.thongKe.map(x => [x.don_vi, x]));
    return d.donVi.filter(v => dong.has(v.ma) && (v.chon_duoc || v.ma === '_CHUA' || coSo(dong.get(v.ma))))
      .sort((a, b) => (a.ma === '_CHUA') - (b.ma === '_CHUA') || b.chon_duoc - a.chon_duoc || a.ten.localeCompare(b.ten, 'vi'))
      .map(v => ({ ...v, so: cong([dong.get(v.ma)]) }));
  }

  function the([ma, ten, donVi], s) {
    const trong = ['kg', 'co2'].includes(ma) && chuaNhapKg(s);
    const o1 = (nhan, lop, x) => `<div class="${lop}"><dt>${nhan}</dt><dd>${x === null ? '<span class="chua">Chưa nhập</span>' : `<b>${so(x)}</b> ${donVi}`}</dd></div>`;
    const c = d.cauHinh;
    return `<article class="khoi chi-so" data-chi-so="${ma}"><h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HINH_CS[ma]}"/></svg>${ten}</h2>`
      + (trong ? `<p class="chua">${chon ? CHUA_CO : 'Chưa có số liệu'}</p>` : `<dl>${o1('Phát sinh trong demo', 'phat-sinh', s.demo[ma])}${o1('Dữ liệu minh họa', 'minh-hoa', s.mau[ma])}</dl>`)
      + (ma === 'co2' ? `<details><summary>${thoat(c.nhan_co2)}</summary><p>Cách tính: số kg nhựa nhân ${so(c.he_so_co2)} kg CO₂e. ${thoat(window.CAU_HINH.giaiThichCo2)}</p></details>
        ${/^https?:/.test(c.nguon_co2) ? `<p><a href="${thoat(c.nguon_co2)}" target="_blank" rel="noopener">Nguồn hệ số</a></p>` : ''}<p>Lượt bình, hộp không được quy ra CO₂.</p>` : '') + '</article>';
  }

  function bang(ds) {
    const o2 = (s, ma) => (['kg', 'co2'].includes(ma) && chuaNhapKg(s) ? `<span class="chua">${CHUA_CO}</span>`
      : `<span class="phat-sinh">${s.demo[ma] === null ? 'chưa nhập' : so(s.demo[ma])}</span> <span class="minh-hoa">${s.mau[ma] === null ? 'chưa nhập' : so(s.mau[ma])}</span>`);
    const hang = (ten, s, lop = '') => `<tr class="${lop}"><th scope="row">${thoat(ten)}</th>${CHI_SO.map(([ma, nhan, dv]) => `<td data-nhan="${nhan} (${dv})">${o2(s, ma)}</td>`).join('')}</tr>`;
    return `<h2>So sánh các đơn vị</h2><p class="chu-giai"><span class="phat-sinh">Phát sinh trong demo</span> <span class="minh-hoa">Dữ liệu minh họa</span></p>
      <table><thead><tr><th scope="col">Đơn vị</th>${CHI_SO.map(([, nhan, dv]) => `<th scope="col">${nhan} (${dv})</th>`).join('')}</tr></thead>
      <tbody>${ds.map(v => hang(tenDonVi(v), v.so)).join('')}${hang('Toàn trường', cong(d.thongKe), 'tong')}</tbody></table>`;
  }

  function ve() {
    let h = '<h1>Thống kê</h1>';
    if (!d) h += loi ? `<div class="bao" role="alert"><p>${LOI_MANG}</p><p>Trang tự thử lại sau vài giây. Bản đồ và kho kiến thức vẫn dùng được.</p></div>` : '<p>Đang tải...</p>';
    else {
      const ds = cacDonVi();
      if (chon && !ds.some(v => v.ma === chon)) chon = '';
      h += `<div class="thanh-loc"><label>Xem theo <select id="chon-don-vi"><option value="">Toàn trường</option>
        ${ds.map(v => `<option value="${thoat(v.ma)}"${v.ma === chon ? ' selected' : ''}>${thoat(tenDonVi(v))}</option>`).join('')}</select></label>
        <p id="cap-nhat"></p></div>
        <div class="luoi-so">${CHI_SO.map(c => the(c, chon ? ds.find(v => v.ma === chon).so : cong(d.thongKe))).join('')}</div>${bang(ds)}`;
    }
    if (h !== htmlCu) {
      const moGiaiThich = o.querySelector('details')?.open, dangChon = document.activeElement?.id === 'chon-don-vi';
      o.innerHTML = htmlCu = h;
      if (moGiaiThich) o.querySelector('details').open = true;
      if (dangChon) $('chon-don-vi')?.focus();
    }
    const p = $('cap-nhat');
    if (p) {
      p.textContent = loi ? `Mất kết nối, đang tự thử lại. Số đang hiện lấy lúc ${luc}` : `Cập nhật lúc ${luc}`;
      p.className = loi ? 'loi' : '';
    }
  }

  async function doc() {
    try {
      const bangDoc = ten => goi(k, () => k.from(ten).select());
      const [thongKe, donVi, cauHinh] = await Promise.all([bangDoc('thong_ke'), bangDoc('don_vi'), d?.cauHinh ?? bangDoc('cau_hinh').then(x => x[0])]);
      if (!dung) return;
      d = { thongKe, donVi, cauHinh };
      luc = gioGiay(gio());
      loi = false;
    } catch (e) { console.error(e); loi = true; }
    if (dung) ve();
  }

  o.onchange = e => { if (e.target.id === 'chon-don-vi') { chon = e.target.value; ve(); } };

  return {
    mo() {
      if (dung) return;
      ve();
      try { k ??= taoKhach('gm-thong-ke', false); } catch (e) { console.error(e); loi = true; ve(); return; }
      dung = theoDoi(k, 'thong_ke', '', doc);
    },
    dong() { dung?.(); dung = null; }
  };
})();
