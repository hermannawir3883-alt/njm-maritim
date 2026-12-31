/* SALINAN OTOMATIS dari backend/Logika_Stok.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Stok.gs — stok workshop: ringkasan, bahan masuk, bahan terpakai
 * (otomatis dari inspeksi), kartu stok, persetujuan stok minus.
 * Juga arsip sertifikat tervalidasi dan unggah berkas ke Google Drive.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.daftar('stok.ringkasan', {
  roles: CC.R.SEMUA, fn: function (ctx) {
    var db = CC.db(), st = CC.stokSemua(), harga = ctx.u.peran !== 'TEKNISI';
    var rows = db.all('Bahan').filter(CC.aktif).map(function (b) {
      var s = st[b.id] || { masuk: 0, keluar: 0, sisa: 0, hargaRata: 0 }, min = Number(b.stok_minimum) || 0;
      var o = { id: b.id, kode: b.kode, nama: b.nama, satuan: b.satuan, kategori: b.kategori, stok_minimum: min, masuk: s.masuk, keluar: s.keluar, sisa: s.sisa, status: s.sisa <= 0 ? 'HABIS' : (s.sisa < min ? 'MENIPIS' : 'NORMAL'), persen: min ? Math.min(100, Math.round(s.sisa / (min * 2) * 100)) : (s.sisa > 0 ? 100 : 0), masuk_terakhir: s.masukTerakhir || '' };
      if (harga) { o.harga_rata = Math.round(s.hargaRata); o.nilai = Math.round(s.sisa * s.hargaRata); }
      return o;
    });
    rows.sort(function (a, b) { var r = { HABIS: 0, MENIPIS: 1, NORMAL: 2 }; return r[a.status] - r[b.status] || String(a.nama).localeCompare(String(b.nama)); });
    return { baris: rows, menipis: rows.filter(function (r) { return r.status !== 'NORMAL'; }).length, nilaiTotal: harga ? rows.reduce(function (n, r) { return n + (r.nilai > 0 ? r.nilai : 0); }, 0) : null };
  }
});

CC.daftar('stok.masuk', {
  roles: CC.R.KEU, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {};
    CC.wajib(d, [['bahan_id', 'Bahan'], ['jumlah', 'Jumlah diterima']]);
    var b = db.get('Bahan', d.bahan_id); if (!b) throw CC.galat('VALIDATION', 'Bahan tidak ditemukan.', { bahan_id: 'Pilih bahan dari daftar.' });
    var q = BS.angka(d.jumlah); if (!(q > 0)) throw CC.galat('VALIDATION', 'Jumlah harus lebih dari 0.', { jumlah: 'Isi angka lebih dari 0.' });
    var f = BS.json(d.file_nota, null), baris = { id: CC.id('BMS'), tanggal: BS.iso(d.tanggal) || CC.hariIni(), bahan_id: b.id, jumlah: q, harga_beli: BS.angka(d.harga_beli), supplier: CC.teks(d.supplier, 120), nomor_nota: CC.teks(d.nomor_nota, 60), file_nota: f ? JSON.stringify(f) : '', pencatat: ctx.u.nama, catatan: CC.teks(d.catatan, 500), dibuat: CC.sekarang() };
    db.insert('Bahan_Masuk', [baris]);
    CC.audit(ctx, 'MASUK', 'Bahan_Masuk', baris.id, 'Bahan masuk ' + b.nama + ' ' + q + ' ' + (b.satuan || ''));
    var s = (CC.stokSemua()[b.id] || {}).sisa;
    return { id: baris.id, sisa: s };
  }
});

CC.filterTanggal = function (rows, p, kol) { kol = kol || 'tanggal'; return rows.filter(function (r) { var t = String(r[kol] || '').slice(0, 10); return (!p.dari || t >= p.dari) && (!p.sampai || t <= p.sampai); }); };

CC.daftar('stok.masukList', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), b = CC.peta(db.all('Bahan'));
    var rows = CC.filterTanggal(db.all('Bahan_Masuk'), p).map(function (r) { var x = b[r.bahan_id] || {}; return Object.assign({}, r, { bahan: x.nama || '-', satuan: x.satuan || '', file_nota: BS.json(r.file_nota, null), total: BS.angka(r.jumlah) * BS.angka(r.harga_beli) }); });
    rows.sort(function (a, c) { return String(c.tanggal + c.dibuat).localeCompare(String(a.tanggal + a.dibuat)); });
    return { baris: rows.slice(0, 1000) };
  }
});

CC.daftar('stok.terpakaiList', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), b = CC.peta(db.all('Bahan')), jo = CC.peta(db.all('Job_Order')), kp = CC.peta(db.all('Kapal')), nm = CC.namaPengguna(), du = CC.peta(db.all('Detail_Inspeksi'));
    var rows = CC.filterTanggal(db.all('Bahan_Terpakai'), p).filter(function (r) { return p.semua || r.status === 'AKTIF'; }).map(function (r) {
      var x = b[r.bahan_id] || {}, j = jo[r.jo_id] || {}, d = du[r.detail_id] || {};
      return { id: r.id, tanggal: r.tanggal, bahan: x.nama || '-', satuan: x.satuan || '', jumlah: BS.angka(r.jumlah), jo_id: r.jo_id, jo_nomor: j.nomor || '', kapal: (kp[j.kapal_id] || {}).nama || '', unit: [d.jenis_kode, d.nomor_seri].filter(Boolean).join(' · '), teknisi: nm[r.teknisi] || r.teknisi, status: r.status, minus: r.minus, minus_oleh: r.minus_oleh };
    });
    rows.sort(function (a, c) { return String(c.tanggal).localeCompare(String(a.tanggal)); });
    return { baris: rows.slice(0, 1000) };
  }
});

CC.daftar('stok.kartu', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), b = db.get('Bahan', p.bahan_id); if (!b) throw CC.galat('NOT_FOUND', 'Pilih bahan.');
    var jo = CC.peta(db.all('Job_Order')), mut = [];
    db.all('Bahan_Masuk').forEach(function (r) { if (r.bahan_id === b.id) mut.push({ tanggal: r.tanggal, urut: r.dibuat, ket: 'Masuk' + (r.supplier ? ' · ' + r.supplier : '') + (r.nomor_nota ? ' · Nota ' + r.nomor_nota : ''), masuk: BS.angka(r.jumlah), keluar: 0 }); });
    db.all('Bahan_Terpakai').forEach(function (r) {
      if (r.bahan_id !== b.id) return;
      var no = (jo[r.jo_id] || {}).nomor || '';
      mut.push({ tanggal: r.tanggal, urut: r.dibuat, ket: 'Terpakai ' + no, masuk: 0, keluar: BS.angka(r.jumlah) });
      if (r.status === 'DIBATALKAN') mut.push({ tanggal: r.dibatalkan_pada || r.tanggal, urut: (r.dibatalkan_pada || r.tanggal) + 'z', ket: 'Pembatalan pemakaian ' + no, masuk: BS.angka(r.jumlah), keluar: 0 });
    });
    mut.sort(function (x, y) { return String(x.tanggal + x.urut).localeCompare(String(y.tanggal + y.urut)); });
    var saldo = 0, awal = 0, out = [];
    mut.forEach(function (m) {
      saldo = Math.round((saldo + m.masuk - m.keluar) * 1000) / 1000;
      if (p.dari && m.tanggal < p.dari) { awal = saldo; return; }
      if (p.sampai && m.tanggal > p.sampai) return;
      out.push({ tanggal: m.tanggal, ket: m.ket, masuk: m.masuk, keluar: m.keluar, saldo: saldo });
    });
    return { bahan: { id: b.id, nama: b.nama, satuan: b.satuan, stok_minimum: b.stok_minimum }, saldoAwal: awal, baris: out, saldoAkhir: out.length ? out[out.length - 1].saldo : awal };
  }
});

CC.daftar('stok.minusList', {
  roles: CC.R.QC, fn: function (ctx) {
    var db = CC.db(), b = CC.peta(db.all('Bahan')), jo = CC.peta(db.all('Job_Order')), nm = CC.namaPengguna(), st = CC.stokSemua();
    return { baris: db.all('Bahan_Terpakai').filter(function (r) { return r.status === 'AKTIF' && r.minus === 'MENUNGGU'; }).map(function (r) {
      var x = b[r.bahan_id] || {}; return { id: r.id, tanggal: r.tanggal, bahan: x.nama, satuan: x.satuan, jumlah: BS.angka(r.jumlah), sisa: (st[r.bahan_id] || {}).sisa || 0, jo_id: r.jo_id, jo_nomor: (jo[r.jo_id] || {}).nomor || '', teknisi: nm[r.teknisi] || r.teknisi };
    }) };
  }
});

CC.daftar('stok.minusSetujui', {
  roles: CC.R.QC, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), n = 0;
    (p.ids || []).forEach(function (id) { var r = db.get('Bahan_Terpakai', id); if (r && r.minus === 'MENUNGGU' && r.status === 'AKTIF') { db.update('Bahan_Terpakai', id, { minus: 'DISETUJUI', minus_oleh: ctx.u.nama }); n++; } });
    CC.audit(ctx, 'SETUJUI_MINUS', 'Bahan_Terpakai', (p.ids || []).join(','), 'Setujui ' + n + ' pemakaian stok minus');
    return { jumlah: n };
  }
});

/* ---------------------------------------------------------------- arsip */
CC.daftar('arsip.list', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), kp = CC.peta(db.all('Kapal')), q = BS.normal(p.cari);
    var rows = CC.filterTanggal(db.all('Arsip_Upload'), p, 'tanggal_sertifikat').map(function (r) { return Object.assign({}, r, { kapal: (kp[r.kapal_id] || {}).nama || '-', sumber: 'UNGGAH' }); });
    if (p.sistem !== false) CC.filterTanggal(db.all('Sertifikat'), p, 'tanggal_terbit').forEach(function (s) {
      if (s.status !== 'TERBIT' && s.status !== 'DICABUT') return;
      rows.push({ id: s.id, nama_asli: (s.nomor || '') + '.pdf', jenis_berkas: 'application/pdf', nomor_sertifikat: s.nomor, kapal_id: s.kapal_id, kapal: (kp[s.kapal_id] || {}).nama || '-', jenis_kode: s.jenis_kode, nomor_seri: s.nomor_seri, tanggal_sertifikat: s.tanggal_terbit, tanggal_upload: s.tanggal_terbit, pengunggah: s.diterbitkan_oleh, status_validasi: s.status === 'DICABUT' ? 'DICABUT' : 'TERBIT_SISTEM', file_id: s.file_id, file_url: s.file_url, sumber: 'SISTEM' });
    });
    if (p.jenis) rows = rows.filter(function (r) { return r.jenis_kode === p.jenis; });
    if (p.kapal_id) rows = rows.filter(function (r) { return r.kapal_id === p.kapal_id; });
    if (p.sumber) rows = rows.filter(function (r) { return r.sumber === p.sumber; });
    if (q) rows = rows.filter(function (r) { return BS.normal([r.nomor_sertifikat, r.kapal, r.nomor_seri, r.nama_asli, r.jenis_kode].join(' ')).indexOf(q) >= 0; });
    rows.sort(function (a, b) { return String(b.tanggal_upload).localeCompare(String(a.tanggal_upload)); });
    return { baris: rows.slice(0, 600), total: rows.length };
  }
});

CC.daftar('arsip.simpan', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, f = d.file || {}, j = db.get('Jenis_Alat', d.jenis_kode);
    CC.wajib(d, [['nomor_sertifikat', 'Nomor sertifikat'], ['kapal_id', 'Kapal'], ['jenis_kode', 'Jenis alat'], ['tanggal_sertifikat', 'Tanggal sertifikat']]);
    if (!f.id) throw CC.galat('VALIDATION', 'Unggah berkas sertifikat terlebih dahulu.', { file: 'Berkas belum diunggah.' });
    if (!j) throw CC.galat('VALIDATION', 'Jenis alat tidak dikenal.');
    if (j.level_terbit === 'SERI' && CC.kosong(d.nomor_seri)) throw CC.galat('VALIDATION', 'Nomor seri wajib untuk ' + j.id + '.', { nomor_seri: 'Wajib untuk ' + j.id + '.' });
    if (!db.get('Kapal', d.kapal_id)) throw CC.galat('VALIDATION', 'Kapal tidak ditemukan.');
    var baris = { id: CC.id('ARS'), nama_asli: CC.teks(f.nama, 200), jenis_berkas: CC.teks(f.mime, 100), ukuran: Number(f.ukuran) || 0, nomor_sertifikat: CC.teks(d.nomor_sertifikat, 80), kapal_id: d.kapal_id, jenis_kode: d.jenis_kode, nomor_seri: CC.teks(d.nomor_seri, 60).toUpperCase(), tanggal_sertifikat: BS.iso(d.tanggal_sertifikat), tanggal_upload: CC.sekarang(), pengunggah: ctx.u.nama, status_validasi: 'TERVALIDASI', file_id: f.id, file_url: CC.teks(f.url, 300), catatan: CC.teks(d.catatan, 500) };
    db.insert('Arsip_Upload', [baris]);
    CC.audit(ctx, 'UNGGAH', 'Arsip_Upload', baris.id, 'Arsip ' + baris.nomor_sertifikat + ' (' + baris.nama_asli + ')');
    return { id: baris.id };
  }
});

/* ---------------------------------------------------------------- berkas Drive */
CC.FOLDER_BERKAS = { FOTO: 1, NOTA: 1, ARSIP: 1, TEMPLATE: 1, LOGO: 1 };
CC.MIME_BOLEH = /^(image\/(jpeg|png|webp|gif|heic)|application\/pdf|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|application\/msword|application\/vnd\.ms-excel)$/;
CC.cekBerkas = function (p, u) {
  if (!CC.FOLDER_BERKAS[p.folder]) throw CC.galat('VALIDATION', 'Folder tujuan tidak dikenal.');
  if (!CC.MIME_BOLEH.test(String(p.mime || ''))) throw CC.galat('VALIDATION', 'Jenis berkas tidak diizinkan. Gunakan PDF, DOCX, XLSX, JPG, atau PNG.');
  if ((Number(p.ukuran) || 0) > 15 * 1024 * 1024) throw CC.galat('VALIDATION', 'Ukuran berkas maksimal 15 MB.');
  if ((p.folder === 'ARSIP' || p.folder === 'TEMPLATE' || p.folder === 'LOGO' || p.folder === 'NOTA') && u.peran === 'TEKNISI') throw CC.tolak();
  if ((p.folder === 'TEMPLATE' || p.folder === 'LOGO') && u.peran !== 'SUPERADMIN') throw CC.tolak('Hanya Superadmin yang dapat mengunggah template dan logo.');
};
CC.daftar('berkas.unggah', { roles: CC.R.SEMUA, tulis: true, kunci: false, fn: function (ctx, p) { CC.cekBerkas(p, ctx.u); return CC.env.berkas.simpan({ nama: CC.teks(p.nama, 150), mime: p.mime, data: p.data, folder: p.folder, oleh: ctx.u.email }); } });
CC.daftar('berkas.mulai', { roles: CC.R.SEMUA, tulis: true, kunci: false, fn: function (ctx, p) { CC.cekBerkas(p, ctx.u); return CC.env.berkas.mulai({ nama: CC.teks(p.nama, 150), mime: p.mime, ukuran: p.ukuran, folder: p.folder, potong: p.potong }); } });
CC.daftar('berkas.potong', { roles: CC.R.SEMUA, tulis: true, kunci: false, fn: function (ctx, p) { return CC.env.berkas.potong({ uid: p.uid, ke: Number(p.ke) || 0, data: p.data }); } });
CC.daftar('berkas.selesai', { roles: CC.R.SEMUA, tulis: true, kunci: false, fn: function (ctx, p) { return CC.env.berkas.selesai({ uid: p.uid, oleh: ctx.u.email }); } });
CC.daftar('berkas.ambil', { roles: CC.R.SEMUA, fn: function (ctx, p) { return CC.env.berkas.ambil(String(p.id || '')); } });
});
