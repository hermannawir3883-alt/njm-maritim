/* SALINAN OTOMATIS dari backend/Logika_Pengaturan.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Pengaturan.gs — khusus Superadmin: pengaturan formulir (kolom &
 * dropdown dinamis), pengaturan aplikasi, rahasia (allowlist), penomoran,
 * format tanggal, template dokumen (doc engine), dan manajemen pengguna.
 * ========================================================================== */
var CC = CC || {};
(CC._modul = CC._modul || []).push(function () {

CC.TIPE_KUSTOM = ['teks', 'teks_panjang', 'angka', 'tanggal', 'bulan_tahun', 'dropdown', 'pilihan_ganda', 'ya_tidak', 'unggah_file'];

CC.daftar('form.semua', { roles: CC.R.SEMUA, fn: function () { return CC.semuaForm(); } });

CC.daftar('form.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), f = db.get('Form_Definisi', p.form_kode);
    if (!f) throw CC.galat('NOT_FOUND', 'Formulir tidak ditemukan.');
    var ada = {}, kodeAda = {}, tabel = CC.kolomTabel(f.entitas), log = [];
    db.all('Form_Kolom').forEach(function (k) { if (k.form_kode === f.id) { ada[k.id] = k; kodeAda[k.kode] = k.id; } });
    (p.kolom || []).forEach(function (x, i) {
      var label = CC.teks(x.label, 120); if (!label) throw CC.galat('VALIDATION', 'Label kolom ke-' + (i + 1) + ' wajib diisi.');
      var k = x.id ? ada[x.id] : null, idK;
      if (k) {
        idK = k.id;
        var patch = { label: label, urutan: Number(x.urutan) || i + 1, bantuan: CC.teks(x.bantuan, 200), bawaan: CC.teks(x.bawaan, 200), diperbarui: CC.sekarang() };
        if (k.terkunci !== 'Y') { patch.wajib = x.wajib ? 'Y' : 'N'; patch.aktif = x.aktif === false ? 'N' : 'Y'; }
        if (k.sumber === 'KUSTOM' && x.tipe && CC.TIPE_KUSTOM.indexOf(x.tipe) >= 0) patch.tipe = x.tipe;
        var ubah = Object.keys(patch).filter(function (c) { return c !== 'diperbarui' && String(k[c]) !== String(patch[c]); });
        if (ubah.length) { db.update('Form_Kolom', idK, patch); log.push(label + ' (' + ubah.join(', ') + ')'); }
      } else {
        var kode = String(x.kode || '').trim().toLowerCase();
        if (!/^[a-z][a-z0-9_]{1,40}$/.test(kode)) throw CC.galat('VALIDATION', 'Kode internal "' + kode + '" tidak valid. Gunakan huruf kecil, angka, dan garis bawah, diawali huruf.');
        if (kodeAda[kode] || tabel.indexOf(kode) >= 0) throw CC.galat('VALIDATION', 'Kode internal "' + kode + '" sudah dipakai.');
        if (CC.TIPE_KUSTOM.indexOf(x.tipe) < 0) throw CC.galat('VALIDATION', 'Tipe input tidak dikenal.');
        idK = f.id + '.' + kode; kodeAda[kode] = idK;
        db.insert('Form_Kolom', [{ id: idK, form_kode: f.id, kode: kode, label: label, tipe: x.tipe, wajib: x.wajib ? 'Y' : 'N', urutan: Number(x.urutan) || i + 1, bawaan: CC.teks(x.bawaan, 200), aktif: x.aktif === false ? 'N' : 'Y', sumber: 'KUSTOM', bantuan: CC.teks(x.bantuan, 200), terkunci: 'N', diperbarui: CC.sekarang() }]);
        k = db.get('Form_Kolom', idK); log.push('+' + label);
      }
      var tipe = (db.get('Form_Kolom', idK) || {}).tipe;
      if (Array.isArray(x.pilihan) && (tipe === 'dropdown' || tipe === 'pilihan_ganda')) CC.sinkronPilihan(idK, x.pilihan, k.terkunci === 'Y' && k.kode === 'hasil');
    });
    CC.audit(ctx, 'UBAH_FORM', 'Form_Kolom', f.id, 'Formulir ' + f.nama + ': ' + (log.join('; ') || 'urutan/pilihan'));
    return CC.semuaForm()[f.id];
  }
});
CC.sinkronPilihan = function (kolomId, daftar, wajibLulus) {
  var db = CC.db(), ada = {};
  db.all('Form_Pilihan').forEach(function (o) { if (o.kolom_id === kolomId) ada[String(o.nilai)] = o; });
  var dipakai = {};
  daftar.forEach(function (o, i) {
    var label = CC.teks(o.label || o.nilai, 120), nilai = CC.teks(o.nilai || o.label, 120); if (!nilai) return;
    if (dipakai[nilai]) return; dipakai[nilai] = 1;
    if (ada[nilai]) db.update('Form_Pilihan', ada[nilai].id, { label: label, urutan: i + 1, aktif: 'Y' });
    else db.insert('Form_Pilihan', [{ id: kolomId + ':' + CC.env.uuid().slice(0, 6), kolom_id: kolomId, nilai: nilai, label: label, urutan: i + 1, aktif: 'Y' }]);
  });
  Object.keys(ada).forEach(function (n) { if (!dipakai[n] && !(wajibLulus && n === 'LULUS')) db.update('Form_Pilihan', ada[n].id, { aktif: 'N' }); });
  if (wajibLulus && !dipakai.LULUS && ada.LULUS) db.update('Form_Pilihan', ada.LULUS.id, { aktif: 'Y' });
};

CC.KUNCI_PENGATURAN = function () { return CC.SEED.pengaturan.map(function (x) { return x[0]; }); };

CC.daftar('app.ambil', {
  roles: CC.R.SA, fn: function () {
    var db = CC.db(), cid = CC.env.prop('GOOGLE_CLIENT_ID');
    return {
      pengaturan: db.all('Pengaturan'),
      rahasia: { GOOGLE_CLIENT_ID: { ada: !!cid, nilai: cid || '' } },
      penomoran: db.all('Penomoran').map(function (r) { return Object.assign({}, r, { contoh: CC.contohNomor(r) }); }),
      tanggal: db.all('Format_Tanggal'),
      jenis: CC.jenisAlat(true),
      template: db.all('DE_Template').map(function (t) { return Object.assign({}, t, { bidang: BS.json(t.bidang, []) }); }),
      sistem: CC.env.infoSistem ? CC.env.infoSistem() : {}
    };
  }
});

CC.daftar('app.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), boleh = CC.KUNCI_PENGATURAN(), ubah = [];
    Object.keys(p.pengaturan || {}).forEach(function (k) {
      if (boleh.indexOf(k) < 0) return;
      var v = CC.teks(p.pengaturan[k], 2000);
      if (k === 'APP_URL' && v && !/^https:\/\/[^\s]+$/.test(v)) throw CC.galat('VALIDATION', 'Alamat aplikasi harus diawali https://', { APP_URL: 'Contoh: https://username.github.io/njm-maritim' });
      if (/^NOTIF_/.test(k)) v = v === 'Y' || v === 'true' ? 'Y' : 'N';
      var r = db.get('Pengaturan', k);
      if (r) { if (String(r.nilai) !== v) { db.update('Pengaturan', k, { nilai: v }); ubah.push(k); } }
      else { db.insert('Pengaturan', [{ id: k, nilai: v, keterangan: '' }]); ubah.push(k); }
    });
    CC.audit(ctx, 'UBAH_PENGATURAN', 'Pengaturan', '', 'Ubah pengaturan: ' + (ubah.join(', ') || '-'));
    return { diubah: ubah, branding: CC.branding() };
  }
});

CC.RAHASIA_DASBOR = ['GOOGLE_CLIENT_ID'];
CC.daftar('app.rahasia', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var ubah = [];
    Object.keys(p.rahasia || {}).forEach(function (k) {
      if (CC.RAHASIA_DASBOR.indexOf(k) < 0) throw CC.galat('FORBIDDEN', 'Kunci ' + k + ' tidak boleh diubah dari dasbor.');
      var v = String(p.rahasia[k] || '').trim();
      if (!v) return;
      if (v === '__HAPUS__') { CC.env.setProp(k, ''); ubah.push(k + ' (dihapus)'); return; }
      if (k === 'GOOGLE_CLIENT_ID' && !/\.apps\.googleusercontent\.com$/.test(v)) throw CC.galat('VALIDATION', 'Client ID harus berakhiran .apps.googleusercontent.com', { GOOGLE_CLIENT_ID: 'Format Client ID tidak valid.' });
      CC.env.setProp(k, v); ubah.push(k);
    });
    CC.audit(ctx, 'UBAH_RAHASIA', 'ScriptProperties', '', 'Perbarui: ' + (ubah.join(', ') || '-'));
    return { diubah: ubah };
  }
});

CC.daftar('penomoran.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = String(d.id || '').toUpperCase().trim();
    if (!/^[A-Z0-9-]{2,20}$/.test(id)) throw CC.galat('VALIDATION', 'Kode dokumen 2–20 huruf besar/angka/tanda hubung.');
    if (!/\{NO(:\d)?\}/.test(d.format || '')) throw CC.galat('VALIDATION', 'Format wajib memuat {NO} atau {NO:3}.', { format: 'Contoh: {NO:3}/CERT-ILR/{ROMAWI}/{TAHUN}' });
    var baris = { nama: CC.teks(d.nama || id, 80), format: CC.teks(d.format, 80), reset: ['TAHUNAN', 'BULANAN', 'TIDAK'].indexOf(d.reset) >= 0 ? d.reset : 'TAHUNAN', diperbarui: CC.sekarang() }, lama = db.get('Penomoran', id);
    if (d.urut !== undefined && d.urut !== '') { baris.urut = Math.max(0, Math.floor(BS.angka(d.urut))); var t = BS.keTanggal(CC.hariIni()); baris.tahun = t.getFullYear(); baris.bulan = t.getMonth() + 1; }
    if (lama) db.update('Penomoran', id, baris); else { baris.id = id; baris.urut = baris.urut || 0; db.insert('Penomoran', [baris]); }
    CC.audit(ctx, 'UBAH_PENOMORAN', 'Penomoran', id, id + ': ' + baris.format + (baris.urut !== undefined ? ' (urut terakhir ' + baris.urut + ')' : ''));
    var r = db.get('Penomoran', id); return Object.assign({}, r, { contoh: CC.contohNomor(r) });
  }
});

CC.daftar('tanggal.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = String(d.id || 'DEFAULT').toUpperCase();
    if (id !== 'DEFAULT' && !db.get('Jenis_Alat', id)) throw CC.galat('VALIDATION', 'Jenis alat tidak dikenal.');
    var baris = { pola_terbit: CC.teks(d.pola_terbit, 80), pola_produksi: CC.teks(d.pola_produksi, 80), keterangan: CC.teks(d.keterangan, 120), diperbarui: CC.sekarang() };
    if (id === 'DEFAULT' && (!baris.pola_terbit || !baris.pola_produksi)) throw CC.galat('VALIDATION', 'Pola bawaan tidak boleh kosong.');
    if (db.get('Format_Tanggal', id)) db.update('Format_Tanggal', id, baris); else { baris.id = id; db.insert('Format_Tanggal', [baris]); }
    CC.audit(ctx, 'UBAH_TANGGAL', 'Format_Tanggal', id, id + ': ' + baris.pola_terbit + ' / ' + baris.pola_produksi);
    return { id: id, contoh: { terbit: BS.formatTanggal(CC.hariIni(), baris.pola_terbit || CC.polaTanggal().terbit), produksi: BS.formatTanggal(CC.hariIni(), baris.pola_produksi || CC.polaTanggal().produksi) } };
  }
});

/* ---------------------------------------------------------------- template dokumen */
CC.KUNCI_DOKUMEN = {
  SERTIFIKAT: ['NOMOR', 'TANGGAL_TERBIT', 'TANGGAL_BERIKUT', 'BERLAKU_SAMPAI', 'JENIS_NAMA', 'JENIS_NAMA_EN', 'JENIS_KODE', 'STANDAR', 'KAPAL_NAMA', 'KAPAL_IMO', 'KAPAL_GT', 'KAPAL_BENDERA', 'KAPAL_CALL_SIGN', 'KAPAL_JENIS', 'KLIEN_NAMA', 'NOMOR_SERI', 'PRODUKSI', 'MERK', 'MODEL', 'KAPASITAS', 'KATALOG', 'LOKASI_UNIT', 'HASIL', 'KOMPONEN_DIGANTI', 'JUMLAH_UNIT', 'JO_NOMOR', 'LOKASI', 'TEKNISI', 'INSTITUSI_NAMA', 'INSTITUSI_ALAMAT', 'INSTITUSI_TELEPON', 'TAGLINE', 'KODE_STASIUN', 'NAMA_PEJABAT', 'JABATAN', 'DISETUJUI_OLEH', 'PERNYATAAN', 'KODE_VERIFIKASI', 'URL_VERIFIKASI', 'QR', 'LOGO', 'TTD', 'UNIT.NO', 'UNIT.NOMOR_SERI', 'UNIT.LOKASI', 'UNIT.PRODUKSI', 'UNIT.HASIL', 'UNIT.MERK', 'UNIT.MODEL', 'UNIT.KAPASITAS', 'UNIT.KOMPONEN'],
  SURAT: ['NOMOR', 'TANGGAL', 'KOTA', 'PERIHAL', 'LAMPIRAN', 'TUJUAN', 'INSTANSI_NAMA', 'INSTANSI_ALAMAT', 'ISI', 'KAPAL_NAMA', 'KAPAL_IMO', 'JO_NOMOR', 'INSTITUSI_NAMA', 'INSTITUSI_ALAMAT', 'INSTITUSI_TELEPON', 'INSTITUSI_EMAIL', 'NAMA_PEJABAT', 'JABATAN', 'LOGO', 'KOP', 'TTD'],
  PENAWARAN: ['NOMOR', 'TANGGAL', 'KLIEN_NAMA', 'KLIEN_ALAMAT', 'KLIEN_PIC', 'KAPAL_NAMA', 'KAPAL_IMO', 'SUBTOTAL', 'DISKON', 'PPN_PERSEN', 'PPN', 'TOTAL', 'TERBILANG', 'CATATAN', 'INSTITUSI_NAMA', 'INSTITUSI_ALAMAT', 'NAMA_PEJABAT', 'JABATAN', 'LOGO', 'KOP', 'TTD', 'ITEM.NO', 'ITEM.DESKRIPSI', 'ITEM.QTY', 'ITEM.SATUAN', 'ITEM.HARGA', 'ITEM.JUMLAH'],
  INVOICE: ['NOMOR', 'TANGGAL', 'JATUH_TEMPO', 'KLIEN_NAMA', 'KLIEN_ALAMAT', 'KAPAL_NAMA', 'JO_NOMOR', 'SUBTOTAL', 'DISKON', 'PPN_PERSEN', 'PPN', 'TOTAL', 'TERBILANG', 'CATATAN', 'STATUS', 'INSTITUSI_NAMA', 'INSTITUSI_ALAMAT', 'NAMA_PEJABAT', 'JABATAN', 'LOGO', 'KOP', 'TTD', 'ITEM.NO', 'ITEM.DESKRIPSI', 'ITEM.QTY', 'ITEM.SATUAN', 'ITEM.HARGA', 'ITEM.JUMLAH']
};
CC.daftar('dok.kunci', {
  roles: CC.R.SA, fn: function (ctx, p) {
    var j = p.jenis || 'SERTIFIKAT', k = (CC.KUNCI_DOKUMEN[j] || []).slice();
    if (j === 'SERTIFIKAT') CC.kolomKustomGabungan('inspeksi_').forEach(function (c) { k.push(c.kode.toUpperCase()); k.push('UNIT.' + c.kode.toUpperCase()); });
    return { jenis: j, kunci: k };
  }
});
CC.simpanTemplate_ = function (ctx, id, fileId, catatan) {
  var bidang = CC.env.dok.pindai(fileId);
  CC.env.lock(function () {
    var t = CC.db().get('DE_Template', id);
    CC.db().update('DE_Template', id, { file_id: fileId, bidang: JSON.stringify(bidang), versi: (Number(t.versi) || 0) + 1, aktif: 'Y', diperbarui: CC.sekarang() });
    CC.audit(ctx, 'TEMPLATE', 'DE_Template', id, catatan + ' (' + bidang.length + ' placeholder)');
  });
  return { id: id, file_id: fileId, bidang: bidang };
};
CC.daftar('dok.pindai', { roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx, p) { var t = CC.db().get('DE_Template', p.id); if (!t || !t.file_id) throw CC.galat('VALIDATION', 'Template belum punya berkas.'); return CC.simpanTemplate_(ctx, t.id, t.file_id, 'Pindai ulang template ' + t.nama); } });
CC.daftar('dok.atur', {
  roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx, p) {
    var t = CC.db().get('DE_Template', p.id); if (!t) throw CC.galat('NOT_FOUND', 'Template tidak ditemukan.');
    var fileId = CC.env.dok.siapkan({ sumber: p.sumber, berkasId: p.berkasId, nama: t.nama, kertas: t.kertas });
    return CC.simpanTemplate_(ctx, t.id, fileId, 'Ganti berkas template ' + t.nama);
  }
});
CC.daftar('dok.bawaan', {
  roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx, p) {
    var t = CC.db().get('DE_Template', p.id); if (!t) throw CC.galat('NOT_FOUND', 'Template tidak ditemukan.');
    var fileId = CC.env.dok.buatBawaan({ jenis: t.jenis, kertas: t.kertas, nama: t.nama });
    return CC.simpanTemplate_(ctx, t.id, fileId, 'Buat template bawaan ' + t.nama);
  }
});
CC.daftar('dok.tambah', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var d = p.data || {}; if (!CC.KUNCI_DOKUMEN[d.jenis]) throw CC.galat('VALIDATION', 'Jenis template tidak dikenal.');
    var id = CC.id('TPL'), baris = { id: id, nama: CC.teks(d.nama || ('Template ' + d.jenis + ' ' + (d.jenis_alat || '')), 100), jenis: d.jenis, jenis_alat: CC.teks(d.jenis_alat || '*', 20), file_id: '', kertas: d.kertas === 'A4' ? 'A4' : (d.kertas === 'F4' ? 'F4' : (d.jenis === 'SERTIFIKAT' ? 'F4' : 'A4')), orientasi: d.orientasi === 'LANSKAP' ? 'LANSKAP' : 'POTRET', bidang: '[]', versi: 0, aktif: 'N', diperbarui: CC.sekarang() };
    CC.db().insert('DE_Template', [baris]); CC.audit(ctx, 'TAMBAH', 'DE_Template', id, baris.nama);
    return baris;
  }
});

/* ---------------------------------------------------------------- pengguna */
CC.daftar('pengguna.list', { roles: CC.R.SA, fn: function () { return { baris: CC.db().all('Pengguna').map(function (u) { return { id: u.id, email: u.email, nama: u.nama, peran: u.peran, jabatan: u.jabatan, hp: u.hp, aktif: CC.aktif(u), login_terakhir: u.login_terakhir, dibuat: u.dibuat }; }), peran: CC.PERAN }; } });
CC.daftar('pengguna.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = p.id, lama = id ? db.get('Pengguna', id) : null;
    if (id && !lama) throw CC.galat('NOT_FOUND', 'Pengguna tidak ditemukan.');
    var email = String(d.email || (lama || {}).email || '').toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw CC.galat('VALIDATION', 'Email tidak valid.', { email: 'Gunakan email akun Google pengguna.' });
    if (!CC.PERAN[d.peran]) throw CC.galat('VALIDATION', 'Pilih peran.', { peran: 'Pilih peran.' });
    if (CC.kosong(d.nama)) throw CC.galat('VALIDATION', 'Nama wajib diisi.', { nama: 'Nama wajib diisi.' });
    if (db.all('Pengguna').some(function (u) { return u.id !== id && String(u.email).toLowerCase() === email; })) throw CC.galat('VALIDATION', 'Email sudah terdaftar.', { email: 'Email sudah terdaftar.' });
    var aktif = d.aktif === false || d.aktif === 'N' ? 'N' : 'Y';
    if (lama && lama.peran === 'SUPERADMIN' && CC.aktif(lama) && (d.peran !== 'SUPERADMIN' || aktif === 'N')) {
      var sisa = db.all('Pengguna').filter(function (u) { return u.id !== id && u.peran === 'SUPERADMIN' && CC.aktif(u); }).length;
      if (!sisa) throw CC.galat('VALIDATION', 'Minimal harus ada satu Superadmin (Operator) aktif.');
    }
    var baris = { email: email, nama: CC.teks(d.nama, 80), peran: d.peran, jabatan: CC.teks(d.jabatan, 80), hp: CC.teks(d.hp, 30), aktif: aktif };
    if (lama) db.update('Pengguna', id, baris); else { id = CC.id('USR'); baris.id = id; baris.dibuat = CC.sekarang(); db.insert('Pengguna', [baris]); }
    if (lama && (lama.peran !== baris.peran || aktif === 'N')) CC.env.cabutSesi(id);
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', 'Pengguna', id, (lama ? 'Ubah ' : 'Undang ') + email + ' sebagai ' + CC.PERAN[d.peran] + (aktif === 'N' ? ' (nonaktif)' : ''));
    return { id: id };
  }
});
CC.daftar('pengguna.cabutSesi', { roles: CC.R.SA, tulis: true, fn: function (ctx, p) { CC.env.cabutSesi(String(p.id || '')); CC.audit(ctx, 'CABUT_SESI', 'Pengguna', p.id, 'Cabut semua sesi'); return { id: p.id }; } });
CC.daftar('sistem.bersihkanCache', { roles: CC.R.SA, tulis: true, kunci: false, fn: function (ctx) { CC.env.bersihkanCache(); return { ok: true }; } });
});
