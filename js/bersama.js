/* SALINAN OTOMATIS dari backend/Bersama.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Bersama.gs — fungsi murni yang dipakai server (GAS), frontend, dan mode demo.
 * Tanggal, masa berlaku sertifikat, format tanggal kustom, penomoran dokumen,
 * angka rupiah, dan terbilang. Tidak memakai layanan Google apa pun.
 * ========================================================================== */
var BS = (function () {
  var BULAN_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  function pad(n, w) { n = String(n); while (n.length < (w || 2)) n = '0' + n; return n; }

  /* 'yyyy-MM-dd' | 'yyyy-MM' | Date → Date lokal jam 12 siang (aman dari geser zona waktu) */
  function keTanggal(v) {
    if (!v) return null;
    if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate(), 12);
    var m = String(v).match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, m[3] ? +m[3] : 1, 12);
  }
  function iso(d) { d = keTanggal(d); return d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) : ''; }
  function isoBulan(d) { d = keTanggal(d); return d ? d.getFullYear() + '-' + pad(d.getMonth() + 1) : ''; }
  function hariIni(now) { return iso(now || new Date()); }

  /* Masa berlaku sertifikat: setahun kurang sehari. 30 Des 2026 → 29 Des 2027. */
  function tambahTahunKurangSehari(v, tahun) {
    var d = keTanggal(v); if (!d) return '';
    var t = new Date(d.getFullYear() + (tahun || 1), d.getMonth(), d.getDate(), 12);
    if (t.getMonth() !== d.getMonth()) t = new Date(t.getFullYear(), t.getMonth(), 1, 12); // 29 Feb → 1 Mar
    t.setDate(t.getDate() - 1);
    return iso(t);
  }
  function tambahHari(v, n) { var d = keTanggal(v); if (!d) return ''; d.setDate(d.getDate() + n); return iso(d); }
  function selisihHari(a, b) { var x = keTanggal(a), y = keTanggal(b); if (!x || !y) return null; return Math.round((y - x) / 86400000); }

  function ordinal(n) {
    n = +n; var s = n % 100;
    if (s >= 11 && s <= 13) return n + 'th';
    switch (n % 10) { case 1: return n + 'st'; case 2: return n + 'nd'; case 3: return n + 'rd'; default: return n + 'th'; }
  }
  function romawi(bulan) { return ROMAWI[(+bulan || 1) - 1] || ''; }

  /* Format tanggal kustom. Token dalam kurung siku:
   *   [BULAN] DECEMBER · [Bulan] December · [bulan] december · [BLN] DEC · [Bln] Dec
   *   [BULAN_ID] DESEMBER · [Bulan_ID] Desember · [TGLKE] 30th · [TGL] 30 · [TGL2] 05
   *   [BL2] 12 · [ROMAWI] XII · [TAHUN] 2026 · [THN] 26
   * Contoh: "[BULAN], [TGLKE] [TAHUN]" → "DECEMBER, 30th 2026"; "[BULAN] [TAHUN]" → "DECEMBER 2026" */
  var TOKEN = /\[(BULAN_ID|Bulan_ID|BULAN|Bulan|bulan|BLN|Bln|TGLKE|TGL2|TGL|BL2|ROMAWI|TAHUN|THN)\]/g;
  function formatTanggal(v, pola) {
    var d = keTanggal(v); if (!d) return '';
    pola = pola || '[TGL] [Bulan_ID] [TAHUN]';
    var b = d.getMonth(), t = d.getDate(), y = d.getFullYear();
    return pola.replace(TOKEN, function (m, k) {
      switch (k) {
        case 'BULAN': return BULAN_EN[b].toUpperCase();
        case 'Bulan': return BULAN_EN[b];
        case 'bulan': return BULAN_EN[b].toLowerCase();
        case 'BLN': return BULAN_EN[b].slice(0, 3).toUpperCase();
        case 'Bln': return BULAN_EN[b].slice(0, 3);
        case 'BULAN_ID': return BULAN_ID[b].toUpperCase();
        case 'Bulan_ID': return BULAN_ID[b];
        case 'TGLKE': return ordinal(t);
        case 'TGL': return String(t);
        case 'TGL2': return pad(t);
        case 'BL2': return pad(b + 1);
        case 'ROMAWI': return ROMAWI[b];
        case 'TAHUN': return String(y);
        case 'THN': return String(y).slice(2);
      }
      return m;
    });
  }
  var POLA_BAWAAN = { terbit: '[BULAN], [TGLKE] [TAHUN]', produksi: '[BULAN] [TAHUN]', surat: '[TGL] [Bulan_ID] [TAHUN]' };
  function tglIndo(v) { return formatTanggal(v, '[TGL] [Bulan_ID] [TAHUN]'); }
  function tglPendek(v) { return formatTanggal(v, '[TGL] [Bln] [TAHUN]'); }

  /* Penomoran: {NO:3} 001 · {NO} 1 · {KODE} · {ROMAWI} XII · {BL2} 12 · {TAHUN} 2026 · {THN} 26 · {STASIUN} */
  function formatNomor(format, o) {
    var d = keTanggal(o.tanggal) || new Date();
    return String(format || '{NO:3}/{KODE}/{ROMAWI}/{TAHUN}').replace(/\{(NO(?::(\d))?|KODE|ROMAWI|BL2|TAHUN|THN|STASIUN)\}/g, function (m, k, w) {
      if (k.indexOf('NO') === 0) return w ? pad(o.no, +w) : String(o.no);
      if (k === 'KODE') return o.kode || '';
      if (k === 'ROMAWI') return ROMAWI[d.getMonth()];
      if (k === 'BL2') return pad(d.getMonth() + 1);
      if (k === 'TAHUN') return String(d.getFullYear());
      if (k === 'THN') return String(d.getFullYear()).slice(2);
      if (k === 'STASIUN') return o.stasiun || '';
      return m;
    });
  }

  function angka(v) { if (v === '' || v === null || v === undefined) return 0; var n = Number(String(v).replace(/[^\d.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function ribuan(n) { n = Math.round(Number(n) || 0); var neg = n < 0; n = Math.abs(n); var s = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return (neg ? '-' : '') + s; }
  function rupiah(n) { return 'Rp ' + ribuan(n); }
  function persen(n, d) { return (Number(n) || 0).toFixed(d === undefined ? 1 : d).replace('.', ',') + '%'; }

  var SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  function terbilang(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    if (n < 12) return SATUAN[n];
    if (n < 20) return terbilang(n - 10) + ' belas';
    if (n < 100) return terbilang(Math.floor(n / 10)) + ' puluh' + (n % 10 ? ' ' + terbilang(n % 10) : '');
    if (n < 200) return 'seratus' + (n - 100 ? ' ' + terbilang(n - 100) : '');
    if (n < 1000) return terbilang(Math.floor(n / 100)) + ' ratus' + (n % 100 ? ' ' + terbilang(n % 100) : '');
    if (n < 2000) return 'seribu' + (n - 1000 ? ' ' + terbilang(n - 1000) : '');
    if (n < 1e6) return terbilang(Math.floor(n / 1000)) + ' ribu' + (n % 1000 ? ' ' + terbilang(n % 1000) : '');
    if (n < 1e9) return terbilang(Math.floor(n / 1e6)) + ' juta' + (n % 1e6 ? ' ' + terbilang(n % 1e6) : '');
    if (n < 1e12) return terbilang(Math.floor(n / 1e9)) + ' miliar' + (n % 1e9 ? ' ' + terbilang(n % 1e9) : '');
    return terbilang(Math.floor(n / 1e12)) + ' triliun' + (n % 1e12 ? ' ' + terbilang(n % 1e12) : '');
  }
  function terbilangRupiah(n) { var t = terbilang(n); return t ? (t.charAt(0).toUpperCase() + t.slice(1) + ' rupiah') : 'Nol rupiah'; }

  function json(v, def) { if (v === null || v === undefined || v === '') return def; if (typeof v === 'object') return v; try { return JSON.parse(v); } catch (e) { return def; } }
  function csv(v) { if (Array.isArray(v)) return v; return String(v || '').split(',').map(function (s) { return s.trim(); }).filter(String); }
  function normal(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

  return {
    BULAN_EN: BULAN_EN, BULAN_ID: BULAN_ID, ROMAWI: ROMAWI, POLA_BAWAAN: POLA_BAWAAN,
    pad: pad, keTanggal: keTanggal, iso: iso, isoBulan: isoBulan, hariIni: hariIni,
    tambahTahunKurangSehari: tambahTahunKurangSehari, tambahHari: tambahHari, selisihHari: selisihHari,
    ordinal: ordinal, romawi: romawi, formatTanggal: formatTanggal, tglIndo: tglIndo, tglPendek: tglPendek,
    formatNomor: formatNomor, angka: angka, ribuan: ribuan, rupiah: rupiah, persen: persen,
    terbilang: terbilang, terbilangRupiah: terbilangRupiah, json: json, csv: csv, normal: normal
  };
})();
if (typeof module !== 'undefined') module.exports = BS;
