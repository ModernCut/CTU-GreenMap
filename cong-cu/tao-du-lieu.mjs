// Tạo du-lieu/dia-diem.json từ ../06-du-lieu/dia-diem.csv. File đó chưa có dòng nào thì dùng dia-diem-mau.csv.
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

function chuyen(hang) {
  const loi = [], daCo = new Set();
  const kq = hang.map((h, i) => {
    const bao = l => loi.push(`Địa điểm thứ ${i + 1} (${h.ma || 'chưa có mã'}): ${l}`);
    if (!h.ma) bao('thiếu mã');
    if (daCo.has(h.ma)) bao('trùng mã');
    daCo.add(h.ma);
    if (!NHOM.includes(h.nhom)) bao(`nhóm "${h.nhom}" không đúng, phải là ${NHOM.join(', ')}`);
    if (!h.ten) bao('thiếu tên');
    const so = s => (s ? Number(s.replace(',', '.')) : null);
    let viDo = so(h.vi_do), kinhDo = so(h.kinh_do);
    if (viDo === null || kinhDo === null) {
      console.warn(`Lưu ý: ${h.ma} chưa đủ tọa độ, chỉ hiện trong danh sách.`);
      viDo = kinhDo = null;
    } else if (!(viDo > 9.8 && viDo < 10.3 && kinhDo > 105.4 && kinhDo < 106)) bao('tọa độ nằm ngoài Cần Thơ, xem lại có bị đảo cột không');
    return { ma: h.ma, nhom: h.nhom, ten: h.ten, viTri: h.vi_tri_mo_ta, viDo, kinhDo,
      noiDung: h.noi_dung_tien_ich, gio: h.gio_hoat_dong, daXacMinh: h.da_xac_minh.toLowerCase() === 'co' };
  });
  if (loi.length) throw new Error(loi.join('\n'));
  return kq;
}

if (process.argv.includes('--thu')) {
  const cot = 'ma;nhom;ten;vi_tri_mo_ta;vi_do;kinh_do;noi_dung_tien_ich;gio_hoat_dong;da_xac_minh';
  const doc = s => chuyen(docCsv(Buffer.from('\ufeff' + cot + '\r\n' + s)));
  const [a, b] = doc('A;can-tin;"Quán ""X""; tầng 1";;10,03;105,77;;;co\r\nB;thu-gom;Y;;;;;;\r\n');
  assert.deepEqual([a.ten, a.viDo, a.daXacMinh], ['Quán "X"; tầng 1', 10.03, true]);
  assert.deepEqual([b.viDo, b.daXacMinh], [null, false]);
  assert.throws(() => doc('A;sai;X;;;;;;'), /nhóm/);
  assert.throws(() => doc('A;can-tin;X;;105.77;10.03;;;'), /đảo cột/);
  assert.throws(() => doc('A;can-tin;X;;;;;;\nA;can-tin;Y;;;;;;'), /trùng mã/);
  assert.throws(() => docCsv(Buffer.from([0x6d, 0xe1, 0x0a])), /UTF-8/);
  console.log('Tự kiểm tra: ĐẠT');
} else {
  const goc = new URL('../', import.meta.url);
  let nguon = '../06-du-lieu/dia-diem.csv';
  let hang = docCsv(readFileSync(new URL(nguon, goc)));
  if (!hang.length) hang = docCsv(readFileSync(new URL(nguon = 'cong-cu/dia-diem-mau.csv', goc)));
  const kq = chuyen(hang);
  writeFileSync(new URL('du-lieu/dia-diem.json', goc), JSON.stringify(kq, null, 2) + '\n');
  console.log(`Đã ghi ${kq.length} địa điểm từ ${nguon}`);
}
