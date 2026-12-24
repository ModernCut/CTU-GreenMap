// Tạo du-lieu/dia-diem.json, phần noi trong du-lieu/ban-do.json và sql/02-nap-du-lieu.sql từ ba file CSV trong ../06-du-lieu.
// Hình vẽ trong ban-do.json giữ nguyên, chỉ thay danh sách nơi lấy từ noi-tren-ban-do.csv.
// CSV chưa có dòng nào thì dùng file mẫu cùng tên có đuôi -mau trong thư mục này.
// Chạy: node cong-cu/tao-du-lieu.mjs          Tự kiểm tra: node cong-cu/tao-du-lieu.mjs --thu
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert';

const NHOM = ['tram-nuoc', 'thu-gom', 'can-tin', 'hoat-dong'];

function docCsv(buf) {
  let chu;
  try { chu = new TextDecoder('utf-8', { fatal: true }).decode(buf); } // tự bỏ BOM
  catch { throw new Error('File không phải UTF-8. Trong Excel, lưu lại bằng loại "CSV UTF-8".'); }
  const dau = chu.split(/\r?\n/, 1)[0].includes(';') ? ';' : ','; // Excel tiếng Việt lưu bằng dấu ;
  const dong = [[]];
  let o = '', trongNgoac = false;
  for (let i = 0; i < chu.length; i++) {
    const c = chu[i];
    if (trongNgoac) {
      if (c !== '"') o += c;
      else if (chu[i + 1] === '"') { o += '"'; i++; }
      else trongNgoac = false;
    } else if (c === '"') trongNgoac = true;
    else if (c === dau) { dong.at(-1).push(o.trim()); o = ''; }
    else if (c === '\n') { dong.at(-1).push(o.trim()); o = ''; dong.push([]); }
    else o += c;
  }
  dong.at(-1).push(o.trim());
  const [cot, ...than] = dong;
  return than.filter(d => d.some(Boolean)).map(d => Object.fromEntries(cot.map((c, i) => [c, d[i] ?? ''])));
}

const so = s => (s ? Number(s.replace(',', '.')) : null);
const ngoaiCanTho = (viDo, kinhDo) => !(viDo > 9.8 && viDo < 10.3 && kinhDo > 105.4 && kinhDo < 106);

// coHinh: các mã có hình tòa nhà trong ban-do.json. Chỉ nơi ghi "chua ro toa" mới được thiếu hình.
function chuyenNoi(hang, coHinh) {
  const loi = [], daCo = new Set();
  const kq = hang.map((h, i) => {
    const bao = l => loi.push(`Nơi thứ ${i + 1} (${h.ma || 'chưa có mã'}): ${l}`);
    for (const c of ['ma', 'ten', 'ten_ngan', 'vi_tri_mo_ta', 'nguon']) if (!h[c]) bao(`thiếu ${c}`);
    if (daCo.has(h.ma)) bao('trùng mã');
    daCo.add(h.ma);
    if (!['don-vi', 'noi-chung'].includes(h.loai)) bao(`loại "${h.loai}" không đúng, phải là don-vi hoặc noi-chung`);
    if (!['0', '1', '2'].includes(h.muc)) bao('mức hiện phải là 0, 1 hoặc 2');
    const viDo = so(h.vi_do), kinhDo = so(h.kinh_do);
    if (ngoaiCanTho(viDo, kinhDo)) bao('thiếu tọa độ hoặc tọa độ nằm ngoài Cần Thơ');
    // Lối vào: chỉ điền khi biết mặt có cửa, để đường không dẫn ra sau nhà
    const cua = [so(h.loi_vao_vi_do), so(h.loi_vao_kinh_do)], coCua = cua.some(x => x !== null);
    if (coCua && ngoaiCanTho(...cua)) bao('lối vào thiếu một tọa độ hoặc nằm ngoài Cần Thơ');
    const coToa = coHinh.has(h.ma);
    if (!coToa && !/chua ro toa/.test(h.osm)) bao('không có hình tòa nhà trong ban-do.json');
    return { ma: h.ma, loai: h.loai, ten: h.ten, ngan: h.ten_ngan, hinh: h.hinh, muc: +h.muc, viDo, kinhDo, viTri: h.vi_tri_mo_ta, nguon: h.nguon, coToa, ...(coCua && { cua }) };
  });
  if (loi.length) throw new Error(loi.join('\n'));
  return kq;
}

function chuyen(hang, maNoi) {
  const loi = [], daCo = new Set();
  const kq = hang.map((h, i) => {
    const bao = l => loi.push(`Địa điểm thứ ${i + 1} (${h.ma || 'chưa có mã'}): ${l}`);
    if (!h.ma) bao('thiếu mã');
    if (daCo.has(h.ma)) bao('trùng mã');
    daCo.add(h.ma);
    if (!NHOM.includes(h.nhom)) bao(`nhóm "${h.nhom}" không đúng, phải là ${NHOM.join(', ')}`);
    if (!h.ten) bao('thiếu tên');
    if (h.noi_dat && !maNoi.has(h.noi_dat)) bao(`noi_dat "${h.noi_dat}" không có trong noi-tren-ban-do.csv`);
    let viDo = so(h.vi_do), kinhDo = so(h.kinh_do);
    if (viDo === null || kinhDo === null) {
      console.warn(`Lưu ý: ${h.ma} chưa đủ tọa độ, chỉ hiện trong danh sách.`);
      viDo = kinhDo = null;
    } else if (ngoaiCanTho(viDo, kinhDo)) bao('tọa độ nằm ngoài Cần Thơ, xem lại có bị đảo cột không');
    return { ma: h.ma, nhom: h.nhom, ten: h.ten, viTri: h.vi_tri_mo_ta, viDo, kinhDo,
      noiDung: h.noi_dung_tien_ich, gio: h.gio_hoat_dong, daXacMinh: h.da_xac_minh.toLowerCase() === 'co', noiDat: h.noi_dat || '' };
  });
  if (loi.length) throw new Error(loi.join('\n'));
  return kq;
}

if (process.argv.includes('--thu')) {
  const cot = 'ma;nhom;ten;vi_tri_mo_ta;vi_do;kinh_do;noi_dung_tien_ich;gio_hoat_dong;da_xac_minh;noi_dat';
  const doc = s => chuyen(docCsv(Buffer.from('\ufeff' + cot + '\r\n' + s)), new Set(['NN']));
  const [a, b] = doc('A;can-tin;"Quán ""X""; tầng 1";;10,03;105,77;;;co\r\nB;thu-gom;Y;;;;;;\r\n');
  assert.deepEqual([a.ten, a.viDo, a.daXacMinh], ['Quán "X"; tầng 1', 10.03, true]);
  assert.deepEqual([b.viDo, b.daXacMinh], [null, false]);
  assert.throws(() => doc('A;sai;X;;;;;;'), /nhóm/);
  assert.throws(() => doc('A;can-tin;X;;105.77;10.03;;;'), /đảo cột/);
  assert.throws(() => doc('A;can-tin;X;;;;;;\nA;can-tin;Y;;;;;;'), /trùng mã/);
  assert.deepEqual([a.noiDat, doc('A;tram-nuoc;X;;;;;;;NN')[0].noiDat], ['', 'NN']);
  assert.throws(() => doc('A;tram-nuoc;X;;;;;;;NNGU'), /noi_dat "NNGU" không có/);
  const noi = { ma: 'KT', loai: 'don-vi', ten: 'X', ten_ngan: 'X', hinh: 'nha', muc: '1', vi_do: '10.03', kinh_do: '105.77', osm: 'r1', vi_tri_mo_ta: 'X', nguon: 'X' };
  assert.equal(chuyenNoi([noi], new Set(['KT']))[0].coToa, true);
  assert.throws(() => chuyenNoi([noi], new Set()), /không có hình tòa nhà/);
  assert.deepEqual(chuyenNoi([{ ...noi, loi_vao_vi_do: '10.03', loi_vao_kinh_do: '105.77' }], new Set(['KT']))[0].cua, [10.03, 105.77]);
  assert.throws(() => chuyenNoi([{ ...noi, loi_vao_vi_do: '10.03' }], new Set(['KT'])), /lối vào/);
  assert.throws(() => chuyenNoi([noi, noi], new Set(['KT'])), /trùng mã/);
  assert.throws(() => docCsv(Buffer.from([0x6d, 0xe1, 0x0a])), /UTF-8/);
  console.log('Tự kiểm tra: ĐẠT');
} else {
  const goc = new URL('../', import.meta.url);
  const doc = ten => {
    let nguon = `../06-du-lieu/${ten}.csv`, hang = docCsv(readFileSync(new URL(nguon, goc)));
    const laMau = !hang.length;
    if (laMau) hang = docCsv(readFileSync(new URL(nguon = `cong-cu/${ten}-mau.csv`, goc)));
    console.log(`${ten}: ${hang.length} dòng từ ${nguon}`);
    return { hang, laMau };
  };
  const banDo = JSON.parse(readFileSync(new URL('du-lieu/ban-do.json', goc)));
  delete banDo.donVi;
  banDo.noi = chuyenNoi(doc('noi-tren-ban-do').hang, new Set(banDo.lop.map(l => l.u)));
  const diem = chuyen(doc('dia-diem').hang, new Set(banDo.noi.map(n => n.ma)));
  const donVi = doc('khoa-toa-nha');
  if (donVi.hang.some(d => !d.ma || !d.ten)) throw new Error('khoa-toa-nha.csv có dòng thiếu mã hoặc tên');
  // Tạm chọn lọc theo Khoa. Chưa có dòng khoa nào thì dùng hết danh sách.
  const khoa = donVi.hang.filter(d => d.loai === 'khoa');
  const dv = khoa.length ? khoa : donVi.hang;
  const quet = diem.filter(d => ['can-tin', 'hoat-dong'].includes(d.nhom));

  writeFileSync(new URL('du-lieu/dia-diem.json', goc), JSON.stringify(diem, null, 2) + '\n');
  writeFileSync(new URL('du-lieu/ban-do.json', goc), JSON.stringify(banDo) + '\n');
  const q = s => `'${String(s).replaceAll("'", "''")}'`;
  writeFileSync(new URL('sql/02-nap-du-lieu.sql', goc), `-- File sinh tự động bằng cong-cu/tao-du-lieu.mjs, đừng sửa tay. Chạy sau 01, chạy lại được.
-- Đơn vị và điểm không còn trong danh sách thì ngừng dùng, không xóa, để giữ lượt đã ghi.
begin;
update public.don_vi set chon_duoc = false where chon_duoc;
insert into public.don_vi (ma, ten, mau) values
${dv.map(d => `  (${q(d.ma)}, ${q(d.ten)}, ${donVi.laMau || /mẫu/i.test(d.ten)})`).join(',\n')}
on conflict (ma) do update set ten = excluded.ten, mau = excluded.mau, chon_duoc = true;

update public.diem_quet set dang_dung = false where dang_dung;
${quet.length ? `insert into public.diem_quet (ma, loai, ten, da_xac_minh) values
${quet.map(d => `  (${q(d.ma)}, ${q(d.nhom === 'can-tin' ? 'quan' : 'check-in')}, ${q(d.ten)}, ${d.daXacMinh})`).join(',\n')}
on conflict (ma) do update set loai = excluded.loai, ten = excluded.ten, da_xac_minh = excluded.da_xac_minh, dang_dung = true;` : ''}
commit;

select ma, ten, 'don_vi' as bang from public.don_vi where chon_duoc union all select ma, ten, loai from public.diem_quet where dang_dung order by 3, 1;
`);
}
