/* ============================================================================
 * demo.js — mode demo di peramban (dipakai bila js/config.js belum berisi URL /exec,
 * atau alamat dibuka dengan ?demo). Menjalankan LOGIKA YANG SAMA dengan server
 * (js/logika/*.js = salinan Logika_*.gs) di atas database memori yang disimpan di
 * localStorage perangkat ini. Latensi buatan 80–140 ms meniru jaringan.
 * Tidak ada data yang dikirim ke mana pun.
 * ========================================================================== */
(function (w) {
  'use strict';
  var VERSI_DATA = 'v1', K_DB = 'njm_demo_db_' + VERSI_DATA, K_BERKAS = 'njm_demo_berkas_' + VERSI_DATA;
  var SKRIP = ['skema', 'inti', 'master', 'job', 'sertifikat', 'stok', 'keuangan', 'laporan', 'pengaturan', 'migrasi'];

  /* ---------------------------------------------------------------- penyimpanan */
  var STORE = {}, PROPS = {}, BERKAS = {}, UNGGAH = {}, SEKALI = {};
  var _DB = {}, _PEND = {}, _APP = {}, _KUNCI = 0, JAM = null, gagalSimpan = false;
  function klon(o) { return JSON.parse(JSON.stringify(o)); }
  var simpanNanti = (function () { var t; return function () { clearTimeout(t); t = setTimeout(simpanSekarang, 400); }; })();
  function simpanSekarang() {
    try { localStorage.setItem(K_DB, JSON.stringify({ store: STORE, props: PROPS, waktu: Date.now() })); }
    catch (e) { if (!gagalSimpan) { gagalSimpan = true; try { UI.toast('Penyimpanan perangkat penuh: perubahan demo hanya bertahan sampai halaman ditutup.', 'peringatan', 8000); } catch (x) { } } }
  }
  function simpanBerkas() { try { localStorage.setItem(K_BERKAS, JSON.stringify(BERKAS)); } catch (e) { /* berkas besar cukup di memori */ } }
  function pulihkan() {
    try {
      var o = JSON.parse(localStorage.getItem(K_DB) || 'null'); if (!o || !o.store || !o.store.Pengguna) return false;
      STORE = o.store; PROPS = o.props || {}; BERKAS = JSON.parse(localStorage.getItem(K_BERKAS) || '{}');
      return true;
    } catch (e) { return false; }
  }
  w.addEventListener('pagehide', function () { if (STORE.Pengguna) simpanSekarang(); });

  /* ---------------------------------------------------------------- DB (semantik sama dengan server) */
  function tabel(t) {
    if (_DB[t]) return _DB[t];
    var s = STORE[t];
    if (!s) return (_DB[t] = { head: ((CC.SKEMA && CC.SKEMA[t]) || []).slice(), rows: [], hilang: true, idx: null });
    return (_DB[t] = { head: s.head, rows: klon(s.rows), idx: null });
  }
  function indeks(t) { var d = tabel(t); if (!d.idx || d.idxN !== d.rows.length) { d.idx = {}; d.rows.forEach(function (r, i) { if (r.id !== '' && r.id !== undefined) d.idx[r.id] = i; }); d.idxN = d.rows.length; } return d.idx; }
  function sel(v) {                                   // sama seperti sel_() di server: objek → JSON, boolean → Y/N
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') return JSON.stringify(v);
    if (typeof v === 'boolean') return v ? 'Y' : 'N';
    if (typeof v === 'string' && v.length > 49000) return v.slice(0, 49000);
    return v;
  }
  function normal(head, r) { var o = {}; head.forEach(function (h) { if (h) o[h] = sel(r[h]); }); return o; }   // kolom di luar header tidak tersimpan (sama seperti Sheets)
  var DB = {
    all: function (t) { return tabel(t).rows; },
    get: function (t, id) { if (id === undefined || id === null || id === '') return null; var i = indeks(t)[id]; return i === undefined ? null : tabel(t).rows[i]; },
    insert: function (t, rows) { if (!rows || !rows.length) return; var d = tabel(t); if (d.hilang) throw new Error('Tab "' + t + '" tidak ada.'); rows.forEach(function (r) { d.rows.push(r); }); _PEND[t] = 1; },
    update: function (t, id, patch) { var d = tabel(t), i = indeks(t)[id]; if (i === undefined) throw new Error('Baris ' + id + ' tidak ada di ' + t + '.'); Object.keys(patch).forEach(function (k) { d.rows[i][k] = patch[k]; }); _PEND[t] = 1; },
    append: function (t, rows) { (_APP[t] = _APP[t] || []).push.apply(_APP[t], rows); },
    akhir: function (t, n) { var s = STORE[t]; return s ? klon(s.rows.slice(-n)) : []; },
    kolom: function (t) { return tabel(t).head.filter(String); },
    ada: function (t) { return !tabel(t).hilang; },
    buatTabel: function (t, head) {
      var s = STORE[t];
      if (!s) STORE[t] = { head: head.slice(), rows: [] };
      else head.forEach(function (h) { if (s.head.indexOf(h) < 0) s.head.push(h); });
      delete _DB[t]; simpanNanti();
    }
  };
  function flush() {
    var ada = false;
    Object.keys(_PEND).forEach(function (t) { var d = _DB[t]; if (!d) return; STORE[t] = { head: d.head, rows: d.rows.map(function (r) { return normal(d.head, r); }) }; ada = true; });
    Object.keys(_APP).forEach(function (t) { var s = STORE[t]; if (!s) return; _APP[t].forEach(function (r) { s.rows.push(normal(s.head, r)); }); if (s.rows.length > 3000) s.rows = s.rows.slice(-2500); ada = true; });
    _PEND = {}; _APP = {};
    if (ada) simpanNanti();
  }
  function kunci(fn) {
    if (_KUNCI > 0) return fn();
    _KUNCI++;
    try { _DB = {}; var r = fn(); flush(); return r; }
    catch (e) { _PEND = {}; _APP = {}; _DB = {}; throw e; }
    finally { _KUNCI--; }
  }

  /* ---------------------------------------------------------------- utilitas env */
  function acak(n, huruf) {
    huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    var a = new Uint8Array(n), s = ''; (w.crypto || w.msCrypto).getRandomValues(a);
    for (var i = 0; i < n; i++) s += huruf[a[i] % huruf.length];
    return s;
  }
  function uuid() { return acak(8, '0123456789abcdef') + '-' + acak(4, '0123456789abcdef') + '-4' + acak(3, '0123456789abcdef') + '-a' + acak(3, '0123456789abcdef') + '-' + acak(12, '0123456789abcdef'); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function format(d, pola) { return String(pola).replace('yyyy', d.getFullYear()).replace('MM', pad(d.getMonth() + 1)).replace('dd', pad(d.getDate())).replace('HH', pad(d.getHours())).replace('mm', pad(d.getMinutes())).replace('ss', pad(d.getSeconds())); }
  function hashPendek(s) { var h1 = 5381, h2 = 52711; s = String(s); for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; } return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).slice(0, 6).toUpperCase(); }
  function b64url(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function dariB64url(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return decodeURIComponent(escape(atob(s))); }
  var JAM_SESI = 12;
  function terbitkanToken(p) { var now = Date.now(), body = b64url(JSON.stringify({ u: p.u, d: p.d ? 1 : 0, i: now, x: now + JAM_SESI * 3600e3 })); return body + '.' + hashPendek('demo|' + body); }
  function verifikasi(t, sesi) {
    try {
      var b = String(t || '').split('.'); if (b.length !== 2 || b[1] !== hashPendek('demo|' + b[0])) return null;
      var p = JSON.parse(dariB64url(b[0])); if (!p.x || p.x < Date.now()) return null;
      if (p.i < Number(PROPS['REV_' + p.u] || 0)) return null;
      if (sesi && Date.now() - p.i > JAM_SESI * 1800e3) sesi.tokenBaru = terbitkanToken({ u: p.u, d: p.d });
      return { u: p.u, d: p.d };
    } catch (e) { return null; }
  }
  function galatDemo(pesan) { return CC.galat('VALIDATION', 'Mode demo: ' + pesan); }
  var BERKAS_ENV = {
    simpan: function (o) {
      var id = 'DMB-' + acak(12), b64 = String(o.data || '').replace(/^data:[^,]+,/, ''), mime = o.mime || 'application/octet-stream';
      BERKAS[id] = { nama: o.nama, mime: mime, b64: b64 }; simpanBerkas();
      var url = /^image\//.test(mime) ? 'data:' + mime + ';base64,' + b64 : '';
      return { id: id, nama: o.nama, mime: mime, ukuran: Math.round(b64.length * 3 / 4), url: url, lihat: url };
    },
    mulai: function (o) { var uid = acak(16); UNGGAH[uid] = { meta: o, potong: [] }; return { uid: uid }; },
    potong: function (o) { var u = UNGGAH[o.uid]; if (!u) throw CC.galat('VALIDATION', 'Sesi unggah kedaluwarsa. Ulangi unggah.'); u.potong[o.ke] = String(o.data || ''); return { ke: o.ke }; },
    selesai: function (o) {
      var u = UNGGAH[o.uid]; if (!u) throw CC.galat('VALIDATION', 'Sesi unggah kedaluwarsa. Ulangi unggah.');
      var n = Math.max(1, Number(u.meta.potong) || 1), b64 = '';
      for (var i = 0; i < n; i++) { if (u.potong[i] === undefined) throw CC.galat('VALIDATION', 'Potongan ke-' + (i + 1) + ' belum terkirim.'); b64 += u.potong[i]; }
      delete UNGGAH[o.uid];
      return BERKAS_ENV.simpan({ nama: u.meta.nama, mime: u.meta.mime, data: b64 });
    },
    ambil: function (id) { var b = BERKAS[id]; if (!b) throw CC.galat('NOT_FOUND', 'Berkas demo tidak ditemukan (mungkin sudah dihapus dari perangkat).'); return { nama: b.nama, mime: b.mime, data: b.b64 }; }
  };
  var DOK_ENV = {
    pindai: function () { return CC.KUNCI_DOKUMEN ? CC.KUNCI_DOKUMEN.SERTIFIKAT.slice(0, 12) : []; },
    siapkan: function () { throw galatDemo('template Google Docs hanya bisa dipasang di server Apps Script.'); },
    buatBawaan: function () { throw galatDemo('template Google Docs dibuat otomatis oleh setupAppEnvironment di server.'); },
    render: function () { throw galatDemo('PDF resmi dibuat dari template Google Docs di server. Gunakan "Cetak pratinjau dari browser".'); }
  };

  function pasangEnv() {
    if (!CC._siap) { (CC._modul || []).forEach(function (f) { f(); }); CC._siap = true; }
    CC.VERSI = w.VERSI_APP || '1.0.0';
    CC.env = {
      _server: false, demo: true, db: DB,
      now: function () { return JAM ? new Date(JAM) : new Date(); }, uuid: uuid, format: format,
      lock: kunci, prop: function (k) { return PROPS[k] || ''; }, setProp: function (k, v) { if (v === '' || v === null || v === undefined) delete PROPS[k]; else PROPS[k] = String(v); simpanNanti(); },
      verifikasi: verifikasi, terbitkanToken: terbitkanToken, cabutSesi: function (uid) { PROPS['REV_' + uid] = String(Date.now()); simpanNanti(); },
      cekDarurat: function () { throw galatDemo('akses darurat hanya ada di server. Pilih peran di halaman masuk.'); },
      verifikasiGoogle: function () { throw galatDemo('login Google aktif setelah backend dipasang.'); },
      kodeVerifikasi: function () { return acak(20); }, tandaVerif: function (k) { return hashPendek('verif|' + k); },
      urlLayanan: null, antreBaru: function () { },
      sekali: function (k, ttl) { var t = SEKALI[k]; if (t && t > Date.now()) return false; SEKALI[k] = Date.now() + (ttl || 3600) * 1000; return true; },
      berkas: BERKAS_ENV, dok: DOK_ENV, migrasi: null,
      laporanKeSheet: function () { throw galatDemo('simpan ke Google Drive tersedia setelah backend dipasang. Gunakan Ekspor Excel.'); },
      bersihkanCache: function () { }, infoSistem: function () { return { versi: CC.VERSI + ' (demo)', zona: (Intl.DateTimeFormat().resolvedOptions().timeZone || '-'), urlLayanan: 'Mode demo — data di perangkat ini' }; }
    };
    CC.daftar('auth.demo', {
      publik: true, tulis: true, fn: function (ctx, p) {
        var u = CC.db().all('Pengguna').filter(function (x) { return x.peran === p.peran && CC.aktif(x); })[0];
        if (!u) throw CC.galat('NOT_FOUND', 'Pengguna contoh untuk peran ini tidak aktif. Atur ulang data demo dari pita "MODE DEMO".');
        CC.db().update('Pengguna', u.id, { login_terakhir: CC.sekarang() });
        ctx.u = { id: u.id, email: u.email, nama: u.nama, peran: u.peran };
        CC.audit(ctx, 'LOGIN', 'Pengguna', u.id, 'Masuk (mode demo)');
        return { token: terbitkanToken({ u: u.id }), me: { id: u.id, nama: u.nama, email: u.email, peran: u.peran } };
      }
    });
    CC.daftar('notif.kuras', { roles: CC.R.SEMUA, tulis: true, fn: function () { return { terkirim: 0 }; } });
  }

  /* ---------------------------------------------------------------- doPost tiruan (batch + _sesudah) */
  function jalankan(req) {
    var res = CC.handle(req);
    if (Object.keys(_PEND).length || Object.keys(_APP).length) flush();
    return res;
  }
  function doPost(req) {
    var t0 = (w.performance || Date).now(), res;
    _DB = {};
    if (req.action === 'batch') {
      var calls = (req.payload && req.payload.calls) || [];
      res = { ok: true, data: calls.slice(0, 10).map(function (c) { var a = CC.A[c.action]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: 'Batch hanya untuk aksi baca.' } }; return jalankan({ action: c.action, token: req.token, payload: c.payload || {} }); }) };
    } else {
      var sesudah = req.payload && req.payload._sesudah; if (sesudah) delete req.payload._sesudah;
      res = jalankan(req);
      if (res.ok && sesudah) {
        var tok = res.tokenBaru || (res.data && res.data.token) || req.token;
        res.sesudah = sesudah.slice(0, 6).map(function (c) { var a = CC.A[c[0]]; if (!a || a.tulis) return { ok: false, error: { code: 'VALIDATION', message: '_sesudah hanya untuk aksi baca.' } }; return jalankan({ action: c[0], token: tok, payload: c[1] || {} }); });
      }
    }
    res.ms = Math.round((w.performance || Date).now() - t0); res.v = (w.VERSI_APP || '1.0.0') + '-demo';
    return JSON.parse(JSON.stringify(res));
  }

  /* ---------------------------------------------------------------- gambar diperkecil (hemat penyimpanan) */
  function kecilkan(b64, mime, maks) {
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var s = Math.min(1, maks / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.72).split(',')[1]);
      };
      img.onerror = function () { ok(b64); };
      img.src = 'data:' + mime + ';base64,' + b64;
    });
  }

  /* ---------------------------------------------------------------- data contoh */
  function seedDasar() {
    var db = DB, now = CC.sekarang();
    function isi(t, rows) { var baru = rows.filter(function (r) { return !db.get(t, r.id); }); if (baru.length) db.insert(t, baru); }
    isi('Pengaturan', CC.SEED.pengaturan.map(function (p) { return { id: p[0], nilai: p[1], keterangan: p[2] }; }));
    isi('Jenis_Alat', CC.SEED.jenis.map(function (j) { return Object.assign({ aktif: 'Y', diperbarui: now }, j); }));
    var jenis = db.all('Jenis_Alat').map(function (j) { return { id: j.id, level_terbit: j.level_terbit }; }), fb = CC.formBawaan(jenis);
    isi('Form_Definisi', fb.form); isi('Form_Kolom', fb.kolom.map(function (k) { k.diperbarui = now; return k; })); isi('Form_Pilihan', fb.pilihan);
    isi('Penomoran', CC.SEED.penomoran.concat(db.all('Jenis_Alat').map(function (j) { return { id: j.kode_sertifikat, nama: 'Sertifikat ' + j.id, format: '{NO:3}/{KODE}/{ROMAWI}/{TAHUN}', reset: 'TAHUNAN' }; })).map(function (p) { return Object.assign({ tahun: '', bulan: '', urut: 0, diperbarui: now }, p); }));
    isi('Format_Tanggal', [{ id: 'DEFAULT', pola_terbit: BS.POLA_BAWAAN.terbit, pola_produksi: BS.POLA_BAWAAN.produksi, keterangan: 'Bawaan semua jenis alat', diperbarui: now }]);
    var kunciS = CC.KUNCI_DOKUMEN || {};
    isi('DE_Template', [['TPL-SERTIFIKAT', 'Sertifikat Bawaan (F4)', 'SERTIFIKAT', 'F4'], ['TPL-SURAT', 'Surat Permohonan / Keluar (A4)', 'SURAT', 'A4'], ['TPL-PENAWARAN', 'Surat Penawaran Harga (A4)', 'PENAWARAN', 'A4'], ['TPL-INVOICE', 'Invoice (A4)', 'INVOICE', 'A4']].map(function (t) { return { id: t[0], nama: t[1], jenis: t[2], jenis_alat: '*', kertas: t[3], orientasi: 'POTRET', file_id: 'DEMO', bidang: JSON.stringify((kunciS[t[2]] || []).slice(0, 18)), versi: 1, aktif: 'Y', diperbarui: now }; }));
    var app = location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
    db.update('Pengaturan', 'APP_URL', { nilai: app });
    db.insert('Pengguna', [
      ['USR-OPERATOR', 'operator@contoh.njm', 'Operator Sistem', 'SUPERADMIN', 'Operator / Superadmin', '081200000001'],
      ['USR-HENDRA', 'hendra@contoh.njm', 'Capt. Hendra Wijaya', 'DIREKTUR', 'Direktur / QC', '081200000002'],
      ['USR-BUDI', 'budi@contoh.njm', 'Budi Santoso', 'TEKNISI', 'Teknisi Senior', '081200000003'],
      ['USR-ANDI', 'andi@contoh.njm', 'Andi Pratama', 'TEKNISI', 'Teknisi', '081200000004'],
      ['USR-RINA', 'rina@contoh.njm', 'Rina Kusuma', 'ADMIN', 'Admin & Keuangan', '081200000005']
    ].map(function (u) { return { id: u[0], email: u[1], nama: u[2], peran: u[3], jabatan: u[4], hp: u[5], aktif: 'Y', dibuat: now, login_terakhir: '' }; }));
  }

  function isiContoh() {
    var asli = new Date(), Y = asli.getFullYear(), B = asli.getMonth() + 1, H = asli.getDate();
    var tgl = function (m, d) { return Y + '-' + pad(m) + '-' + pad(d); };
    var waktu = function (iso, jam) { JAM = iso ? iso + 'T' + (jam || '09:30') + ':00' : null; };
    var tambah = function (iso, n) { return BS.tambahHari(iso, n); };
    Object.keys(CC.SKEMA).forEach(function (t) { STORE[t] = { head: CC.SKEMA[t].slice(), rows: [] }; });
    CC.SEED.jenis.forEach(function (j) { STORE['Katalog_' + j.id] = { head: CC.KOLOM_KATALOG.slice(), rows: [] }; });
    waktu(tgl(1, 3), '08:00');
    kunci(seedDasar);
    var tok = {}; ['USR-OPERATOR', 'USR-HENDRA', 'USR-BUDI', 'USR-ANDI', 'USR-RINA'].forEach(function (u) { tok[u] = terbitkanToken({ u: u }); });
    var SA = tok['USR-OPERATOR'], DIR = tok['USR-HENDRA'], BUDI = tok['USR-BUDI'], ANDI = tok['USR-ANDI'], ADM = tok['USR-RINA'];
    function P(a, p, t) { _DB = {}; var r = jalankan({ action: a, payload: klon(p || {}), token: t }); if (!r.ok) throw new Error(a + ': ' + r.error.message + (r.error.fields ? ' ' + JSON.stringify(r.error.fields) : '')); return r.data; }

    // master
    var kl1 = P('master.simpan', { entitas: 'Klien', data: { nama: 'PT. Pelayaran Sinar Laut', kota: 'Batulicin', pic: 'Bpk. Rudi Hartono', hp: '081251110001', alamat: 'Jl. Raya Batulicin No. 21, Tanah Bumbu' } }, ADM).id;
    var kl2 = P('master.simpan', { entitas: 'Klien', data: { nama: 'PT. Bahari Nusantara Line', kota: 'Banjarmasin', pic: 'Ibu Sari Dewi', hp: '081251110002', alamat: 'Jl. Barito Hilir No. 5, Banjarmasin' } }, ADM).id;
    var kl3 = P('master.simpan', { entitas: 'Klien', data: { nama: 'CV. Mitra Samudra', kota: 'Kotabaru', pic: 'Bpk. Ahmad Fauzi', hp: '081251110003' } }, ADM).id;
    var K = {
      SL: P('master.simpan', { entitas: 'Kapal', data: { nama: 'MV Sinar Laut', imo: '9421883', gt: 4500, bendera: 'Indonesia', call_sign: 'PNSL', jenis_kapal: 'Bulk Carrier', klien_id: kl1 } }, ADM).id,
      BJ: P('master.simpan', { entitas: 'Kapal', data: { nama: 'KM Bahari Jaya', imo: '9555001', gt: 2800, bendera: 'Indonesia', jenis_kapal: 'General Cargo', klien_id: kl2 } }, ADM).id,
      BS: P('master.simpan', { entitas: 'Kapal', data: { nama: 'MV Borneo Star', imo: '9387412', gt: 6200, bendera: 'Indonesia', jenis_kapal: 'Tanker', klien_id: kl2 } }, ADM).id,
      MS: P('master.simpan', { entitas: 'Kapal', data: { nama: 'TB Mitra Samudra 08', gt: 180, bendera: 'Indonesia', jenis_kapal: 'Tug Boat', klien_id: kl3 } }, ADM).id,
      BG: P('master.simpan', { entitas: 'Kapal', data: { nama: 'BG Mitra 3008', gt: 2100, bendera: 'Indonesia', jenis_kapal: 'Tongkang (Barge)', klien_id: kl3 } }, ADM).id
    };
    P('master.simpan', { entitas: 'Instansi', data: { nama: 'PT. Biro Klasifikasi Indonesia (Persero) Cabang Banjarmasin', jenis: 'Biro Klasifikasi', kepada: 'Kepala Cabang', kota: 'Banjarmasin' } }, ADM);
    P('master.simpan', { entitas: 'Instansi', data: { nama: 'Kantor Kesyahbandaran dan Otoritas Pelabuhan Batulicin', jenis: 'KSOP', kepada: 'Kepala Kantor', kota: 'Tanah Bumbu' } }, ADM);
    var kat = {
      ILR: P('master.simpan', { entitas: 'Katalog_ILR', data: { kode: 'ILR-25-VIK', nama: 'Inflatable Liferaft 25 Persons', merk: 'Viking', model: '25DK+', kapasitas: '25 Persons', harga_dasar: 8500000, interval_servis: '12 Bulan (Tahunan)' } }, ADM).id,
      ILR2: P('master.simpan', { entitas: 'Katalog_ILR', data: { kode: 'ILR-20-ZOD', nama: 'Inflatable Liferaft 20 Persons', merk: 'Zodiac', model: 'Open Reversible 20', kapasitas: '20 Persons', harga_dasar: 7600000, interval_servis: '12 Bulan (Tahunan)' } }, ADM).id,
      HRU: P('master.simpan', { entitas: 'Katalog_HRU', data: { kode: 'HRU-H20', nama: 'Hydrostatic Release Unit', merk: 'Hammar', model: 'H20', harga_dasar: 1250000, masa_pakai_bulan: 24 } }, ADM).id,
      APAR: P('master.simpan', { entitas: 'Katalog_APAR', data: { kode: 'APAR-CO2-6', nama: 'APAR CO2 6 kg', merk: 'Yamato', kapasitas: '6 kg', harga_dasar: 350000, media: 'CO2' } }, ADM).id,
      APAR2: P('master.simpan', { entitas: 'Katalog_APAR', data: { kode: 'APAR-DP-9', nama: 'APAR Dry Powder 9 kg', merk: 'Servvo', kapasitas: '9 kg', harga_dasar: 300000, media: 'Dry Powder ABC' } }, ADM).id,
      SCBA: P('master.simpan', { entitas: 'Katalog_SCBA', data: { kode: 'SCBA-DRG-68', nama: 'SCBA Set 6,8 L', merk: 'Dräger', model: 'PSS 3000', harga_dasar: 950000, volume_liter: 6.8 } }, ADM).id,
      EEBD: P('master.simpan', { entitas: 'Katalog_EEBD', data: { kode: 'EEBD-15', nama: 'EEBD 15 Menit', merk: 'Ocenco', model: 'M-20.2', harga_dasar: 650000, durasi_menit: 15 } }, ADM).id,
      LB: P('master.simpan', { entitas: 'Katalog_LIFEBOAT', data: { kode: 'LB-TE-30', nama: 'Totally Enclosed Lifeboat 30 Persons', merk: 'Jiangyin', model: 'JY-7.0', kapasitas: '30 Persons', harga_dasar: 6500000, tipe_sekoci: 'Totally Enclosed' } }, ADM).id
    };
    var bh = {
      co2: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-CO2', nama: 'CO2 Cartridge 12g', satuan: 'Pcs', kategori: 'LSA', stok_minimum: 10 } }, ADM).id,
      seal: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-SEAL', nama: 'Hydrostatic Seal', satuan: 'Pcs', kategori: 'LSA', stok_minimum: 5 } }, ADM).id,
      valve: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-VLV', nama: 'Inflation Valve Kit', satuan: 'Set', kategori: 'LSA', stok_minimum: 3 } }, ADM).id,
      dp: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-DP', nama: 'Dry Powder ABC', satuan: 'Kg', kategori: 'FFA', stok_minimum: 25 } }, ADM).id,
      flare: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-FLR', nama: 'Parachute Rocket Flare', satuan: 'Pcs', kategori: 'LSA', stok_minimum: 6 } }, ADM).id,
      oring: P('master.simpan', { entitas: 'Bahan', data: { kode: 'BHN-ORG', nama: 'O-Ring Valve Silinder', satuan: 'Pcs', kategori: 'FFA', stok_minimum: 20 } }, ADM).id
    };
    [[1, 6, bh.co2, 60, 150000, 'PT. Safety Marine Supply'], [1, 6, bh.seal, 30, 45000, 'PT. Safety Marine Supply'], [1, 8, bh.valve, 10, 420000, 'CV. Teknik Bahari'], [1, 8, bh.dp, 150, 38000, 'PT. Api Aman'], [2, 2, bh.flare, 24, 310000, 'PT. Safety Marine Supply'], [2, 2, bh.oring, 80, 12000, 'CV. Teknik Bahari'], [6, 10, bh.co2, 30, 165000, 'PT. Safety Marine Supply'], [Math.max(1, B - 1), 15, bh.dp, 60, 40000, 'PT. Api Aman']].forEach(function (s) {
      if (s[0] > B) return; waktu(tgl(s[0], s[1])); P('stok.masuk', { data: { bahan_id: s[2], jumlah: s[3], harga_beli: s[4], supplier: s[5], nomor_nota: 'NT-' + s[0] + s[1] + '-' + s[3], tanggal: tgl(s[0], s[1]) } }, ADM);
    });

    // unit inspeksi per jenis
    var seri = 100;
    function unit(j, hasil, ext) {
      seri++;
      var dasar = {
        ILR: { katalog_id: kat.ILR, nomor_seri: 'VIK-' + (Y - 2) + '-' + (8800 + seri), bulan_produksi: (Y - 3) + '-0' + (1 + seri % 9), kapasitas_orang: 25, tipe_peluncuran: seri % 2 ? 'Throw-Overboard' : 'Davit-Launched', paket_darurat: 'SOLAS A Pack', uji_tekanan_wp: 'Y', uji_gas_inflasi: 'Y', lokasi_unit: seri % 2 ? 'Port Side' : 'Starboard Side' },
        HRU: { katalog_id: kat.HRU, nomor_seri: 'H20-' + (52000 + seri * 7), bulan_produksi: (Y - 1) + '-0' + (1 + seri % 9), tipe_hru: 'Hammar H20', kedaluwarsa_hru: (Y + 1) + '-0' + (1 + seri % 9), lokasi_unit: 'Liferaft Cradle' },
        APAR: { katalog_id: seri % 2 ? kat.APAR : kat.APAR2, nomor_seri: 'APR-' + seri, bulan_produksi: (Y - 2) + '-0' + (1 + seri % 9), media: seri % 2 ? 'CO2' : 'Dry Powder ABC', kapasitas_kg: seri % 2 ? 6 : 9, tekanan_bar: 15, uji_hidrostatik: 'Y', lokasi_unit: ['Engine Room', 'Bridge', 'Galley', 'Accommodation'][seri % 4] },
        SCBA: { katalog_id: kat.SCBA, nomor_seri: 'SCBA-' + (3300 + seri), bulan_produksi: (Y - 4) + '-0' + (1 + seri % 9), volume_liter: 6.8, tekanan_kerja_bar: 300, uji_kebocoran: 'Y', lokasi_unit: 'Fire Station' },
        EEBD: { katalog_id: kat.EEBD, nomor_seri: 'EB-' + (7100 + seri), bulan_produksi: (Y - 2) + '-0' + (1 + seri % 9), durasi_menit: 15, tekanan_bar: 207, kondisi_hood: 'Baik', lokasi_unit: 'Engine Room' },
        LIFEBOAT: { katalog_id: kat.LB, nomor_seri: 'LB-' + (Y - 6) + '-' + seri, bulan_produksi: (Y - 6) + '-05', tipe_sekoci: 'Totally Enclosed', kapasitas_orang: 30, uji_beban: 'Y', uji_mesin: 'Y', lokasi_unit: 'Boat Deck' }
      }[j];
      return Object.assign({ _tmp: 'u' + seri, jenis_kode: j, hasil: hasil || 'LULUS' }, dasar, ext || {});
    }
    function buatJo(kapal, jenis, teknisi, jadwal, ext) { return P('job.simpan', { data: Object.assign({ kapal_id: kapal, jenis_alat: jenis, teknisi: teknisi, jadwal: jadwal, lokasi: 'Workshop NJM Tanah Bumbu' }, ext || {}) }, ADM); }
    function inspeksi(jo, units, t) { return P('inspeksi.simpan', { jo_id: jo.id, unit: units }, t); }
    function sertJo(jo, status) { return (STORE.Sertifikat.rows || []).filter(function (s) { return s.jo_id === jo.id && (!status || s.status === status); }); }
    function selesai(jo, t, hariTerbit, bayar) {
      P('job.ajukan', { id: jo.id }, t);
      P('review.putus', { ids: sertJo(jo, 'MENUNGGU').map(function (s) { return s.id; }), keputusan: 'SETUJU', catatan: '' }, DIR);
      sertJo(jo, 'DISETUJUI').forEach(function (s) { P('sertifikat.terbit', { id: s.id, tanggal_terbit: hariTerbit }, ADM); });
      if (bayar !== undefined) {
        var inv = P('invoice.buat', { jo_id: jo.id }, ADM);
        if (bayar) P('keu.status', { id: inv.id, status: 'LUNAS', tanggal: bayar }, ADM);
      }
    }

    // riwayat pekerjaan sepanjang tahun (grafik bulanan, arsip, jatuh tempo, invoice)
    var RIWAYAT = [
      [1, 9, K.SL, ['ILR', 'HRU'], 'USR-BUDI', [['ILR'], ['ILR'], ['HRU'], ['HRU']]],
      [1, 20, K.MS, ['APAR', 'EEBD'], 'USR-ANDI', [['APAR'], ['APAR'], ['EEBD']]],
      [2, 12, K.BG, ['APAR'], 'USR-ANDI', [['APAR'], ['APAR'], ['APAR']]],
      [3, 5, K.BJ, ['SCBA', 'EEBD'], 'USR-BUDI', [['SCBA'], ['SCBA'], ['EEBD'], ['EEBD']]],
      [4, 16, K.BS, ['ILR', 'APAR'], 'USR-BUDI', [['ILR'], ['ILR'], ['APAR'], ['APAR'], ['APAR', 'AFKIR']]],
      [5, 7, K.SL, ['LIFEBOAT'], 'USR-ANDI', [['LIFEBOAT'], ['LIFEBOAT']]],
      [6, 18, K.MS, ['ILR'], 'USR-ANDI', [['ILR']]],
      [7, 9, K.BG, ['ILR', 'HRU'], 'USR-BUDI', [['ILR'], ['HRU']]],
      [8, 21, K.SL, ['APAR', 'SCBA'], 'USR-BUDI', [['APAR'], ['APAR'], ['APAR'], ['SCBA'], ['SCBA']]],
      [9, 11, K.BS, ['EEBD', 'SCBA'], 'USR-ANDI', [['EEBD'], ['EEBD'], ['SCBA']]],
      [10, 3, K.BJ, ['ILR', 'HRU'], 'USR-BUDI', [['ILR'], ['ILR'], ['HRU'], ['HRU']]],
      [10, 24, K.MS, ['SCBA'], 'USR-ANDI', [['SCBA']]],
      [11, 14, K.BJ, ['APAR'], 'USR-BUDI', [['APAR'], ['APAR'], ['APAR'], ['APAR']]],
      [11, 26, K.BS, ['ILR'], 'USR-ANDI', [['ILR'], ['ILR']]]
    ].filter(function (r) { return r[0] < B || (r[0] === B && r[1] < H - 3); });
    RIWAYAT.forEach(function (r, i) {
      var hari = tgl(r[0], r[1]), t = tok[r[4]];
      waktu(hari, '08:15');
      var jo = buatJo(r[2], r[3], [r[4]], hari);
      waktu(tambah(hari, 1), '10:20');
      var bahanPakai = { ILR: [{ bahan_id: bh.co2, jumlah: 2 }, { bahan_id: bh.flare, jumlah: 1 }], HRU: [{ bahan_id: bh.seal, jumlah: 1 }], APAR: [{ bahan_id: bh.dp, jumlah: 3 }], SCBA: [{ bahan_id: bh.oring, jumlah: 2 }] };
      inspeksi(jo, r[5].map(function (u) { var x = unit(u[0], u[1], { tanggal_inspeksi: tambah(hari, 1) }); if (bahanPakai[u[0]] && seri % 2) x.bahan = bahanPakai[u[0]]; return x; }), t);
      waktu(tambah(hari, 2), '14:00');
      var lunas = i < RIWAYAT.length - 3 ? tambah(hari, 12) : (i === RIWAYAT.length - 1 ? null : null);
      selesai(jo, t, tambah(hari, 2), i % 4 === 3 ? undefined : lunas);
    });

    // keadaan bulan berjalan
    var hariIni = BS.iso(asli), d = function (n) { return tambah(hariIni, n); };
    waktu(d(-6), '09:00');
    var qt1 = P('penawaran.simpan', { data: { kapal_id: K.BJ, tanggal: d(-6), catatan: 'Servis tahunan liferaft & HRU', item: [{ deskripsi: 'Servis Inflatable Liferaft 25 Persons', jenis_kode: 'ILR', satuan: 'Unit', qty: 2, harga: 8500000, hpp: 0 }, { deskripsi: 'Penggantian Hydrostatic Release Unit', jenis_kode: 'HRU', satuan: 'Unit', qty: 2, harga: 1250000, hpp: 600000 }], bahan_estimasi: [{ bahan_id: bh.co2, jumlah: 4 }, { bahan_id: bh.flare, jumlah: 2 }], biaya_lain: 750000, diskon: 0 } }, ADM);
    P('keu.status', { id: qt1.id, status: 'TERKIRIM' }, ADM);
    waktu(d(-5), '10:00');
    var joA = P('penawaran.keJob', { id: qt1.id, data: { teknisi: ['USR-BUDI'], jadwal: d(-4), lokasi: 'Workshop NJM Tanah Bumbu' } }, ADM);
    waktu(d(-3), '11:00');
    inspeksi(joA, [unit('ILR', 'LULUS', { katalog_id: kat.ILR2, kapasitas_orang: 20, bahan: [{ bahan_id: bh.co2, jumlah: 2 }] }), unit('ILR', 'LULUS', { katalog_id: kat.ILR2, kapasitas_orang: 20 }), unit('HRU', 'LULUS', { bahan: [{ bahan_id: bh.seal, jumlah: 1 }] }), unit('HRU', 'LULUS')], BUDI);
    waktu(d(-2), '15:30');
    P('job.ajukan', { id: joA.id }, BUDI);

    waktu(d(-8), '08:30');
    var joD = buatJo(K.BJ, ['LIFEBOAT'], ['USR-ANDI'], d(-7));
    waktu(d(-7), '13:00');
    inspeksi(joD, [unit('LIFEBOAT', 'LULUS', { komponen_diganti: 'Penggantian kabel release gear, pelumasan winch' })], ANDI);
    P('job.ajukan', { id: joD.id }, ANDI);
    waktu(d(-1), '09:10');
    P('review.putus', { ids: sertJo(joD, 'MENUNGGU').map(function (s) { return s.id; }), keputusan: 'SETUJU' }, DIR);

    waktu(d(-9), '08:00');
    var joE = buatJo(K.SL, ['EEBD'], ['USR-ANDI'], d(-8));
    waktu(d(-6), '14:00');
    inspeksi(joE, [unit('EEBD'), unit('EEBD', 'PERBAIKAN', { kondisi_hood: 'Perlu Ganti' })], ANDI);
    P('job.ajukan', { id: joE.id }, ANDI);
    waktu(d(-4), '16:00');
    P('review.putus', { ids: sertJo(joE, 'MENUNGGU').map(function (s) { return s.id; }), keputusan: 'REVISI', catatan: 'Lampirkan foto tekanan silinder & tanggal hidrostatik pada kedua unit EEBD.' }, DIR);

    waktu(d(-2), '08:20');
    var joB = buatJo(K.BS, ['APAR', 'SCBA'], ['USR-BUDI'], hariIni, { catatan: 'Kapal sandar di Pelabuhan Batulicin, akses dermaga 2.' });
    waktu(d(0), '10:00');
    inspeksi(joB, [unit('APAR', 'LULUS', { bahan: [{ bahan_id: bh.dp, jumlah: 4 }] }), unit('APAR'), unit('SCBA', 'LULUS', { bahan: [{ bahan_id: bh.valve, jumlah: 14 }] })], BUDI);

    waktu(d(-1), '15:00');
    buatJo(K.MS, ['EEBD', 'APAR'], ['USR-ANDI'], d(1), { lokasi: 'Dermaga Kotabaru' });
    buatJo(K.BG, ['ILR'], ['USR-BUDI', 'USR-ANDI'], d(3));

    waktu(d(-1), '16:30');
    var qt2 = P('penawaran.simpan', { data: { kapal_id: K.BS, tanggal: d(-1), catatan: 'Penawaran servis APAR & SCBA', item: [{ deskripsi: 'Isi ulang & servis APAR Dry Powder 9 kg', jenis_kode: 'APAR', satuan: 'Unit', qty: 12, harga: 300000, hpp: 0 }, { deskripsi: 'Servis SCBA Set + uji kebocoran', jenis_kode: 'SCBA', satuan: 'Set', qty: 4, harga: 950000, hpp: 150000 }], bahan_estimasi: [{ bahan_id: bh.dp, jumlah: 36 }, { bahan_id: bh.oring, jumlah: 8 }], biaya_lain: 500000, diskon: 250000 } }, ADM);
    P('keu.status', { id: qt2.id, status: 'TERKIRIM' }, ADM);
    P('penawaran.simpan', { data: { kapal_id: K.MS, tanggal: d(0), catatan: 'Draf: perpanjangan sertifikat EEBD', item: [{ deskripsi: 'Servis EEBD 15 menit', jenis_kode: 'EEBD', satuan: 'Unit', qty: 3, harga: 650000, hpp: 0 }] } }, ADM);

    waktu(d(-1), '11:00');
    var instansi = (STORE.Instansi.rows || [])[0];
    P('surat.simpan', { data: { jenis: 'PERMOHONAN', instansi_id: instansi.id, kapal_id: K.BJ, jo_id: joA.id, perihal: 'Permohonan Pemeriksaan Liferaft & HRU KM Bahari Jaya', isi: 'Dengan hormat,\n\nBersama ini kami mengajukan permohonan kehadiran surveyor untuk menyaksikan pemeriksaan tahunan 2 (dua) unit Inflatable Liferaft dan 2 (dua) unit Hydrostatic Release Unit milik KM Bahari Jaya di workshop kami.\n\nDemikian permohonan ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.', lampiran: '1 (satu) berkas' } }, ADM);

    // arsip sertifikat lama yang diunggah (berkas PDF kecil contoh)
    waktu(tgl(Math.max(1, B - 2), 4), '13:00');
    var pdf = BERKAS_ENV.simpan({ nama: 'Sertifikat lama ILR MV Sinar Laut.pdf', mime: 'application/pdf', data: btoa('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF') });
    P('arsip.simpan', { data: { file: pdf, nomor_sertifikat: '045/CERT-ILR/II/' + (Y - 1), kapal_id: K.SL, jenis_kode: 'ILR', nomor_seri: 'VIK-' + (Y - 4) + '-7712', tanggal_sertifikat: (Y - 1) + '-02-14', catatan: 'Arsip sebelum aplikasi digunakan' } }, ADM);

    P('laporan.templateSimpan', { data: { nama: 'Rekap sertifikat terbit per jenis', sumber: 'sertifikat', konfigurasi: { sumber: 'sertifikat', dari: Y + '-01-01', sampai: hariIni, kelompok: 'jenis_kode', urut: 'tanggal_terbit', arah: 'asc', kertas: 'F4', orientasi: 'LANSKAP', kop: true } } }, DIR);
    waktu(null);
    flush(); simpanSekarang();
  }

  /* ---------------------------------------------------------------- muat skrip logika */
  function muatSkrip(daftar) {
    var v = encodeURIComponent(w.VERSI_APP || '1');
    return daftar.reduce(function (p, n) {
      return p.then(function () {
        return new Promise(function (ok, gagal) {
          var s = document.createElement('script'); s.src = 'js/logika/' + n + '.js?v=' + v; s.async = false;
          s.onload = ok; s.onerror = function () { gagal(new Error('Gagal memuat js/logika/' + n + '.js')); };
          document.head.appendChild(s);
        });
      });
    }, Promise.resolve());
  }

  var Demo = w.Demo = {
    siap: null,
    muat: function () {
      if (this.siap) return this.siap;
      this.siap = muatSkrip(SKRIP).then(function () {
        pasangEnv();
        if (!pulihkan()) {
          var s = document.querySelector('.splash small'); if (s) s.textContent = 'Menyiapkan data contoh di perangkat ini…';
          try { isiContoh(); } catch (e) { console.error(e); STORE = {}; throw new Error('Data contoh gagal disiapkan: ' + e.message); }
        }
      });
      return this.siap;
    },
    kirim: function (req) {
      var self = this, p = req.payload || {};
      var siapkan = (req.action === 'berkas.unggah' && /^image\//.test(p.mime) && p.data) ? kecilkan(String(p.data).replace(/^data:[^,]+,/, ''), p.mime, 900).then(function (b) { p.data = b; p.mime = 'image/jpeg'; }) : Promise.resolve();
      return this.muat().then(function () { return siapkan; }).then(function () { return U.jeda(80 + Math.round(Math.random() * 60)); }).then(function () { return doPost(req); });
    },
    reset: function () { try { localStorage.removeItem(K_DB); localStorage.removeItem(K_BERKAS); localStorage.removeItem('njm_sesi'); sessionStorage.clear(); } catch (e) { } location.hash = ''; location.reload(); }
  };
})(window);
