/* SALINAN OTOMATIS dari backend/Logika_Master.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Master.gs — data master: klien, kapal, instansi, bahan workshop,
 * katalog alat per jenis (tabel Katalog_<KODE>), dan jenis alat keselamatan.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.ENTITAS = {
  Klien: { form: 'klien', awalan: 'KLN', label: 'Klien', unik: 'nama' },
  Kapal: { form: 'kapal', awalan: 'KPL', label: 'Kapal', unik: 'imo' },
  Instansi: { form: 'instansi', awalan: 'INS', label: 'Instansi', unik: 'nama' },
  Bahan: { form: 'bahan', awalan: 'BHN', label: 'Bahan', unik: 'nama' }
};
CC.infoEntitas = function (entitas) {
  if (CC.ENTITAS[entitas]) return CC.ENTITAS[entitas];
  var m = /^Katalog_([A-Z0-9_]{2,12})$/.exec(String(entitas || ''));
  if (m && CC.db().get('Jenis_Alat', m[1])) return { form: 'katalog_' + m[1], awalan: 'KTL', label: 'Katalog ' + m[1], unik: 'kode', jenis: m[1] };
  throw CC.galat('VALIDATION', 'Data master "' + entitas + '" tidak dikenal.');
};

CC.daftar('master.list', {
  roles: CC.R.SEMUA, fn: function (ctx, p) {
    var e = String(p.entitas || ''), info = CC.infoEntitas(e), db = CC.db();
    var rows = db.all(e).filter(function (r) { return p.semua ? true : CC.aktif(r); });
    rows = CC.gabungKustom(e, rows);
    if (e === 'Kapal') { var kl = CC.peta(db.all('Klien')); rows.forEach(function (r) { r.klien_nama = (kl[r.klien_id] || {}).nama || ''; }); }
    if (e === 'Bahan') {
      var st = CC.stokSemua(), lihatHarga = ctx.u.peran !== 'TEKNISI';
      rows.forEach(function (r) { var s = st[r.id] || { sisa: 0, hargaRata: 0 }; r.stok = s.sisa; if (lihatHarga) r.harga_rata = Math.round(s.hargaRata); r.status_stok = s.sisa <= 0 ? 'HABIS' : (s.sisa < (Number(r.stok_minimum) || 0) ? 'MENIPIS' : 'NORMAL'); });
    }
    rows.sort(function (a, b) { return String(a.nama || a.kode).localeCompare(String(b.nama || b.kode)); });
    return { entitas: e, label: info.label, baris: rows };
  }
});

CC.daftar('master.simpan', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var e = String(p.entitas || ''), info = CC.infoEntitas(e), db = CC.db(), data = p.data || {}, id = p.id || data.id;
    var lama = id ? db.get(e, id) : null;
    if (id && !lama) throw CC.galat('NOT_FOUND', info.label + ' tidak ditemukan.');
    var kolom = CC.kolomTabel(e), isi = CC.pisahIsian(info.form, data, kolom, { lama: lama ? CC.gabungKustom(e, [lama])[0] : null });
    var u = isi.utama;
    if (u.email) u.email = String(u.email).toLowerCase().trim();
    if (e === 'Kapal' && u.imo) { u.imo = String(u.imo).replace(/\D/g, ''); if (u.imo && u.imo.length !== 7) throw CC.galat('VALIDATION', 'IMO Number terdiri dari 7 angka.', { imo: 'IMO Number terdiri dari 7 angka.' }); }
    if (e === 'Kapal' && u.klien_id && !db.get('Klien', u.klien_id)) throw CC.galat('VALIDATION', 'Klien tidak ditemukan.', { klien_id: 'Pilih klien dari daftar.' });
    if (info.jenis && u.kode) u.kode = String(u.kode).toUpperCase().trim();
    var kunciUnik = info.unik, nilaiUnik = u[kunciUnik] !== undefined ? u[kunciUnik] : (lama || {})[kunciUnik];
    if (nilaiUnik) {
      var dobel = db.all(e).filter(function (r) { return r.id !== id && CC.aktif(r) && BS.normal(r[kunciUnik]) === BS.normal(nilaiUnik); })[0];
      if (dobel) { var f = {}; f[kunciUnik] = 'Sudah dipakai oleh data lain.'; throw CC.galat('VALIDATION', info.label + ' dengan ' + kunciUnik + ' "' + nilaiUnik + '" sudah ada.', f); }
    }
    if (lama) {
      u.diperbarui = CC.sekarang(); db.update(e, id, u);
    } else {
      id = CC.id(info.awalan); u.id = id; u.aktif = 'Y'; u.dibuat = CC.sekarang(); db.insert(e, [u]);
    }
    CC.kustomSimpan(e, id, isi.kustom);
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', e, id, info.label + ': ' + (u.nama || u.kode || (lama || {}).nama || id), u);
    var hasil = CC.gabungKustom(e, [db.get(e, id)])[0];
    return { id: id, baris: hasil };
  }
});

CC.daftar('master.status', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var e = String(p.entitas || ''), info = CC.infoEntitas(e), db = CC.db(), r = db.get(e, p.id);
    if (!r) throw CC.galat('NOT_FOUND', info.label + ' tidak ditemukan.');
    var aktif = p.aktif ? 'Y' : 'N';
    db.update(e, p.id, { aktif: aktif, diperbarui: CC.sekarang() });
    CC.audit(ctx, aktif === 'Y' ? 'AKTIFKAN' : 'NONAKTIFKAN', e, p.id, info.label + ': ' + (r.nama || r.kode));
    return { id: p.id, aktif: aktif };
  }
});

/* Jenis alat: Superadmin menambah/mengubah jenis. Jenis baru otomatis mendapat tabel
 * Katalog_<KODE>, formulir inspeksi & katalog, dan penomoran sertifikat sendiri. */
CC.daftar('jenis.simpan', {
  roles: CC.R.SA, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, kode = String(d.kode || p.id || '').toUpperCase().trim();
    if (!/^[A-Z0-9_]{2,12}$/.test(kode)) throw CC.galat('VALIDATION', 'Kode jenis 2–12 huruf besar/angka.', { kode: 'Contoh: ILR, APAR, FFS' });
    CC.wajib(d, [['nama', 'Nama jenis'], ['level_terbit', 'Level terbit'], ['kode_sertifikat', 'Kode sertifikat']]);
    if (['SERI', 'KAPAL'].indexOf(d.level_terbit) < 0) throw CC.galat('VALIDATION', 'Level terbit harus Per Nomor Seri atau Per Kapal.');
    var baris = { nama: CC.teks(d.nama, 80), nama_en: CC.teks(d.nama_en || d.nama, 80), kategori: d.kategori === 'FFA' ? 'FFA' : 'LSA', level_terbit: d.level_terbit, kode_sertifikat: CC.teks(d.kode_sertifikat, 20).toUpperCase(), standar: CC.teks(d.standar, 200), ikon: CC.teks(d.ikon || 'shield', 20), warna: CC.teks(d.warna || 'biru', 20), urutan: Number(d.urutan) || 99, aktif: d.aktif === 'N' || d.aktif === false ? 'N' : 'Y', diperbarui: CC.sekarang() };
    var lama = db.get('Jenis_Alat', kode);
    if (lama) {
      if (lama.level_terbit !== baris.level_terbit && db.all('Sertifikat').some(function (s) { return s.jenis_kode === kode && s.status !== 'BATAL'; }))
        throw CC.galat('VALIDATION', 'Level terbit tidak bisa diubah karena sudah ada sertifikat ' + kode + '.');
      db.update('Jenis_Alat', kode, baris);
    } else {
      baris.id = kode; db.insert('Jenis_Alat', [baris]);
      if (CC.env.db.buatTabel) CC.env.db.buatTabel('Katalog_' + kode, CC.KOLOM_KATALOG);
      var fb = CC.formBawaan([Object.assign({ id: kode }, baris)]);
      fb.form.forEach(function (f) { if (!db.get('Form_Definisi', f.id)) db.insert('Form_Definisi', [f]); });
      db.insert('Form_Kolom', fb.kolom.filter(function (k) { return !db.get('Form_Kolom', k.id); }));
      db.insert('Form_Pilihan', fb.pilihan.filter(function (x) { return !db.get('Form_Pilihan', x.id); }));
    }
    if (!db.get('Penomoran', baris.kode_sertifikat)) db.insert('Penomoran', [{ id: baris.kode_sertifikat, nama: 'Sertifikat ' + kode, format: '{NO:3}/{KODE}/{ROMAWI}/{TAHUN}', reset: 'TAHUNAN', tahun: '', bulan: '', urut: 0, diperbarui: CC.sekarang() }]);
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', 'Jenis_Alat', kode, 'Jenis alat ' + kode + ' — ' + baris.nama);
    return { kode: kode, jenis: CC.jenisAlat(true) };
  }
});
});
