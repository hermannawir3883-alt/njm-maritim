/* SALINAN OTOMATIS dari backend/QR.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * QR.gs — pembuat QR Code mandiri (tanpa layanan luar). Dipakai server untuk
 * gambar PNG di sertifikat, dan frontend untuk pratinjau SVG.
 * Mode byte (UTF-8), koreksi galat L/M/Q/H, versi 1–40, pilih mask otomatis.
 * Algoritma mengikuti ISO/IEC 18004 (struktur mengacu pada pustaka Nayuki, MIT).
 * ========================================================================== */
var QR = (function () {
  var ECC_PER_BLOK = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];
  var JML_BLOK = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];
  var LEVEL = { L: 0, M: 1, Q: 2, H: 3 }, FORMAT_BIT = [1, 0, 3, 2];

  function bit(x, i) { return ((x >>> i) & 1) !== 0; }
  function modulMentah(v) {
    var r = (16 * v + 128) * v + 64;
    if (v >= 2) { var na = Math.floor(v / 7) + 2; r -= (25 * na - 10) * na - 55; if (v >= 7) r -= 36; }
    return r;
  }
  function kataData(v, e) { return Math.floor(modulMentah(v) / 8) - ECC_PER_BLOK[e][v] * JML_BLOK[e][v]; }
  function utf8(s) {
    var out = [], i, c;
    s = String(s);
    for (i = 0; i < s.length; i++) {
      c = s.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < s.length) { c = 0x10000 + ((c - 0xD800) << 10) + (s.charCodeAt(++i) - 0xDC00); }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xC0 | c >> 6, 0x80 | c & 63);
      else if (c < 0x10000) out.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
      else out.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
  }
  function kali(x, y) { var z = 0; for (var i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z & 0xFF; }
  function pembagiRS(deg) {
    var r = [], i, j, akar = 1;
    for (i = 0; i < deg - 1; i++) r.push(0); r.push(1);
    for (i = 0; i < deg; i++) {
      for (j = 0; j < r.length; j++) { r[j] = kali(r[j], akar); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
      akar = kali(akar, 2);
    }
    return r;
  }
  function sisaRS(data, pb) {
    var r = pb.map(function () { return 0; });
    data.forEach(function (b) {
      var f = b ^ r.shift(); r.push(0);
      pb.forEach(function (c, i) { r[i] ^= kali(c, f); });
    });
    return r;
  }

  function buat(teks, level) {
    var e = LEVEL[level || 'M'] === undefined ? 1 : LEVEL[level || 'M'];
    var data = utf8(teks), v, bitDipakai, kap;
    for (v = 1; v <= 40; v++) {
      var cc = v < 10 ? 8 : 16;
      bitDipakai = 4 + cc + data.length * 8;
      kap = kataData(v, e) * 8;
      if (bitDipakai <= kap) break;
    }
    if (v > 40) throw new Error('Teks terlalu panjang untuk QR.');
    var bb = [];
    function tambah(val, n) { for (var i = n - 1; i >= 0; i--) bb.push((val >>> i) & 1); }
    tambah(4, 4); tambah(data.length, v < 10 ? 8 : 16);
    data.forEach(function (b) { tambah(b, 8); });
    tambah(0, Math.min(4, kap - bb.length));
    tambah(0, (8 - bb.length % 8) % 8);
    for (var pad = 0xEC; bb.length < kap; pad ^= 0xEC ^ 0x11) tambah(pad, 8);
    var kode = [];
    for (var i = 0; i < bb.length; i += 8) { var x = 0; for (var j = 0; j < 8; j++) x = (x << 1) | bb[i + j]; kode.push(x); }

    // ECC + penyilangan blok
    var nb = JML_BLOK[e][v], eccLen = ECC_PER_BLOK[e][v], mentah = Math.floor(modulMentah(v) / 8);
    var nPendek = nb - mentah % nb, panjangPendek = Math.floor(mentah / nb), pb = pembagiRS(eccLen), blok = [], k = 0;
    for (i = 0; i < nb; i++) {
      var dat = kode.slice(k, k + panjangPendek - eccLen + (i < nPendek ? 0 : 1)); k += dat.length;
      var ecc = sisaRS(dat, pb);
      if (i < nPendek) dat.push(0);
      blok.push(dat.concat(ecc));
    }
    var akhir = [];
    for (i = 0; i < blok[0].length; i++) blok.forEach(function (b, j) { if (i !== panjangPendek - eccLen || j >= nPendek) akhir.push(b[i]); });

    var n = v * 4 + 17, M = [], F = [];
    for (i = 0; i < n; i++) { M.push(new Array(n).fill(false)); F.push(new Array(n).fill(false)); }
    function set(x, y, d) { M[y][x] = d; F[y][x] = true; }
    for (i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    [[3, 3], [n - 4, 3], [3, n - 4]].forEach(function (p) {
      for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) {
        var dist = Math.max(Math.abs(dx), Math.abs(dy)), xx = p[0] + dx, yy = p[1] + dy;
        if (xx >= 0 && xx < n && yy >= 0 && yy < n) set(xx, yy, dist !== 2 && dist !== 4);
      }
    });
    if (v > 1) {
      var na = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + na * 3 + 5) / (na * 4 - 4)) * 2, pos = [6];
      for (var q = n - 7; pos.length < na; q -= step) pos.splice(1, 0, q);
      for (i = 0; i < na; i++) for (j = 0; j < na; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
        for (var ay = -2; ay <= 2; ay++) for (var ax = -2; ax <= 2; ax++) set(pos[i] + ax, pos[j] + ay, Math.max(Math.abs(ax), Math.abs(ay)) !== 1);
      }
    }
    function gambarFormat(mask) {
      var d = FORMAT_BIT[e] << 3 | mask, r = d;
      for (var t = 0; t < 10; t++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      var bits = (d << 10 | r) ^ 0x5412, z;
      for (z = 0; z <= 5; z++) set(8, z, bit(bits, z));
      set(8, 7, bit(bits, 6)); set(8, 8, bit(bits, 7)); set(7, 8, bit(bits, 8));
      for (z = 9; z < 15; z++) set(14 - z, 8, bit(bits, z));
      for (z = 0; z < 8; z++) set(n - 1 - z, 8, bit(bits, z));
      for (z = 8; z < 15; z++) set(8, n - 15 + z, bit(bits, z));
      set(8, n - 8, true);
    }
    gambarFormat(0);
    if (v >= 7) {
      var rv = v; for (i = 0; i < 12; i++) rv = (rv << 1) ^ ((rv >>> 11) * 0x1F25);
      var vb = v << 12 | rv;
      for (i = 0; i < 18; i++) { var c = bit(vb, i), a = n - 11 + i % 3, b = Math.floor(i / 3); set(a, b, c); set(b, a, c); }
    }
    // isi data zig-zag
    var idx = 0;
    for (var kanan = n - 1; kanan >= 1; kanan -= 2) {
      if (kanan === 6) kanan = 5;
      for (var vert = 0; vert < n; vert++) for (j = 0; j < 2; j++) {
        var xk = kanan - j, naik = ((kanan + 1) & 2) === 0, yk = naik ? n - 1 - vert : vert;
        if (!F[yk][xk] && idx < akhir.length * 8) { M[yk][xk] = bit(akhir[idx >>> 3], 7 - (idx & 7)); idx++; }
      }
    }
    function syaratMask(m, x, y) {
      switch (m) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return x * y % 2 + x * y % 3 === 0;
        case 6: return (x * y % 2 + x * y % 3) % 2 === 0;
        default: return ((x + y) % 2 + x * y % 3) % 2 === 0;
      }
    }
    function terapkan(m) { for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!F[y][x] && syaratMask(m, x, y)) M[y][x] = !M[y][x]; }
    function penalti() {
      var s = 0, x, y, run, warna, gelap = 0;
      for (y = 0; y < n; y++) {                         // aturan 1 baris
        run = 1; warna = M[y][0];
        for (x = 1; x < n; x++) { if (M[y][x] === warna) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { warna = M[y][x]; run = 1; } }
      }
      for (x = 0; x < n; x++) {                         // aturan 1 kolom
        run = 1; warna = M[0][x];
        for (y = 1; y < n; y++) { if (M[y][x] === warna) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { warna = M[y][x]; run = 1; } }
      }
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) {   // aturan 2 kotak 2x2
        var c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) s += 3;
      }
      var pola = [true, false, true, true, true, false, true];   // aturan 3 (pola mirip finder)
      function cek(get) {
        for (var a = 0; a < n; a++) for (var b = 0; b + 7 <= n; b++) {
          var cocok = true; for (var t = 0; t < 7; t++) if (get(a, b + t) !== pola[t]) { cocok = false; break; }
          if (!cocok) continue;
          var kiri = true, kananT = true;
          for (t = 1; t <= 4; t++) { if (b - t >= 0 && get(a, b - t)) kiri = false; if (b + 6 + t < n && get(a, b + 6 + t)) kananT = false; }
          if (kiri || kananT) s += 40;
        }
      }
      cek(function (a, b) { return M[a][b]; }); cek(function (a, b) { return M[b][a]; });
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) if (M[y][x]) gelap++;   // aturan 4
      var total = n * n, kk = Math.ceil(Math.abs(gelap * 20 - total * 10) / total) - 1;
      return s + Math.max(0, kk) * 10;
    }
    var terbaik = 0, minP = Infinity;
    for (var m = 0; m < 8; m++) { terapkan(m); gambarFormat(m); var p = penalti(); if (p < minP) { minP = p; terbaik = m; } terapkan(m); }
    terapkan(terbaik); gambarFormat(terbaik);
    return { ukuran: n, versi: v, modul: M };
  }

  /* SVG (dipakai frontend) */
  function svg(teks, o) {
    o = o || {}; var q = buat(teks, o.level), tepi = o.tepi === undefined ? 4 : o.tepi, n = q.ukuran + tepi * 2, d = '';
    for (var y = 0; y < q.ukuran; y++) for (var x = 0; x < q.ukuran; x++) if (q.modul[y][x]) d += 'M' + (x + tepi) + ' ' + (y + tepi) + 'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges"' + (o.ukuran ? ' width="' + o.ukuran + '" height="' + o.ukuran + '"' : '') + '><rect width="100%" height="100%" fill="#fff"/><path d="' + d + '" fill="' + (o.warna || '#000') + '"/></svg>';
  }

  /* PNG hitam-putih 1-bit (dipakai server: disisipkan ke Google Docs). Mengembalikan array byte 0–255. */
  var TABEL_CRC = null;
  function crc32(bytes, mulai, akhir) {
    if (!TABEL_CRC) { TABEL_CRC = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABEL_CRC[n] = c >>> 0; } }
    var crc = 0xFFFFFFFF;
    for (var i = mulai; i < akhir; i++) crc = TABEL_CRC[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function png(teks, o) {
    o = o || {};
    var q = buat(teks, o.level), skala = o.skala || 8, tepi = o.tepi === undefined ? 4 : o.tepi;
    var w = (q.ukuran + tepi * 2) * skala, perBaris = Math.ceil(w / 8), mentah = [];
    for (var py = 0; py < w; py++) {
      mentah.push(0);                                              // filter: none
      var my = Math.floor(py / skala) - tepi;
      for (var bx = 0; bx < perBaris; bx++) {
        var byte = 0;
        for (var t = 0; t < 8; t++) {
          var px = bx * 8 + t, mx = Math.floor(px / skala) - tepi, putih = true;
          if (px < w && my >= 0 && my < q.ukuran && mx >= 0 && mx < q.ukuran && q.modul[my][mx]) putih = false;
          byte = (byte << 1) | (putih ? 1 : 0);
        }
        mentah.push(byte);
      }
    }
    // zlib dengan blok "stored" (tanpa kompresi) + adler32
    var z = [0x78, 0x01], a = 1, b = 0, i;
    for (i = 0; i < mentah.length; i += 65535) {
      var len = Math.min(65535, mentah.length - i), akhirBlok = i + len >= mentah.length;
      z.push(akhirBlok ? 1 : 0, len & 0xFF, len >>> 8, ~len & 0xFF, (~len >>> 8) & 0xFF);
      for (var j = i; j < i + len; j++) z.push(mentah[j]);
    }
    for (i = 0; i < mentah.length; i++) { a = (a + mentah[i]) % 65521; b = (b + a) % 65521; }
    z.push(b >>> 8, b & 0xFF, a >>> 8, a & 0xFF);
    var out = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    function u32(arr, v) { arr.push((v >>> 24) & 0xFF, (v >>> 16) & 0xFF, (v >>> 8) & 0xFF, v & 0xFF); }
    function chunk(tipe, data) {
      u32(out, data.length); var awal = out.length;
      for (var c = 0; c < 4; c++) out.push(tipe.charCodeAt(c));
      for (c = 0; c < data.length; c++) out.push(data[c]);
      u32(out, crc32(out, awal, out.length));
    }
    var ihdr = []; u32(ihdr, w); u32(ihdr, w); ihdr.push(1, 0, 0, 0, 0);
    chunk('IHDR', ihdr); chunk('IDAT', z); chunk('IEND', []);
    return out;
  }
  return { buat: buat, svg: svg, png: png, crc32: crc32 };
})();
if (typeof module !== 'undefined') module.exports = QR;
