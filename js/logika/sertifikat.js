/* SALINAN OTOMATIS dari backend/Logika_Sertifikat.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Sertifikat.gs — review & approval QC, penerbitan sertifikat bernomor
 * (gerbang persetujuan), PDF F4 ber-QR, pencabutan, verifikasi publik, surat A4.
 * ========================================================================== */
var CC = CC || {};
/* Didaftarkan saat permintaan pertama (urutan berkas di Apps Script tidak berpengaruh). */
(CC._modul = CC._modul || []).push(function () {

CC.LABEL_HASIL = function (jenis) {
  var f = CC.semuaForm()['inspeksi_' + jenis], m = { LULUS: 'Lulus / Layak', PERBAIKAN: 'Perlu Perbaikan', AFKIR: 'Tidak Layak (Afkir)' };
  if (f) f.kolom.forEach(function (k) { if (k.kode === 'hasil') k.pilihan.forEach(function (o) { m[o.nilai] = o.label; }); });
  return m;
};
CC.statusJoDariSertifikat = function (joId) {
  var db = CC.db(), jo = db.get('Job_Order', joId); if (!jo || jo.status === 'BATAL') return;
  var s = db.all('Sertifikat').filter(function (x) { return x.jo_id === joId && x.status !== 'BATAL'; }), st = jo.status;
  if (s.some(function (x) { return x.status === 'REVISI'; })) st = 'REVISI';
  else if (s.length && s.every(function (x) { return x.status === 'TERBIT' || x.status === 'DICABUT'; })) st = 'TERBIT';
  else if (s.length && s.every(function (x) { return ['DISETUJUI', 'TERBIT', 'DICABUT'].indexOf(x.status) >= 0; })) st = 'DISETUJUI';
  else if (s.some(function (x) { return x.status === 'MENUNGGU'; })) st = 'MENUNGGU_REVIEW';
  if (st !== jo.status) db.update('Job_Order', joId, { status: st, diperbarui: CC.sekarang() });
  return st;
};

CC.urlVerifikasi = function (kode) {
  if (!kode) return '';
  var tanda = kode + '-' + CC.env.tandaVerif(kode), app = CC.p('APP_URL').replace(/\/+$/, '');
  return app ? app + '/#/v/' + tanda : (CC.env.urlLayanan ? CC.env.urlLayanan() + '?v=' + tanda : '#/v/' + tanda);
};

/* Data lengkap satu sertifikat untuk pratinjau (frontend) dan PDF (doc engine) */
CC.dataSertifikat = function (s) {
  var db = CC.db(), jenis = CC.peta(CC.jenisAlat(true), 'kode')[s.jenis_kode] || { kode: s.jenis_kode, nama: s.jenis_kode };
  var kapal = CC.gabungKustom('Kapal', [db.get('Kapal', s.kapal_id) || {}])[0], klien = db.get('Klien', kapal.klien_id) || {}, jo = db.get('Job_Order', s.jo_id) || {};
  var ids = BS.json(s.detail_ids, []), katalog = CC.peta(db.all('Katalog_' + s.jenis_kode) || []), pola = CC.polaTanggal(s.jenis_kode), hasilL = CC.LABEL_HASIL(s.jenis_kode);
  var units = CC.gabungKustom('Detail_Inspeksi', ids.map(function (id) { return db.get('Detail_Inspeksi', id); }).filter(Boolean)).map(function (u, i) {
    var k = katalog[u.katalog_id] || {};
    return Object.assign({}, u, { no: i + 1, foto: BS.json(u.foto, []), produksi_fmt: BS.formatTanggal(u.bulan_produksi, pola.produksi), hasil_label: hasilL[u.hasil] || u.hasil, katalog_nama: k.nama || '', merk: k.merk || '', model: k.model || '', kapasitas: k.kapasitas || '' });
  });
  var tglTerbit = s.tanggal_terbit || CC.hariIni(), tglBerikut = s.tanggal_berikut || BS.tambahTahunKurangSehari(tglTerbit);
  var f = CC.semuaForm()['inspeksi_' + s.jenis_kode] || { kolom: [] }, nm = CC.namaPengguna();
  return {
    s: { id: s.id, nomor: s.nomor || '', status: s.status, level: s.level, jenis_kode: s.jenis_kode, nomor_seri: s.nomor_seri, jumlah_unit: units.length, tanggal_terbit: s.tanggal_terbit, tanggal_berikut: s.tanggal_berikut, kode_verifikasi: s.status === 'TERBIT' ? s.kode_verifikasi : '', disetujui_oleh: s.disetujui_oleh, disetujui_pada: s.disetujui_pada, catatan_qc: s.catatan_qc, file_url: s.file_url, file_id: s.file_id, cetak_ke: Number(s.cetak_ke) || 0 },
    jenis: jenis, kapal: kapal, klien: { id: klien.id, nama: klien.nama, alamat: klien.alamat, kota: klien.kota, hp: klien.hp, email: klien.email },
    jo: { id: jo.id, nomor: jo.nomor, lokasi: jo.lokasi, tanggal: jo.tanggal, teknisi: BS.csv(jo.teknisi).map(function (t) { return nm[t] || t; }) },
    unit: units, kolom: f.kolom.filter(function (k) { return k.aktif && k.sumber === 'KUSTOM'; }).map(function (k) { return { kode: k.kode, label: k.label, tipe: k.tipe }; }),
    fmt: { terbit: BS.formatTanggal(tglTerbit, pola.terbit), berikut: BS.formatTanggal(tglBerikut, pola.terbit), produksi: units[0] ? units[0].produksi_fmt : '', polaTerbit: pola.terbit, polaProduksi: pola.produksi },
    tanggal: { terbit: tglTerbit, berikut: tglBerikut },
    perusahaan: CC.branding(),
    verifikasi: s.status === 'TERBIT' ? CC.urlVerifikasi(s.kode_verifikasi) : ''
  };
};

/* Peta placeholder {{KUNCI}} untuk doc engine */
CC.bidangSertifikat = function (d) {
  var u0 = d.unit[0] || {}, P = d.perusahaan, o = {
    NOMOR: d.s.nomor || 'DRAFT', TANGGAL_TERBIT: d.fmt.terbit, TANGGAL_BERIKUT: d.fmt.berikut, BERLAKU_SAMPAI: d.fmt.berikut, PEMERIKSAAN_BERIKUTNYA: d.fmt.berikut,
    TAHUN: String(BS.keTanggal(d.tanggal.terbit).getFullYear()), BULAN_ROMAWI: BS.romawi(BS.keTanggal(d.tanggal.terbit).getMonth() + 1),
    JENIS_KODE: d.jenis.kode, JENIS_NAMA: d.jenis.nama, JENIS_NAMA_EN: d.jenis.nama_en || d.jenis.nama, STANDAR: d.jenis.standar || '', KATEGORI: d.jenis.kategori || '',
    KAPAL_NAMA: d.kapal.nama || '', KAPAL_IMO: d.kapal.imo || '', KAPAL_GT: d.kapal.gt || '', KAPAL_BENDERA: d.kapal.bendera || '', KAPAL_CALL_SIGN: d.kapal.call_sign || '', KAPAL_JENIS: d.kapal.jenis_kapal || '',
    KLIEN_NAMA: d.klien.nama || '', KLIEN_ALAMAT: d.klien.alamat || '',
    NOMOR_SERI: d.s.level === 'SERI' ? (u0.nomor_seri || '') : d.unit.map(function (u) { return u.nomor_seri; }).filter(String).join(', '),
    PRODUKSI: u0.produksi_fmt || '', MERK: u0.merk || '', MODEL: u0.model || '', KAPASITAS: u0.kapasitas || '', KATALOG: u0.katalog_nama || '', LOKASI_UNIT: u0.lokasi_unit || '', HASIL: u0.hasil_label || '',
    KOMPONEN_DIGANTI: u0.komponen_diganti || '', JUMLAH_UNIT: String(d.unit.length), JO_NOMOR: d.jo.nomor || '', LOKASI: d.jo.lokasi || '', TEKNISI: d.jo.teknisi.join(', '),
    INSTITUSI_NAMA: P.NAMA_PERUSAHAAN, INSTITUSI_ALAMAT: P.ALAMAT, INSTITUSI_TELEPON: P.TELEPON, INSTITUSI_EMAIL: P.EMAIL, TAGLINE: P.TAGLINE, KODE_STASIUN: P.KODE_STASIUN, CABANG: P.CABANG,
    NAMA_PEJABAT: P.PENANDATANGAN, JABATAN: P.JABATAN_TTD, DISETUJUI_OLEH: d.s.disetujui_oleh || '', PERNYATAAN: P.TEKS_SERTIFIKAT,
    KODE_VERIFIKASI: d.s.kode_verifikasi || '', URL_VERIFIKASI: d.verifikasi || ''
  };
  d.kolom.forEach(function (k) { var v = u0[k.kode]; o[k.kode.toUpperCase()] = CC.tampilNilai(k, v, d.fmt.polaProduksi); });
  var baris = d.unit.map(function (u) {
    var r = { NO: String(u.no), NOMOR_SERI: u.nomor_seri || '-', LOKASI: u.lokasi_unit || '-', PRODUKSI: u.produksi_fmt || '-', HASIL: u.hasil_label || '', MERK: u.merk || '', MODEL: u.model || '', KAPASITAS: u.kapasitas || '', KATALOG: u.katalog_nama || '', KOMPONEN: u.komponen_diganti || '-' };
    d.kolom.forEach(function (k) { r[k.kode.toUpperCase()] = CC.tampilNilai(k, u[k.kode], d.fmt.polaProduksi); });
    return r;
  });
  return { bidang: o, baris: { UNIT: baris } };
};
CC.tampilNilai = function (k, v, polaProduksi) {
  if (v === undefined || v === null || v === '') return '-';
  if (k.tipe === 'ya_tidak') return v === 'Y' ? 'Yes / Ya' : 'No / Tidak';
  if (k.tipe === 'bulan_tahun') return BS.formatTanggal(v, polaProduksi || BS.POLA_BAWAAN.produksi);
  if (k.tipe === 'tanggal') return BS.tglIndo(v);
  if (Array.isArray(v)) return v.map(function (x) { return x && x.nama ? x.nama : x; }).join(', ');
  return String(v);
};
CC.pilihTemplate = function (jenis, jenisAlat) {
  var t = CC.db().all('DE_Template').filter(function (x) { return CC.aktif(x) && x.jenis === jenis && x.file_id; });
  return t.filter(function (x) { return x.jenis_alat === jenisAlat; })[0] || t.filter(function (x) { return !x.jenis_alat || x.jenis_alat === '*'; })[0] || null;
};

/* ---------------------------------------------------------------- review QC */
CC.daftar('review.antrean', {
  roles: CC.R.QC, fn: function (ctx) {
    var db = CC.db(), jos = db.all('Job_Order').filter(function (j) { return j.status === 'MENUNGGU_REVIEW' || j.status === 'REVISI'; }), nm = CC.namaPengguna();
    var kel = jos.map(function (jo) {
      var r = CC.ringkasJo(jo, ctx), semua = CC.detailUnit(CC.unitJo(jo.id)), perId = CC.peta(semua), hasilL = {};
      var serts = db.all('Sertifikat').filter(function (s) { return s.jo_id === jo.id && ['MENUNGGU', 'REVISI', 'DISETUJUI'].indexOf(s.status) >= 0; }).map(function (s) {
        var ids = BS.json(s.detail_ids, []), hl = hasilL[s.jenis_kode] || (hasilL[s.jenis_kode] = CC.LABEL_HASIL(s.jenis_kode));
        return { id: s.id, jenis_kode: s.jenis_kode, level: s.level, nomor_seri: s.nomor_seri, status: s.status, catatan_qc: s.catatan_qc, disetujui_oleh: s.disetujui_oleh,
          unit: ids.map(function (i) { var u = perId[i]; if (!u) return null; return Object.assign({}, u, { teknisi_nama: nm[u.teknisi] || u.teknisi, hasil_label: hl[u.hasil] || u.hasil }); }).filter(Boolean) };
      });
      var tanpa = semua.filter(function (u) { return u.hasil !== 'LULUS'; }).map(function (u) { return { id: u.id, jenis_kode: u.jenis_kode, nomor_seri: u.nomor_seri, hasil: u.hasil, catatan: u.catatan }; });
      return { jo: r, sertifikat: serts, tanpaSertifikat: tanpa, menunggu: serts.filter(function (s) { return s.status === 'MENUNGGU'; }).length };
    }).filter(function (k) { return k.menunggu > 0 || (k.jo.status === 'MENUNGGU_REVIEW'); });
    kel.sort(function (a, b) { return String(a.jo.diperbarui).localeCompare(String(b.jo.diperbarui)); });
    return { kelompok: kel, total: kel.reduce(function (n, k) { return n + k.menunggu; }, 0) };
  }
});

CC.daftar('review.putus', {
  roles: CC.R.QC, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), ids = p.ids || [], setuju = p.keputusan === 'SETUJU', jo = {}, n = 0;
    if (!ids.length) throw CC.galat('VALIDATION', 'Pilih item yang akan diputuskan.');
    if (!setuju) CC.wajib(p, [['catatan', 'Catatan revisi untuk teknisi']]);
    ids.forEach(function (id) {
      var s = db.get('Sertifikat', id);
      if (!s) throw CC.galat('NOT_FOUND', 'Draf sertifikat tidak ditemukan.');
      if (['MENUNGGU', 'DISETUJUI', 'REVISI'].indexOf(s.status) < 0) throw CC.galat('VALIDATION', 'Sertifikat ' + (s.nomor || s.id) + ' berstatus ' + s.status + '.');
      var patch = setuju ? { status: 'DISETUJUI', disetujui_oleh: ctx.u.nama, disetujui_pada: CC.sekarang(), catatan_qc: '' } : { status: 'REVISI', catatan_qc: CC.teks(p.catatan, 1000), disetujui_oleh: '', disetujui_pada: '' };
      patch.diperbarui = CC.sekarang();
      db.update('Sertifikat', id, patch);
      BS.json(s.detail_ids, []).forEach(function (uid) { if (db.get('Detail_Inspeksi', uid)) db.update('Detail_Inspeksi', uid, { status: setuju ? 'DISETUJUI' : 'REVISI', catatan_qc: setuju ? '' : patch.catatan_qc, diperbarui: CC.sekarang() }); });
      jo[s.jo_id] = 1; n++;
    });
    Object.keys(jo).forEach(function (j) {
      var st = CC.statusJoDariSertifikat(j), dj = db.get('Job_Order', j);
      if (st === 'DISETUJUI') CC.unitJo(j).forEach(function (u) { if (u.status === 'DIAJUKAN') db.update('Detail_Inspeksi', u.id, { status: 'DISETUJUI' }); });
      if (!setuju && CC.p('NOTIF_REVISI', 'Y') === 'Y') {
        var pg = CC.peta(db.all('Pengguna')), kp = db.get('Kapal', dj.kapal_id) || {};
        CC.antreEmail(BS.csv(dj.teknisi).map(function (t) { return (pg[t] || {}).email; }).filter(Boolean), 'Perlu revisi: ' + dj.nomor + ' — ' + kp.nama, 'QC meminta revisi untuk ' + dj.nomor + ' (' + kp.nama + '):\n\n' + p.catatan + '\n\nBuka Job Order & Inspeksi untuk memperbaiki lalu ajukan ulang.');
      }
    });
    CC.audit(ctx, setuju ? 'SETUJUI' : 'REVISI', 'Sertifikat', ids.join(','), (setuju ? 'Setujui ' : 'Minta revisi ') + n + ' draf sertifikat' + (setuju ? '' : ': ' + p.catatan));
    return { jumlah: n, keputusan: p.keputusan };
  }
});

CC.daftar('review.selesaiJo', {
  roles: CC.R.QC, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), jo = db.get('Job_Order', p.jo_id);
    if (!jo || jo.status !== 'MENUNGGU_REVIEW') throw CC.galat('VALIDATION', 'Job Order tidak sedang menunggu review.');
    if (db.all('Sertifikat').some(function (s) { return s.jo_id === jo.id && s.status === 'MENUNGGU'; })) throw CC.galat('VALIDATION', 'Masih ada draf sertifikat yang belum diputuskan.');
    CC.unitJo(jo.id).forEach(function (u) { db.update('Detail_Inspeksi', u.id, { status: 'DISETUJUI', diperbarui: CC.sekarang() }); });
    var adaSert = db.all('Sertifikat').some(function (s) { return s.jo_id === jo.id && s.status !== 'BATAL'; });
    db.update('Job_Order', jo.id, { status: adaSert ? CC.statusJoDariSertifikat(jo.id) || 'DISETUJUI' : 'DISETUJUI', diperbarui: CC.sekarang() });
    CC.audit(ctx, 'SETUJUI', 'Job_Order', jo.id, 'Konfirmasi hasil inspeksi ' + jo.nomor + ' (tanpa sertifikat)');
    return { id: jo.id };
  }
});

/* ---------------------------------------------------------------- sertifikat */
CC.daftar('sertifikat.list', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), kp = CC.peta(db.all('Kapal')), jo = CC.peta(db.all('Job_Order')), q = BS.normal(p.cari), hari = CC.hariIni();
    var rows = db.all('Sertifikat').filter(function (s) {
      if (s.status === 'BATAL') return false;
      if (p.status === 'SIAP') return s.status === 'DISETUJUI';
      if (p.status) return s.status === p.status;
      return true;
    }).map(function (s) {
      var k = kp[s.kapal_id] || {}, j = jo[s.jo_id] || {};
      return { id: s.id, nomor: s.nomor, jenis_kode: s.jenis_kode, level: s.level, nomor_seri: s.nomor_seri, jumlah_unit: s.jumlah_unit, status: s.status, kedaluwarsa: s.status === 'TERBIT' && s.tanggal_berikut < hari, kapal_id: s.kapal_id, kapal: k.nama || '-', imo: k.imo || '', jo_id: s.jo_id, jo_nomor: j.nomor || '', tanggal_terbit: s.tanggal_terbit, tanggal_berikut: s.tanggal_berikut, disetujui_oleh: s.disetujui_oleh, file_url: s.file_url, cetak_ke: Number(s.cetak_ke) || 0, diperbarui: s.diperbarui };
    });
    if (p.jenis) rows = rows.filter(function (r) { return r.jenis_kode === p.jenis; });
    if (q) rows = rows.filter(function (r) { return BS.normal([r.nomor, r.kapal, r.imo, r.nomor_seri, r.jo_nomor, r.jenis_kode].join(' ')).indexOf(q) >= 0; });
    rows.sort(function (a, b) { return String(b.diperbarui).localeCompare(String(a.diperbarui)); });
    return { baris: rows.slice(0, 500), total: rows.length };
  }
});

CC.daftar('sertifikat.detail', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var s = CC.db().get('Sertifikat', p.id); if (!s) throw CC.galat('NOT_FOUND', 'Sertifikat tidak ditemukan.');
    var d = CC.dataSertifikat(s); d.adaTemplate = !!CC.pilihTemplate('SERTIFIKAT', s.jenis_kode); return d;
  }
});

CC.buatPdfSertifikat = function (ctx, id) {
  var s = CC.db().get('Sertifikat', id), d = CC.dataSertifikat(s), b = CC.bidangSertifikat(d), t = CC.pilihTemplate('SERTIFIKAT', s.jenis_kode);
  if (!t) throw CC.galat('VALIDATION', 'Template sertifikat belum diatur. Superadmin: Pengaturan Aplikasi → Template Dokumen.');
  var hasil = CC.env.dok.render({ template: t, bidang: b.bidang, baris: b.baris, gambar: { QR: { qr: d.verifikasi }, LOGO: { fileId: d.perusahaan.LOGO_ID }, TTD: { fileId: CC.p('TTD_ID') } }, nama: (s.nomor || s.id).replace(/[\/\\]/g, '-') + ' ' + (d.kapal.nama || ''), folder: 'SERTIFIKAT', subfolder: d.kapal.nama });
  CC.env.lock(function () { CC.db().update('Sertifikat', id, { file_id: hasil.fileId, file_url: hasil.url, hash_pdf: hasil.hash || '', diperbarui: CC.sekarang() }); });
  return hasil;
};

CC.daftar('sertifikat.terbit', {
  roles: CC.R.KANTOR, tulis: true, kunci: false, fn: function (ctx, p) {
    var db = CC.db(), hasil = CC.env.lock(function () {
      var s = db.get('Sertifikat', p.id);
      if (!s) throw CC.galat('NOT_FOUND', 'Sertifikat tidak ditemukan.');
      if (s.status === 'TERBIT') throw CC.galat('VALIDATION', 'Sertifikat ini sudah terbit dengan nomor ' + s.nomor + '.');
      if (s.status !== 'DISETUJUI') throw CC.galat('FORBIDDEN', 'Cetak terkunci: sertifikat belum disetujui Direktur/QC.');
      var tgl = BS.iso(p.tanggal_terbit) || CC.hariIni(), jenis = db.get('Jenis_Alat', s.jenis_kode) || { kode_sertifikat: 'CERT-' + s.jenis_kode };
      var aktif = CC.sertifikatAktif(s.jenis_kode, s.level, s.kapal_id, s.nomor_seri, s.id, tgl);
      if (aktif) throw CC.galat('DUPLIKAT', 'Penerbitan ganda diblokir: masih ada sertifikat aktif ' + aktif.nomor + ' untuk ' + (s.level === 'SERI' ? 'nomor seri ' + s.nomor_seri : 'kapal ini (' + s.jenis_kode + ')') + ' sampai ' + BS.tglIndo(aktif.tanggal_berikut) + '. Cabut sertifikat lama terlebih dahulu.');
      var nomor = CC.nomorBaru(jenis.kode_sertifikat, tgl, 'Sertifikat ' + s.jenis_kode, '{NO:3}/{KODE}/{ROMAWI}/{TAHUN}');
      db.update('Sertifikat', s.id, { nomor: nomor, status: 'TERBIT', tanggal_terbit: tgl, tanggal_berikut: BS.tambahTahunKurangSehari(tgl), kode_verifikasi: CC.env.kodeVerifikasi(), diterbitkan_oleh: ctx.u.nama, diperbarui: CC.sekarang() });
      CC.statusJoDariSertifikat(s.jo_id);
      CC.audit(ctx, 'TERBIT', 'Sertifikat', s.id, 'Terbitkan ' + nomor + (s.nomor_seri ? ' SN ' + s.nomor_seri : ''));
      return { id: s.id, nomor: nomor };
    });
    try { var pdf = CC.buatPdfSertifikat(ctx, p.id); hasil.url = pdf.url; hasil.fileId = pdf.fileId; }
    catch (e) { hasil.galatPdf = e.message; }
    return hasil;
  }
});

CC.daftar('sertifikat.pdf', {
  roles: CC.R.KANTOR, tulis: true, kunci: false, fn: function (ctx, p) {
    var s = CC.db().get('Sertifikat', p.id);
    if (!s) throw CC.galat('NOT_FOUND', 'Sertifikat tidak ditemukan.');
    if (s.status !== 'TERBIT') throw CC.galat('FORBIDDEN', 'PDF resmi hanya untuk sertifikat yang sudah terbit.');
    var r = CC.buatPdfSertifikat(ctx, p.id);
    CC.env.lock(function () { CC.audit(ctx, 'PDF', 'Sertifikat', s.id, 'Buat ulang PDF ' + s.nomor); });
    return { id: s.id, url: r.url, fileId: r.fileId };
  }
});

CC.daftar('sertifikat.cetak', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var s = CC.db().get('Sertifikat', p.id);
    if (!s || s.status !== 'TERBIT') throw CC.galat('FORBIDDEN', 'Cetak terkunci: sertifikat belum terbit.');
    var n = (Number(s.cetak_ke) || 0) + 1; CC.db().update('Sertifikat', p.id, { cetak_ke: n });
    CC.audit(ctx, 'CETAK', 'Sertifikat', p.id, 'Cetak ' + s.nomor + ' (ke-' + n + ')');
    return { cetak_ke: n };
  }
});

CC.daftar('sertifikat.cabut', {
  roles: CC.R.QC, tulis: true, fn: function (ctx, p) {
    CC.wajib(p, [['alasan', 'Alasan pencabutan']]);
    var s = CC.db().get('Sertifikat', p.id);
    if (!s || s.status !== 'TERBIT') throw CC.galat('VALIDATION', 'Hanya sertifikat terbit yang bisa dicabut.');
    CC.db().update('Sertifikat', p.id, { status: 'DICABUT', dicabut_alasan: CC.teks(p.alasan, 500), diperbarui: CC.sekarang() });
    CC.audit(ctx, 'CABUT', 'Sertifikat', p.id, 'Cabut ' + s.nomor + ': ' + p.alasan);
    return { id: p.id, status: 'DICABUT' };
  }
});

CC.daftar('verif.cek', {
  publik: true, fn: function (ctx, p) {
    var raw = String(p.kode || '').trim(), m = /^([A-Za-z0-9]{12,32})-([A-Za-z0-9_-]{6})$/.exec(raw);
    if (!m || CC.env.tandaVerif(m[1]) !== m[2]) return { valid: false, pesan: 'Kode verifikasi tidak dikenal.' };
    var s = CC.db().all('Sertifikat').filter(function (x) { return x.kode_verifikasi === m[1]; })[0];
    if (!s) return { valid: false, pesan: 'Sertifikat tidak ditemukan.' };
    var d = CC.dataSertifikat(s), hari = CC.hariIni();
    return {
      valid: s.status === 'TERBIT', status: s.status === 'TERBIT' && s.tanggal_berikut < hari ? 'KEDALUWARSA' : s.status, pesan: s.status === 'DICABUT' ? 'Sertifikat ini telah DICABUT.' : '',
      nomor: s.nomor, jenis: d.jenis.nama_en || d.jenis.nama, kapal: d.kapal.nama, imo: d.kapal.imo, nomor_seri: s.level === 'SERI' ? s.nomor_seri : '', jumlah_unit: d.unit.length,
      terbit: d.fmt.terbit, berlaku: d.fmt.berikut, disetujui: s.disetujui_oleh, perusahaan: d.perusahaan.NAMA_PERUSAHAAN, cabang: d.perusahaan.CABANG
    };
  }
});

/* ---------------------------------------------------------------- surat A4 */
CC.daftar('surat.list', {
  roles: CC.R.KANTOR, fn: function (ctx, p) {
    var db = CC.db(), ins = CC.peta(db.all('Instansi')), kp = CC.peta(db.all('Kapal'));
    var rows = db.all('Surat').filter(function (s) { return s.status !== 'BATAL'; }).map(function (s) { return Object.assign({}, s, { instansi: (ins[s.instansi_id] || {}).nama || '', kapal: (kp[s.kapal_id] || {}).nama || '' }); });
    rows.sort(function (a, b) { return String(b.dibuat).localeCompare(String(a.dibuat)); });
    return { baris: rows.slice(0, 300) };
  }
});
CC.daftar('surat.simpan', {
  roles: CC.R.KANTOR, tulis: true, fn: function (ctx, p) {
    var db = CC.db(), d = p.data || {}, id = p.id, lama = id ? db.get('Surat', id) : null;
    if (lama && lama.status === 'TERBIT') throw CC.galat('VALIDATION', 'Surat yang sudah terbit tidak dapat diubah.');
    CC.wajib(d, [['jenis', 'Jenis surat'], ['instansi_id', 'Instansi tujuan'], ['perihal', 'Perihal'], ['isi', 'Isi surat']]);
    var baris = { jenis: d.jenis === 'KELUAR' ? 'KELUAR' : 'PERMOHONAN', instansi_id: d.instansi_id, kapal_id: d.kapal_id || '', jo_id: d.jo_id || '', perihal: CC.teks(d.perihal, 200), isi: CC.teks(d.isi, 6000), lampiran: CC.teks(d.lampiran, 300), tanggal: BS.iso(d.tanggal) || CC.hariIni(), diperbarui: CC.sekarang() };
    if (lama) db.update('Surat', id, baris);
    else { id = CC.id('SRP'); Object.assign(baris, { id: id, status: 'DRAFT', dibuat: CC.sekarang(), oleh: ctx.u.nama }); db.insert('Surat', [baris]); }
    CC.audit(ctx, lama ? 'UBAH' : 'TAMBAH', 'Surat', id, 'Draf surat: ' + baris.perihal);
    return { id: id };
  }
});
CC.dataSurat = function (s) {
  var db = CC.db(), ins = db.get('Instansi', s.instansi_id) || {}, kp = db.get('Kapal', s.kapal_id) || {}, jo = db.get('Job_Order', s.jo_id) || {}, P = CC.branding();
  return { bidang: { NOMOR: s.nomor || 'DRAFT', TANGGAL: BS.tglIndo(s.tanggal), KOTA: P.CABANG, PERIHAL: s.perihal, LAMPIRAN: s.lampiran || '-', TUJUAN: ins.kepada || ins.nama || '', INSTANSI_NAMA: ins.nama || '', INSTANSI_ALAMAT: [ins.alamat, ins.kota].filter(Boolean).join(', '), ISI: s.isi, KAPAL_NAMA: kp.nama || '', KAPAL_IMO: kp.imo || '', JO_NOMOR: jo.nomor || '', INSTITUSI_NAMA: P.NAMA_PERUSAHAAN, INSTITUSI_ALAMAT: P.ALAMAT, INSTITUSI_TELEPON: P.TELEPON, INSTITUSI_EMAIL: P.EMAIL, TAGLINE: P.TAGLINE, NAMA_PEJABAT: P.PENANDATANGAN, JABATAN: P.JABATAN_TTD }, baris: {} };
};
CC.daftar('surat.terbit', {
  roles: CC.R.KANTOR, tulis: true, kunci: false, fn: function (ctx, p) {
    var db = CC.db(), nomor = CC.env.lock(function () {
      var s = db.get('Surat', p.id); if (!s) throw CC.galat('NOT_FOUND', 'Surat tidak ditemukan.');
      if (s.status === 'TERBIT') return s.nomor;
      var n = CC.nomorBaru(s.jenis === 'KELUAR' ? 'SRT-KL' : 'SRT-PM', s.tanggal);
      db.update('Surat', s.id, { nomor: n, status: 'TERBIT', diperbarui: CC.sekarang() });
      CC.audit(ctx, 'TERBIT', 'Surat', s.id, 'Terbitkan surat ' + n);
      return n;
    });
    var hasil = { id: p.id, nomor: nomor };
    try {
      var s = db.get('Surat', p.id), t = CC.pilihTemplate('SURAT', s.jenis);
      if (!t) throw new Error('Template surat belum diatur.');
      var d = CC.dataSurat(s), r = CC.env.dok.render({ template: t, bidang: d.bidang, baris: {}, gambar: { LOGO: { fileId: CC.p('LOGO_ID') }, KOP: { fileId: CC.p('KOP_ID') }, TTD: { fileId: CC.p('TTD_ID') } }, nama: nomor.replace(/[\/\\]/g, '-') + ' ' + s.perihal, folder: 'DOKUMEN' });
      CC.env.lock(function () { db.update('Surat', p.id, { file_id: r.fileId, file_url: r.url }); });
      hasil.url = r.url;
    } catch (e) { hasil.galatPdf = e.message; }
    return hasil;
  }
});
CC.daftar('surat.detail', { roles: CC.R.KANTOR, fn: function (ctx, p) { var s = CC.db().get('Surat', p.id); if (!s) throw CC.galat('NOT_FOUND', 'Surat tidak ditemukan.'); return { surat: s, data: CC.dataSurat(s).bidang }; } });
});
