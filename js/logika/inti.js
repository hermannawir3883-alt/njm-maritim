/* SALINAN OTOMATIS dari backend/Logika_Inti.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Inti.gs — inti logika bisnis (murni). Registry aksi CC.A, RBAC,
 * login, boot, audit, penomoran, formulir dinamis & kolom kustom.
 * Hanya memakai CC.env (adaptor): db, now, uuid, lock, token, berkas, dok.
 * Berkas yang sama dipakai server GAS dan mode demo di peramban.
 * ========================================================================== */
var CC = CC || {};
CC.A = CC.A || {};

CC.R = {
  SEMUA: ['SUPERADMIN', 'DIREKTUR', 'TEKNISI', 'ADMIN'],
  KANTOR: ['SUPERADMIN', 'DIREKTUR', 'ADMIN'],
  QC: ['SUPERADMIN', 'DIREKTUR'],
  SA: ['SUPERADMIN'],
  LAPANGAN: ['SUPERADMIN', 'DIREKTUR', 'TEKNISI'],
  KEU: ['SUPERADMIN', 'ADMIN'],
  KEU_LIHAT: ['SUPERADMIN', 'DIREKTUR', 'ADMIN']
};

CC.MENU = [
  { id: 'dasbor', label: 'Dasbor', ikon: 'dashboard', peran: CC.R.SEMUA },
  { id: 'master', label: 'Data Master', ikon: 'database', peran: CC.R.SEMUA },
  { id: 'job', label: 'Job Order & Inspeksi', ikon: 'clipboard', peran: CC.R.SEMUA },
  { id: 'review', label: 'Review & Approval', ikon: 'checklist', peran: CC.R.QC },
  { id: 'cetak', label: 'Penomoran & Cetak', ikon: 'printer', peran: CC.R.KANTOR },
  { id: 'arsip', label: 'Arsip Sertifikat', ikon: 'badge-check', peran: CC.R.KANTOR },
  { id: 'stok', label: 'Stok Workshop', ikon: 'archive', peran: CC.R.SEMUA },
  { id: 'keuangan', label: 'Penawaran & Keuangan', ikon: 'receipt', peran: CC.R.KEU_LIHAT },
  { id: 'laporan', label: 'Laporan', ikon: 'chart', peran: CC.R.KANTOR },
  { id: 'form', label: 'Pengaturan Form', ikon: 'sliders', peran: CC.R.SA },
  { id: 'aplikasi', label: 'Pengaturan Aplikasi', ikon: 'settings', peran: CC.R.SA },
  { id: 'pengguna', label: 'Pengguna', ikon: 'users', peran: CC.R.SA }
];

CC.STATUS_JO = { DRAFT: 'Draft', INSPEKSI: 'Inspeksi', MENUNGGU_REVIEW: 'Menunggu Review', REVISI: 'Revisi', DISETUJUI: 'Disetujui', TERBIT: 'Terbit', BATAL: 'Dibatalkan' };

/* ---------------------------------------------------------------- registry */
CC.daftar = function (nama, def) { CC.A[nama] = def; };
CC.galat = function (code, message, fields) { var e = new Error(message); e.code = code; if (fields) e.fields = fields; return e; };
CC.tolak = function (pesan) { return CC.galat('FORBIDDEN', pesan || 'Anda tidak memiliki akses untuk tindakan ini.'); };
CC.boleh = function (u, peran) { return !!u && (u.peran === 'SUPERADMIN' || (peran || []).indexOf(u.peran) >= 0); };

CC.handle = function (req) {
  var a = CC.A[req.action];
  if (!a) return { ok: false, error: { code: 'VALIDATION', message: 'Aksi tidak dikenal: ' + req.action } };
  var ctx = { p: req.payload || {}, sesi: {}, action: req.action };
  try {
    if (!a.publik) {
      var u = CC.pengguna(req.token, ctx.sesi);
      if (!u) return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi Anda berakhir. Silakan masuk kembali.' } };
      if (a.roles && !CC.boleh(u, a.roles)) return { ok: false, error: { code: 'FORBIDDEN', message: 'Peran Anda tidak memiliki akses ke fitur ini.' } };
      ctx.u = u;
    }
    var jalan = function () { return a.fn(ctx, ctx.p); };
    var data = (a.tulis && a.kunci !== false) ? CC.env.lock(jalan) : jalan();
    var res = { ok: true, data: data === undefined ? null : data };
    if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
    return res;
  } catch (e) {
    if (!e.code) { try { console.error('GALAT ' + req.action + ': ' + (e.stack || e.message)); } catch (x) { } }
    return { ok: false, error: { code: e.code || 'SERVER', message: e.message || String(e), fields: e.fields || null } };
  }
};

/* ---------------------------------------------------------------- utilitas */
CC.db = function () { return CC.env.db; };
CC.id = function (awalan) { return (awalan ? awalan + '-' : '') + CC.env.uuid().replace(/-/g, '').slice(0, 10); };
CC.sekarang = function () { return CC.env.format(CC.env.now(), 'yyyy-MM-dd HH:mm'); };
CC.hariIni = function () { return CC.env.format(CC.env.now(), 'yyyy-MM-dd'); };
CC.kosong = function (v) { return v === undefined || v === null || String(v).trim() === '' || (Array.isArray(v) && !v.length); };
CC.teks = function (v, maks) { v = v === undefined || v === null ? '' : String(v).trim(); return maks ? v.slice(0, maks) : v; };
CC.aktif = function (r) { return r && r.aktif !== 'N' && r.aktif !== false; };
CC.peta = function (rows, kunci) { var m = {}; (rows || []).forEach(function (r) { m[r[kunci || 'id']] = r; }); return m; };
CC.wajib = function (p, daftar) {
  var f = {};
  daftar.forEach(function (k) { var kode = Array.isArray(k) ? k[0] : k, label = Array.isArray(k) ? k[1] : k; if (CC.kosong(p[kode])) f[kode] = label + ' wajib diisi.'; });
  if (Object.keys(f).length) throw CC.galat('VALIDATION', 'Lengkapi isian yang ditandai.', f);
};
CC.set = function (k) { return CC.peta(CC.db().all('Pengaturan'))[k]; };
CC.p = function (k, def) { var r = CC.db().get('Pengaturan', k); return r && r.nilai !== '' && r.nilai !== undefined ? String(r.nilai) : (def === undefined ? '' : def); };
CC.inisial = function (nama) { return String(nama || '?').split(/\s+/).filter(String).slice(0, 2).map(function (s) { return s.charAt(0).toUpperCase(); }).join('') || '?'; };

CC.audit = function (ctx, aksi, objek, idObjek, ringkas, data) {
  var u = (ctx && ctx.u) || {};
  CC.db().append('Log_Audit', [{
    id: CC.id('LOG'), waktu: CC.sekarang(), email: u.email || 'sistem', peran: u.peran || '', aksi: aksi, objek: objek,
    id_objek: idObjek || '', ringkas: CC.teks(ringkas, 300), data: data ? JSON.stringify(CC.redaksi(data)).slice(0, 4000) : ''
  }]);
};
CC.POLA_RAHASIA = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|data_b64|base64)/i;
CC.redaksi = function (o, d) {
  d = d || 0;
  if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.slice(0, 50).map(function (x) { return CC.redaksi(x, d + 1); });
  var out = {}; Object.keys(o).forEach(function (k) { out[k] = CC.POLA_RAHASIA.test(k) ? '[DISAMARKAN]' : CC.redaksi(o[k], d + 1); }); return out;
};

/* Penomoran berurutan — dipanggil hanya di dalam kunci (aksi tulis). */
CC.nomorBaru = function (kode, tanggal, namaBaru, formatBaru) {
  var db = CC.db(), r = db.get('Penomoran', kode), tgl = BS.keTanggal(tanggal || CC.hariIni()), thn = tgl.getFullYear(), bln = tgl.getMonth() + 1;
  if (!r) { r = { id: kode, nama: namaBaru || kode, format: formatBaru || '{NO:3}/' + kode + '/{ROMAWI}/{TAHUN}', reset: 'TAHUNAN', tahun: thn, bulan: bln, urut: 0 }; db.insert('Penomoran', [r]); r = db.get('Penomoran', kode); }
  var urut = Number(r.urut) || 0;
  if ((r.reset === 'TAHUNAN' && Number(r.tahun) !== thn) || (r.reset === 'BULANAN' && (Number(r.tahun) !== thn || Number(r.bulan) !== bln))) urut = 0;
  urut++;
  db.update('Penomoran', kode, { urut: urut, tahun: thn, bulan: bln, diperbarui: CC.sekarang() });
  return BS.formatNomor(r.format, { no: urut, kode: kode, tanggal: BS.iso(tgl), stasiun: CC.p('KODE_STASIUN') });
};
CC.contohNomor = function (r) { return BS.formatNomor(r.format, { no: (Number(r.urut) || 0) + 1, kode: r.id, tanggal: CC.hariIni(), stasiun: CC.p('KODE_STASIUN') }); };

CC.polaTanggal = function (jenisKode) {
  var db = CC.db(), d = db.get('Format_Tanggal', 'DEFAULT') || {}, j = (jenisKode && db.get('Format_Tanggal', jenisKode)) || {};
  return { terbit: j.pola_terbit || d.pola_terbit || BS.POLA_BAWAAN.terbit, produksi: j.pola_produksi || d.pola_produksi || BS.POLA_BAWAAN.produksi };
};

/* ------------------------------------------------- formulir dinamis & kustom */
CC.semuaForm = function () {
  var db = CC.db(), pil = {}, out = {};
  db.all('Form_Pilihan').forEach(function (p) { if (!CC.aktif(p)) return; (pil[p.kolom_id] = pil[p.kolom_id] || []).push({ nilai: String(p.nilai), label: String(p.label || p.nilai), urutan: Number(p.urutan) || 0, id: p.id }); });
  db.all('Form_Definisi').forEach(function (f) { out[f.id] = { kode: f.id, nama: f.nama, jenis: f.jenis, entitas: f.entitas, kolom: [] }; });
  db.all('Form_Kolom').forEach(function (k) {
    var f = out[k.form_kode]; if (!f) return;
    f.kolom.push({ id: k.id, kode: k.kode, label: k.label, tipe: k.tipe, wajib: k.wajib === 'Y', urutan: Number(k.urutan) || 0, bawaan: k.bawaan || '', aktif: k.aktif !== 'N', sumber: k.sumber || 'KUSTOM', bantuan: k.bantuan || '', terkunci: k.terkunci === 'Y', pilihan: (pil[k.id] || []).sort(function (a, b) { return a.urutan - b.urutan; }) });
  });
  Object.keys(out).forEach(function (k) { out[k].kolom.sort(function (a, b) { return a.urutan - b.urutan; }); });
  return out;
};
CC.form = function (kode) { var f = CC.semuaForm()[kode]; if (!f) throw CC.galat('VALIDATION', 'Formulir ' + kode + ' tidak ditemukan.'); return f; };

CC.normalNilai = function (k, v) {
  if (v === undefined || v === null) return '';
  switch (k.tipe) {
    case 'angka': return v === '' ? '' : BS.angka(v);
    case 'ya_tidak': return v === true || v === 'Y' || v === 'Ya' || v === 'true' ? 'Y' : (v === '' ? '' : 'N');
    case 'pilihan_ganda': case 'relasi_jenis': case 'relasi_teknisi': return Array.isArray(v) ? v.map(String) : BS.csv(v);
    case 'unggah_file': return Array.isArray(v) ? v.slice(0, 12).map(function (f) { return { id: String(f.id || ''), nama: CC.teks(f.nama, 120), url: CC.teks(f.url, 300), mime: CC.teks(f.mime, 80) }; }) : BS.json(v, []);
    case 'tanggal': return BS.iso(v) || '';
    case 'bulan_tahun': return BS.isoBulan(v) || '';
    default: return CC.teks(v, k.tipe === 'teks_panjang' ? 4000 : 400);
  }
};
/* Pisahkan isian formulir menjadi kolom tabel utama dan kolom kustom, sekaligus validasi wajib. */
CC.pisahIsian = function (formKode, data, kolomTabel, opsi) {
  opsi = opsi || {};
  var f = CC.form(formKode), utama = {}, kustom = {}, galat = {};
  f.kolom.forEach(function (k) {
    var ada = Object.prototype.hasOwnProperty.call(data, k.kode), v = ada ? CC.normalNilai(k, data[k.kode]) : undefined;
    if (k.aktif && k.wajib && !opsi.tanpaWajib && CC.kosong(ada ? v : (opsi.lama || {})[k.kode])) galat[k.kode] = k.label + ' wajib diisi.';
    if (!ada) return;
    if (k.tipe === 'angka' && data[k.kode] !== '' && data[k.kode] !== null && !isFinite(Number(String(data[k.kode]).replace(/[^\d.,-]/g, '').replace(',', '.')))) galat[k.kode] = k.label + ' harus berupa angka.';
    if (kolomTabel.indexOf(k.kode) >= 0) utama[k.kode] = Array.isArray(v) && k.tipe !== 'unggah_file' ? v.join(',') : v;
    else kustom[k.kode] = v;
  });
  if (Object.keys(galat).length) throw CC.galat('VALIDATION', opsi.label ? opsi.label + ': lengkapi isian yang ditandai.' : 'Lengkapi isian yang ditandai.', galat);
  return { utama: utama, kustom: kustom };
};
CC.kustomAmbil = function (entitas, idData) { var r = CC.db().get('Nilai_Kustom', entitas + ':' + idData); return r ? BS.json(r.data, {}) : {}; };
CC.kustomSimpan = function (entitas, idData, obj) {
  var db = CC.db(), id = entitas + ':' + idData, r = db.get('Nilai_Kustom', id);
  if (!obj || !Object.keys(obj).length) return;
  var gabung = r ? Object.assign(BS.json(r.data, {}), obj) : obj;
  if (r) db.update('Nilai_Kustom', id, { data: JSON.stringify(gabung), diperbarui: CC.sekarang() });
  else db.insert('Nilai_Kustom', [{ id: id, entitas: entitas, id_data: idData, data: JSON.stringify(gabung), diperbarui: CC.sekarang() }]);
};
/* Lampirkan nilai kustom ke baris (disalin, tidak mengubah tabel di memori) */
CC.gabungKustom = function (entitas, rows) {
  var m = {};
  CC.db().all('Nilai_Kustom').forEach(function (r) { if (r.entitas === entitas) m[r.id_data] = r.data; });
  return rows.map(function (r) { var o = Object.assign({}, r), k = m[r.id]; if (k) { var d = BS.json(k, {}); Object.keys(d).forEach(function (x) { if (!(x in o)) o[x] = d[x]; }); } return o; });
};
CC.kolomTabel = function (entitas) { return CC.SKEMA[entitas] || (entitas.indexOf('Katalog_') === 0 ? CC.KOLOM_KATALOG : (CC.env.db.kolom ? CC.env.db.kolom(entitas) : [])); };

/* ---------------------------------------------------------------- pengguna */
CC.DARURAT = { id: 'darurat', email: 'darurat', nama: 'Akses Darurat', peran: 'SUPERADMIN', jabatan: 'Superadmin', darurat: true };
CC.pengguna = function (token, sesi) {
  var t = CC.env.verifikasi(token, sesi);
  if (!t) return null;
  if (t.d) return Object.assign({}, CC.DARURAT);
  var u = CC.db().get('Pengguna', t.u);
  if (!u || !CC.aktif(u)) return null;
  return { id: u.id, email: u.email, nama: u.nama, peran: u.peran, jabatan: u.jabatan || CC.PERAN[u.peran] || u.peran };
};
CC.daftarTeknisi = function () { return CC.db().all('Pengguna').filter(function (u) { return CC.aktif(u) && (u.peran === 'TEKNISI' || u.peran === 'DIREKTUR'); }).map(function (u) { return { id: u.id, nama: u.nama, email: u.email, peran: u.peran }; }); };
CC.emailPeran = function (peran) { return CC.db().all('Pengguna').filter(function (u) { return CC.aktif(u) && peran.indexOf(u.peran) >= 0 && /@/.test(u.email); }).map(function (u) { return u.email; }); };
CC.antreEmail = function (tujuan, subjek, pesan) {
  (tujuan || []).filter(String).forEach(function (t) {
    CC.db().insert('Antrean_Notif', [{ id: CC.id('NTF'), kanal: 'EMAIL', tujuan: t, subjek: CC.teks(subjek, 200), pesan: CC.teks(pesan, 4000), status: 'ANTRI', dibuat: CC.sekarang(), percobaan: 0 }]);
    if (CC.env.antreBaru) CC.env.antreBaru();
  });
};

/* ---------------------------------------------------------------- branding */
CC.SETTING_PUBLIK = ['NAMA_PERUSAHAAN', 'NAMA_SINGKAT', 'CABANG', 'KODE_STASIUN', 'TAGLINE', 'ALAMAT', 'TELEPON', 'EMAIL', 'PENANDATANGAN', 'JABATAN_TTD', 'LOGO_ID', 'KOP_ID', 'TTD_ID', 'APP_URL', 'PPN_PERSEN', 'JATUH_TEMPO_HARI', 'TEKS_SERTIFIKAT'];
CC.branding = function () { var o = {}; CC.SETTING_PUBLIK.forEach(function (k) { o[k] = CC.p(k); }); return o; };
CC.jenisAlat = function (semua) {
  return CC.db().all('Jenis_Alat').filter(function (j) { return semua || CC.aktif(j); }).sort(function (a, b) { return (Number(a.urutan) || 0) - (Number(b.urutan) || 0); })
    .map(function (j) { return { kode: j.id, nama: j.nama, nama_en: j.nama_en || j.nama, kategori: j.kategori, level_terbit: j.level_terbit, kode_sertifikat: j.kode_sertifikat, standar: j.standar, ikon: j.ikon, warna: j.warna, urutan: Number(j.urutan) || 0, aktif: CC.aktif(j) }; });
};

/* ---------------------------------------------------------------- badge */
CC.hitungBadge = function (u) {
  var db = CC.db(), b = { review: 0, revisi: 0, stokMenipis: 0, stokMinus: 0, jatuhTempo: 0, tugas: 0 }, hari = CC.hariIni(), batas = BS.tambahHari(hari, 30);
  if (CC.boleh(u, CC.R.QC)) b.review = db.all('Sertifikat').filter(function (s) { return s.status === 'MENUNGGU'; }).length;
  if (CC.boleh(u, CC.R.QC)) b.stokMinus = db.all('Bahan_Terpakai').filter(function (r) { return r.status === 'AKTIF' && r.minus === 'MENUNGGU'; }).length;
  var jo = db.all('Job_Order').filter(function (j) { return ['BATAL', 'TERBIT'].indexOf(j.status) < 0; });
  if (u.peran === 'TEKNISI') jo = jo.filter(function (j) { return BS.csv(j.teknisi).indexOf(u.id) >= 0; });
  b.tugas = jo.filter(function (j) { return ['DRAFT', 'INSPEKSI', 'REVISI'].indexOf(j.status) >= 0; }).length;
  b.revisi = jo.filter(function (j) { return j.status === 'REVISI'; }).length;
  if (u.peran !== 'TEKNISI') {
    b.jatuhTempo = db.all('Sertifikat').filter(function (s) { return s.status === 'TERBIT' && s.tanggal_berikut >= hari && s.tanggal_berikut <= batas; }).length;
    var st = CC.stokSemua(); b.stokMenipis = db.all('Bahan').filter(function (x) { return CC.aktif(x) && (st[x.id] ? st[x.id].sisa : 0) < (Number(x.stok_minimum) || 0); }).length;
  }
  b.total = b.review + b.stokMinus + (u.peran === 'TEKNISI' ? b.revisi : b.stokMenipis + b.jatuhTempo);
  return b;
};

/* Stok per bahan: masuk − terpakai aktif, harga rata-rata tertimbang */
CC.stokSemua = function () {
  var db = CC.db(), m = {};
  function e(id) { return m[id] = m[id] || { masuk: 0, keluar: 0, sisa: 0, nilai: 0, hargaRata: 0, masukTerakhir: '' }; }
  db.all('Bahan_Masuk').forEach(function (r) { var x = e(r.bahan_id), q = BS.angka(r.jumlah); x.masuk += q; x.nilai += q * BS.angka(r.harga_beli); if (r.tanggal > x.masukTerakhir) x.masukTerakhir = r.tanggal; });
  db.all('Bahan_Terpakai').forEach(function (r) { if (r.status === 'AKTIF') e(r.bahan_id).keluar += BS.angka(r.jumlah); });
  Object.keys(m).forEach(function (k) { var x = m[k]; x.sisa = Math.round((x.masuk - x.keluar) * 1000) / 1000; x.hargaRata = x.masuk ? x.nilai / x.masuk : 0; });
  return m;
};

/* ---------------------------------------------------------------- aksi sistem */
CC.daftar('sistem.ping', { publik: true, fn: function () { return { versi: CC.VERSI || '1.0.0', waktu: CC.sekarang() }; } });

CC.daftar('auth.config', {
  publik: true, fn: function () {
    return { googleClientId: CC.env.prop('GOOGLE_CLIENT_ID') || '', nama: CC.p('NAMA_PERUSAHAAN', 'PT. Nurandipa Jasa Maritim'), singkat: CC.p('NAMA_SINGKAT', 'NJM Marine'), cabang: CC.p('CABANG', 'Tanah Bumbu'), logo: CC.p('LOGO_ID'), demo: !!CC.env.demo };
  }
});

CC.daftar('auth.google', {
  publik: true, tulis: true, kunci: false, fn: function (ctx, p) {
    var g = CC.env.verifikasiGoogle(p.credential);           // panggilan ke Google di luar kunci
    var email = String(g.email || '').toLowerCase().trim();
    return CC.env.lock(function () {
      var db = CC.db(), u = db.all('Pengguna').filter(function (x) { return String(x.email).toLowerCase().trim() === email; })[0];
      if (!u) throw CC.galat('FORBIDDEN', 'Email ' + email + ' belum terdaftar. Minta Superadmin menambahkan Anda di menu Pengguna.');
      if (!CC.aktif(u)) throw CC.galat('FORBIDDEN', 'Akun ' + email + ' dinonaktifkan. Hubungi Superadmin.');
      var patch = { login_terakhir: CC.sekarang() }; if (!u.nama && g.nama) patch.nama = g.nama;
      db.update('Pengguna', u.id, patch);
      ctx.u = { id: u.id, email: u.email, peran: u.peran };
      CC.audit(ctx, 'LOGIN', 'Pengguna', u.id, 'Masuk dengan Google');
      return { token: CC.env.terbitkanToken({ u: u.id }), me: { id: u.id, nama: u.nama || g.nama, email: u.email, peran: u.peran } };
    });
  }
});

CC.daftar('auth.darurat', {
  publik: true, tulis: true, kunci: false, fn: function (ctx, p) {
    CC.env.cekDarurat(String(p.username || ''), String(p.sandi || ''));   // melempar galat bila salah / terkunci
    ctx.u = CC.DARURAT;
    CC.env.lock(function () { CC.audit(ctx, 'LOGIN_DARURAT', 'Sistem', 'darurat', 'Masuk dengan akses darurat'); });
    return { token: CC.env.terbitkanToken({ u: 'darurat', d: 1 }), me: { id: 'darurat', nama: CC.DARURAT.nama, email: 'darurat', peran: 'SUPERADMIN' } };
  }
});

CC.daftar('auth.boot', {
  roles: CC.R.SEMUA, fn: function (ctx) {
    var u = ctx.u;
    return {
      me: { id: u.id, email: u.email, nama: u.nama, peran: u.peran, peranLabel: CC.PERAN[u.peran] || u.peran, jabatan: u.jabatan || CC.PERAN[u.peran], darurat: !!u.darurat, inisial: CC.inisial(u.nama) },
      menu: CC.MENU.filter(function (m) { return CC.boleh(u, m.peran); }).map(function (m) { return { id: m.id, label: m.label, ikon: m.ikon }; }),
      badge: CC.hitungBadge(u),
      branding: CC.branding(),
      jenis: CC.jenisAlat(true),
      forms: CC.semuaForm(),
      pola: (function () { var o = {}; CC.db().all('Format_Tanggal').forEach(function (r) { o[r.id] = { terbit: r.pola_terbit, produksi: r.pola_produksi }; }); if (!o.DEFAULT) o.DEFAULT = { terbit: BS.POLA_BAWAAN.terbit, produksi: BS.POLA_BAWAAN.produksi }; return o; })(),
      teknisi: CC.daftarTeknisi(),
      lihatMargin: CC.boleh(u, CC.R.KEU_LIHAT),
      versi: CC.VERSI || '1.0.0', hariIni: CC.hariIni(), demo: !!CC.env.demo
    };
  }
});

CC.daftar('notif.inapp', { roles: CC.R.SEMUA, fn: function (ctx) { return CC.hitungBadge(ctx.u); } });
