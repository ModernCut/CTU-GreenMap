// Tạo và tự giải mã file QR khổ A5 (300 dpi). Tên lấy từ du-lieu/dia-diem.json nên luôn khớp với web.
// Cần qrcode, jsqr, pngjs, playwright-core cài ở thư mục khác, không cài vào kho này.
// Chạy: NODE_PATH=<thư mục đó>/node_modules node cong-cu/tao-qr.cjs <thư mục xuất>
const fs = require('node:fs'), path = require('node:path');
const QR = require('qrcode'), jsQR = require('jsqr'), { PNG } = require('pngjs'), { chromium } = require('playwright-core');
const GOC = 'https://moderncut.github.io/CTU-GreenMap/';
const ra = process.argv[2];
const diem = JSON.parse(fs.readFileSync(path.join(__dirname, '../du-lieu/dia-diem.json'), 'utf8'));
const ten = ma => diem.find(d => d.ma === ma).ten;
const quan = ma => ({ file: `QR_quan_${ma}`, link: `${GOC}?quan=${ma}`, loai: 'Quét để tích điểm xanh', ten: ten(ma), ma, demo: 'Bản demo, điểm minh họa', phu: `Camera hỏng: nhập mã ${ma} ở mục Tích điểm` });
const checkIn = ma => ({ file: `QR_check-in_${ma}`, link: `${GOC}?checkin=${ma}`, loai: 'Quét để check-in xanh', ten: ten(ma), ma, demo: 'Bản demo, điểm minh họa' });
const MA = [{ file: 'QR_trang-chu', link: GOC, loai: 'Quét để mở sơ đồ xanh Khu II', ten: 'CTU GreenMap', demo: 'Bản demo' }, quan('CT01'), checkIn('HD01'), quan('CT02'), checkIn('HD02')];

(async () => {
  const b = await chromium.launch({ channel: 'msedge' });
  const p = await b.newPage({ viewport: { width: 874, height: 1240 }, deviceScaleFactor: 2 });
  for (const m of MA) {
    const svg = await QR.toString(m.link, { type: 'svg', errorCorrectionLevel: 'Q', margin: 4 });
    await p.setContent(`<html lang="vi"><style>*{margin:0;box-sizing:border-box}body{width:874px;height:1240px;padding:52px 60px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;font-family:"Segoe UI",sans-serif;color:#17301f;background:#fff}
      .loai{font-size:42px;font-weight:700;color:#17663a}svg{width:700px;height:700px;display:block}.ten{font-size:42px;line-height:1.25;font-weight:700;text-wrap:balance}.ma{font-size:36px;margin-top:8px}.demo{font-size:32px;font-weight:700;background:#ffe9a8;color:#4a3600;padding:10px 28px;border-radius:12px}.phu{font-size:30px}.link{font-size:24px;color:#4d6355}</style>
      <p class="loai">${m.loai}</p>${svg}<div><p class="ten">${m.ten.replace(/\(.*\)/, s => `<span style="white-space:nowrap">${s}</span>`)}</p>${m.ma ? `<p class="ma">Mã địa điểm: <b>${m.ma}</b></p>` : ''}</div><p class="demo">${m.demo}</p>${m.phu ? `<p class="phu">${m.phu}</p>` : ''}<p class="link">${m.link}</p></html>`);
    const tran = await p.evaluate(() => document.documentElement.scrollHeight > 1240);
    const file = path.join(ra, m.file + '.png');
    await p.screenshot({ path: file });
    const a = PNG.sync.read(fs.readFileSync(file)), doc = jsQR(new Uint8ClampedArray(a.data), a.width, a.height)?.data;
    const dat = doc === m.link && !tran;
    if (!dat) process.exitCode = 1;
    console.log(`${dat ? 'ĐẠT' : 'KHÔNG ĐẠT'} ${m.file}.png ${a.width}x${a.height} giải mã: ${doc} | tên: ${m.ten}`);
  }
  await b.close();
})();
