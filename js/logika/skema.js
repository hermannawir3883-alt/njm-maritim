/* SALINAN OTOMATIS dari backend/Logika_Skema.gs oleh alat/bangun.js — jangan diedit di sini. */
/* ============================================================================
 * Logika_Skema.gs — struktur tabel (sheet) dan data awal bawaan.
 * Dipakai oleh setup/migrasi skema di server dan oleh mode demo di peramban.
 * Kolom pertama selalu "id". Tabel katalog dibuat per jenis alat: Katalog_<KODE>.
 * ========================================================================== */
var CC = CC || {};

CC.PERAN = { SUPERADMIN: 'Superadmin (Operator)', DIREKTUR: 'Direktur Operasional / QC', TEKNISI: 'Teknisi Lapangan', ADMIN: 'Admin & Keuangan' };

CC.KOLOM_KATALOG = ['id', 'kode', 'nama', 'merk', 'model', 'kapasitas', 'harga_dasar', 'keterangan', 'aktif', 'dibuat', 'diperbarui'];

CC.SKEMA = {
  Pengguna: ['id', 'email', 'nama', 'peran', 'jabatan', 'hp', 'aktif', 'dibuat', 'login_terakhir'],
  Pengaturan: ['id', 'nilai', 'keterangan'],
  Klien: ['id', 'nama', 'alamat', 'kota', 'pic', 'hp', 'email', 'npwp', 'aktif', 'dibuat', 'diperbarui'],
  Kapal: ['id', 'nama', 'imo', 'gt', 'bendera', 'call_sign', 'jenis_kapal', 'klien_id', 'aktif', 'dibuat', 'diperbarui'],
  Instansi: ['id', 'nama', 'jenis', 'alamat', 'kota', 'kepada', 'aktif', 'dibuat', 'diperbarui'],
  Jenis_Alat: ['id', 'nama', 'nama_en', 'kategori', 'level_terbit', 'kode_sertifikat', 'standar', 'ikon', 'warna', 'urutan', 'aktif', 'diperbarui'],
  Job_Order: ['id', 'nomor', 'tanggal', 'kapal_id', 'klien_id', 'jenis_alat', 'teknisi', 'jadwal', 'lokasi', 'status', 'catatan', 'penawaran_id', 'invoice_id', 'dibuat', 'oleh', 'diperbarui'],
  Detail_Inspeksi: ['id', 'jo_id', 'jenis_kode', 'katalog_id', 'nomor_seri', 'lokasi_unit', 'bulan_produksi', 'tanggal_inspeksi', 'hasil', 'komponen_diganti', 'catatan', 'foto', 'status', 'catatan_qc', 'sertifikat_id', 'teknisi', 'aktif', 'dibuat', 'diperbarui'],
  Sertifikat: ['id', 'nomor', 'jenis_kode', 'level', 'kapal_id', 'jo_id', 'detail_ids', 'nomor_seri', 'jumlah_unit', 'status', 'tanggal_terbit', 'tanggal_berikut', 'disetujui_oleh', 'disetujui_pada', 'catatan_qc', 'kode_verifikasi', 'file_id', 'file_url', 'hash_pdf', 'cetak_ke', 'diterbitkan_oleh', 'dicabut_alasan', 'dibuat', 'diperbarui'],
  Surat: ['id', 'nomor', 'jenis', 'instansi_id', 'kapal_id', 'jo_id', 'perihal', 'isi', 'lampiran', 'tanggal', 'status', 'file_id', 'file_url', 'dibuat', 'oleh', 'diperbarui'],
  Arsip_Upload: ['id', 'nama_asli', 'jenis_berkas', 'ukuran', 'nomor_sertifikat', 'kapal_id', 'jenis_kode', 'nomor_seri', 'tanggal_sertifikat', 'tanggal_upload', 'pengunggah', 'status_validasi', 'file_id', 'file_url', 'catatan'],
  Penomoran: ['id', 'nama', 'format', 'reset', 'tahun', 'bulan', 'urut', 'diperbarui'],
  Bahan: ['id', 'kode', 'nama', 'satuan', 'kategori', 'stok_minimum', 'keterangan', 'aktif', 'dibuat', 'diperbarui'],
  Bahan_Masuk: ['id', 'tanggal', 'bahan_id', 'jumlah', 'harga_beli', 'supplier', 'nomor_nota', 'file_nota', 'pencatat', 'catatan', 'dibuat'],
  Bahan_Terpakai: ['id', 'tanggal', 'bahan_id', 'jumlah', 'detail_id', 'jo_id', 'teknisi', 'status', 'minus', 'minus_oleh', 'dibatalkan_pada', 'catatan', 'dibuat'],
  Penawaran_Invoice: ['id', 'jenis', 'nomor', 'tanggal', 'klien_id', 'kapal_id', 'jo_id', 'ref_id', 'item', 'bahan_estimasi', 'biaya_lain', 'hpp_total', 'subtotal', 'diskon', 'ppn_persen', 'ppn', 'total', 'margin_persen', 'status', 'jatuh_tempo', 'dibayar_pada', 'catatan', 'file_id', 'file_url', 'dibuat', 'oleh', 'diperbarui'],
  Form_Definisi: ['id', 'nama', 'jenis', 'entitas', 'urutan', 'aktif'],
  Form_Kolom: ['id', 'form_kode', 'kode', 'label', 'tipe', 'wajib', 'urutan', 'bawaan', 'aktif', 'sumber', 'bantuan', 'terkunci', 'diperbarui'],
  Form_Pilihan: ['id', 'kolom_id', 'nilai', 'label', 'urutan', 'aktif'],
  Nilai_Kustom: ['id', 'entitas', 'id_data', 'data', 'diperbarui'],
  Template_Laporan: ['id', 'nama', 'sumber', 'konfigurasi', 'pemilik', 'aktif', 'dibuat', 'diperbarui'],
  Format_Tanggal: ['id', 'pola_terbit', 'pola_produksi', 'keterangan', 'diperbarui'],
  DE_Template: ['id', 'nama', 'jenis', 'jenis_alat', 'file_id', 'kertas', 'orientasi', 'bidang', 'versi', 'aktif', 'diperbarui'],
  Log_Audit: ['id', 'waktu', 'email', 'peran', 'aksi', 'objek', 'id_objek', 'ringkas', 'data'],
  Antrean_Notif: ['id', 'kanal', 'tujuan', 'subjek', 'pesan', 'status', 'dibuat', 'dikirim', 'galat', 'percobaan'],
  Migrasi_Rencana: ['id', 'nama', 'sumber_id', 'sumber_sheet', 'target', 'kunci', 'peta', 'update_kolom', 'dibuat', 'terakhir', 'hasil']
};
/* Tabel yang hanya ditambah di akhir (tidak dimuat penuh saat menulis) */
CC.TABEL_LOG = { Log_Audit: 1 };

CC.SEED = {
  jenis: [
    { id: 'ILR', nama: 'Inflatable Liferaft', nama_en: 'Inflatable Liferaft', kategori: 'LSA', level_terbit: 'SERI', kode_sertifikat: 'CERT-ILR', standar: 'SOLAS Chapter III & IMO Resolution A.761(18)', ikon: 'liferaft', warna: 'biru', urutan: 1 },
    { id: 'HRU', nama: 'Hydrostatic Release Unit', nama_en: 'Hydrostatic Release Unit', kategori: 'LSA', level_terbit: 'SERI', kode_sertifikat: 'CERT-HRU', standar: 'SOLAS Chapter III Regulation 13', ikon: 'anchor', warna: 'oranye', urutan: 2 },
    { id: 'APAR', nama: 'Alat Pemadam Api Ringan', nama_en: 'Portable Fire Extinguisher', kategori: 'FFA', level_terbit: 'KAPAL', kode_sertifikat: 'CERT-APAR', standar: 'SOLAS Chapter II-2 & FSS Code Chapter 4', ikon: 'extinguisher', warna: 'merah', urutan: 3 },
    { id: 'SCBA', nama: 'Self-Contained Breathing Apparatus', nama_en: 'Self-Contained Breathing Apparatus', kategori: 'FFA', level_terbit: 'KAPAL', kode_sertifikat: 'CERT-SCBA', standar: 'SOLAS Chapter II-2 & FSS Code Chapter 3', ikon: 'wind', warna: 'teal', urutan: 4 },
    { id: 'EEBD', nama: 'Emergency Escape Breathing Device', nama_en: 'Emergency Escape Breathing Device', kategori: 'FFA', level_terbit: 'KAPAL', kode_sertifikat: 'CERT-EEBD', standar: 'SOLAS Chapter II-2 Regulation 13 & FSS Code', ikon: 'mask', warna: 'ungu', urutan: 5 },
    { id: 'LIFEBOAT', nama: 'Lifeboat', nama_en: 'Lifeboat & Launching Appliance', kategori: 'LSA', level_terbit: 'KAPAL', kode_sertifikat: 'CERT-LB', standar: 'SOLAS Chapter III & LSA Code', ikon: 'ship', warna: 'navy', urutan: 6 }
  ],
  /* Kolom kustom bawaan per jenis alat (formulir inspeksi) */
  inspeksiKustom: {
    ILR: [['kapasitas_orang', 'Kapasitas (Orang)', 'angka', 'Y'], ['tipe_peluncuran', 'Tipe Peluncuran', 'dropdown', 'Y', ['Throw-Overboard', 'Davit-Launched']], ['paket_darurat', 'Tipe Paket Darurat', 'dropdown', 'N', ['SOLAS A Pack', 'SOLAS B Pack', 'Coastal Pack']], ['uji_tekanan_wp', 'Uji Tekanan WP Lulus', 'ya_tidak', 'Y'], ['uji_gas_inflasi', 'Gas Inflation Test (GIT)', 'ya_tidak', 'N']],
    HRU: [['tipe_hru', 'Tipe / Merk HRU', 'dropdown', 'Y', ['Hammar H20', 'Thanner', 'Lainnya']], ['kedaluwarsa_hru', 'Kedaluwarsa HRU', 'bulan_tahun', 'Y']],
    APAR: [['media', 'Media Pemadam', 'dropdown', 'Y', ['Dry Powder ABC', 'CO2', 'Foam AFFF', 'Water']], ['kapasitas_kg', 'Kapasitas (kg/L)', 'angka', 'Y'], ['tekanan_bar', 'Tekanan (bar)', 'angka', 'N'], ['uji_hidrostatik', 'Uji Hidrostatik Lulus', 'ya_tidak', 'N']],
    SCBA: [['volume_liter', 'Volume Silinder (L)', 'angka', 'Y'], ['tekanan_kerja_bar', 'Tekanan Kerja (bar)', 'angka', 'Y'], ['uji_kebocoran', 'Uji Kebocoran Lulus', 'ya_tidak', 'Y'], ['hidrostatik_silinder', 'Hidrostatik Silinder Terakhir', 'bulan_tahun', 'N']],
    EEBD: [['durasi_menit', 'Durasi (menit)', 'angka', 'Y'], ['tekanan_bar', 'Tekanan (bar)', 'angka', 'N'], ['kondisi_hood', 'Kondisi Hood & Masker', 'dropdown', 'Y', ['Baik', 'Perlu Ganti']]],
    LIFEBOAT: [['tipe_sekoci', 'Tipe Sekoci', 'dropdown', 'Y', ['Totally Enclosed', 'Free-Fall', 'Open']], ['kapasitas_orang', 'Kapasitas (Orang)', 'angka', 'Y'], ['uji_beban', 'Uji Beban (Load Test) Lulus', 'ya_tidak', 'N'], ['uji_mesin', 'Uji Mesin Lulus', 'ya_tidak', 'N']]
  },
  katalogKustom: {
    ILR: [['interval_servis', 'Interval Servis', 'dropdown', 'N', ['12 Bulan (Tahunan)', '30 Bulan (Extended)']], ['tekanan_kerja', 'Tekanan Kerja', 'teks', 'N']],
    HRU: [['masa_pakai_bulan', 'Masa Pakai (bulan)', 'angka', 'N']],
    APAR: [['media', 'Media Pemadam', 'dropdown', 'N', ['Dry Powder ABC', 'CO2', 'Foam AFFF', 'Water']]],
    SCBA: [['volume_liter', 'Volume Silinder (L)', 'angka', 'N']],
    EEBD: [['durasi_menit', 'Durasi (menit)', 'angka', 'N']],
    LIFEBOAT: [['tipe_sekoci', 'Tipe Sekoci', 'dropdown', 'N', ['Totally Enclosed', 'Free-Fall', 'Open']]]
  },
  penomoran: [
    { id: 'JO', nama: 'Job Order', format: 'JO-{TAHUN}-{NO:3}', reset: 'TAHUNAN' },
    { id: 'SRT-PM', nama: 'Surat Permohonan', format: '{NO:3}/SRT-PM/{ROMAWI}/{TAHUN}', reset: 'TAHUNAN' },
    { id: 'SRT-KL', nama: 'Surat Keluar', format: '{NO:3}/SRT-KL/{ROMAWI}/{TAHUN}', reset: 'TAHUNAN' },
    { id: 'QUO', nama: 'Penawaran (Quotation)', format: 'QT-NJM-{THN}{NO:3}', reset: 'TAHUNAN' },
    { id: 'INV', nama: 'Invoice', format: 'INV-NJM-{THN}{NO:3}', reset: 'TAHUNAN' }
  ],
  pengaturan: [
    ['NAMA_PERUSAHAAN', 'PT. Nurandipa Jasa Maritim', 'Nama resmi perusahaan'],
    ['NAMA_SINGKAT', 'NJM Marine', 'Nama singkat di menu'],
    ['CABANG', 'Tanah Bumbu', 'Lokasi stasiun'],
    ['KODE_STASIUN', 'NJM-TB-01', 'Kode stasiun layanan'],
    ['TAGLINE', 'Approved Life-Saving Appliances (LSA) & Fire-Fighting Appliances (FFA) Service Station', 'Keterangan di kop'],
    ['ALAMAT', 'Jl. Pelabuhan Samudera, Tanah Bumbu, Kalimantan Selatan', 'Alamat bengkel'],
    ['TELEPON', '+62 518 22410', 'Telepon kantor'],
    ['EMAIL', 'ops@nurandipamaritim.co.id', 'Email kontak'],
    ['PENANDATANGAN', 'Capt. Hendra Wijaya', 'Nama pejabat penanda tangan sertifikat'],
    ['JABATAN_TTD', 'Director / Quality Control Officer', 'Jabatan penanda tangan'],
    ['LOGO_ID', '', 'ID berkas logo di Google Drive'],
    ['KOP_ID', '', 'ID berkas kop surat'],
    ['TTD_ID', '', 'ID berkas gambar tanda tangan / stempel (opsional)'],
    ['APP_URL', '', 'Alamat aplikasi (GitHub Pages) untuk QR verifikasi'],
    ['PPN_PERSEN', '11', 'PPN bawaan penawaran/invoice (%)'],
    ['JATUH_TEMPO_HARI', '30', 'Jatuh tempo invoice (hari)'],
    ['NOTIF_REVIEW', 'Y', 'Email ke Direktur saat ada item menunggu review'],
    ['NOTIF_REVISI', 'Y', 'Email ke teknisi saat diminta revisi'],
    ['NOTIF_STOK', 'Y', 'Email ke Admin saat stok di bawah minimum'],
    ['NOTIF_KEDALUWARSA', 'Y', 'Pengingat sertifikat jatuh tempo 30 hari'],
    ['TEKS_SERTIFIKAT', 'This is to certify that the above-mentioned equipment has been thoroughly inspected, tested and serviced in accordance with the manufacturer\'s manual and applicable IMO requirements by authorized technicians of PT. Nurandipa Jasa Maritim.', 'Paragraf pernyataan sertifikat']
  ],
  pilihanHasil: [['LULUS', 'Lulus / Layak'], ['PERBAIKAN', 'Perlu Perbaikan'], ['AFKIR', 'Tidak Layak (Afkir)']],
  jenisInstansi: ['Biro Klasifikasi', 'Syahbandar', 'KSOP', 'Lainnya'],
  kategoriBahan: ['LSA', 'FFA', 'Umum']
};

/* Definisi formulir bawaan. TETAP = kolom tabel utama, KUSTOM = disimpan di Nilai_Kustom. */
CC.formBawaan = function (jenisList) {
  var F = [], K = [], P = [], u = 0;
  function form(kode, nama, jenis, entitas) { F.push({ id: kode, nama: nama, jenis: jenis, entitas: entitas, urutan: F.length + 1, aktif: 'Y' }); }
  function kolom(fk, kode, label, tipe, wajib, sumber, opsi, terkunci, bantuan) {
    var id = fk + '.' + kode;
    K.push({ id: id, form_kode: fk, kode: kode, label: label, tipe: tipe, wajib: wajib || 'N', urutan: ++u, bawaan: '', aktif: 'Y', sumber: sumber || 'TETAP', bantuan: bantuan || '', terkunci: terkunci || 'N' });
    (opsi || []).forEach(function (o, i) { var nilai = Array.isArray(o) ? o[0] : o, label2 = Array.isArray(o) ? o[1] : o; P.push({ id: id + ':' + i, kolom_id: id, nilai: nilai, label: label2, urutan: i + 1, aktif: 'Y' }); });
  }
  (jenisList || CC.SEED.jenis).forEach(function (j) {
    var fi = 'inspeksi_' + j.id; u = 0;
    form(fi, 'Formulir Inspeksi — ' + j.id, 'INSPEKSI', 'Detail_Inspeksi');
    kolom(fi, 'katalog_id', 'Model / Katalog Alat', 'relasi_katalog', 'N');
    kolom(fi, 'nomor_seri', 'Nomor Seri', 'teks', j.level_terbit === 'SERI' ? 'Y' : 'N', 'TETAP', null, j.level_terbit === 'SERI' ? 'Y' : 'N', j.level_terbit === 'SERI' ? 'Satu sertifikat diterbitkan untuk setiap nomor seri.' : '');
    kolom(fi, 'lokasi_unit', 'Lokasi di Kapal', 'teks', 'N');
    kolom(fi, 'bulan_produksi', 'Bulan-Tahun Produksi', 'bulan_tahun', 'Y');
    kolom(fi, 'tanggal_inspeksi', 'Tanggal Inspeksi', 'tanggal', 'N');
    kolom(fi, 'hasil', 'Hasil Pengujian', 'dropdown', 'Y', 'TETAP', CC.SEED.pilihanHasil, 'Y', 'Hanya unit dengan hasil "Lulus / Layak" yang diterbitkan sertifikat.');
    (CC.SEED.inspeksiKustom[j.id] || []).forEach(function (c) { kolom(fi, c[0], c[1], c[2], c[3], 'KUSTOM', c[4]); });
    kolom(fi, 'komponen_diganti', 'Komponen Diganti', 'teks_panjang', 'N');
    kolom(fi, 'catatan', 'Catatan Teknisi', 'teks_panjang', 'N');
    kolom(fi, 'foto', 'Foto Bukti Inspeksi', 'unggah_file', 'N');

    var fk = 'katalog_' + j.id; u = 0;
    form(fk, 'Katalog — ' + j.id, 'KATALOG', 'Katalog_' + j.id);
    kolom(fk, 'kode', 'Kode', 'teks', 'Y', 'TETAP', null, 'Y');
    kolom(fk, 'nama', 'Nama Alat', 'teks', 'Y', 'TETAP', null, 'Y');
    kolom(fk, 'merk', 'Merk / Produsen', 'teks', 'N');
    kolom(fk, 'model', 'Model', 'teks', 'N');
    kolom(fk, 'kapasitas', 'Kapasitas', 'teks', 'N');
    kolom(fk, 'harga_dasar', 'Harga Dasar (Rp)', 'angka', 'N');
    (CC.SEED.katalogKustom[j.id] || []).forEach(function (c) { kolom(fk, c[0], c[1], c[2], c[3], 'KUSTOM', c[4]); });
    kolom(fk, 'keterangan', 'Keterangan', 'teks_panjang', 'N');
  });
  u = 0; form('kapal', 'Data Kapal', 'MASTER', 'Kapal');
  kolom('kapal', 'nama', 'Nama Kapal', 'teks', 'Y', 'TETAP', null, 'Y'); kolom('kapal', 'imo', 'IMO Number', 'teks', 'N');
  kolom('kapal', 'gt', 'GT (Gross Tonnage)', 'angka', 'N'); kolom('kapal', 'bendera', 'Bendera', 'teks', 'N'); kolom('kapal', 'call_sign', 'Call Sign', 'teks', 'N');
  kolom('kapal', 'jenis_kapal', 'Jenis Kapal', 'dropdown', 'N', 'TETAP', ['Bulk Carrier', 'General Cargo', 'Tanker', 'Tug Boat', 'Tongkang (Barge)', 'Ferry / Ro-Ro', 'Kapal Penumpang', 'Lainnya']);
  kolom('kapal', 'klien_id', 'Perusahaan Pemilik (Klien)', 'relasi_klien', 'Y', 'TETAP', null, 'Y');
  u = 0; form('klien', 'Data Klien', 'MASTER', 'Klien');
  kolom('klien', 'nama', 'Nama Perusahaan Pelayaran', 'teks', 'Y', 'TETAP', null, 'Y'); kolom('klien', 'alamat', 'Alamat', 'teks_panjang', 'N');
  kolom('klien', 'kota', 'Kota', 'teks', 'N'); kolom('klien', 'pic', 'PIC', 'teks', 'N'); kolom('klien', 'hp', 'No. HP / WA', 'teks', 'N');
  kolom('klien', 'email', 'Email', 'teks', 'N'); kolom('klien', 'npwp', 'NPWP', 'teks', 'N');
  u = 0; form('instansi', 'Data Instansi', 'MASTER', 'Instansi');
  kolom('instansi', 'nama', 'Nama Instansi', 'teks', 'Y', 'TETAP', null, 'Y'); kolom('instansi', 'jenis', 'Jenis', 'dropdown', 'Y', 'TETAP', CC.SEED.jenisInstansi);
  kolom('instansi', 'kepada', 'Ditujukan Kepada (Yth.)', 'teks', 'N'); kolom('instansi', 'alamat', 'Alamat', 'teks_panjang', 'N'); kolom('instansi', 'kota', 'Kota', 'teks', 'N');
  u = 0; form('bahan', 'Data Bahan Workshop', 'MASTER', 'Bahan');
  kolom('bahan', 'kode', 'Kode / SKU', 'teks', 'N'); kolom('bahan', 'nama', 'Nama Bahan', 'teks', 'Y', 'TETAP', null, 'Y');
  kolom('bahan', 'satuan', 'Satuan', 'dropdown', 'Y', 'TETAP', ['Pcs', 'Set', 'Kg', 'Liter', 'Roll', 'Tabung', 'Meter', 'Box']);
  kolom('bahan', 'kategori', 'Kategori', 'dropdown', 'N', 'TETAP', CC.SEED.kategoriBahan); kolom('bahan', 'stok_minimum', 'Stok Minimum', 'angka', 'Y');
  kolom('bahan', 'keterangan', 'Keterangan', 'teks_panjang', 'N');
  u = 0; form('job_order', 'Job Order', 'MASTER', 'Job_Order');
  kolom('job_order', 'kapal_id', 'Kapal', 'relasi_kapal', 'Y', 'TETAP', null, 'Y'); kolom('job_order', 'jenis_alat', 'Jenis Alat Dikerjakan', 'relasi_jenis', 'Y', 'TETAP', null, 'Y');
  kolom('job_order', 'teknisi', 'Teknisi Ditugaskan', 'relasi_teknisi', 'Y', 'TETAP', null, 'Y'); kolom('job_order', 'jadwal', 'Jadwal Inspeksi', 'tanggal', 'Y');
  kolom('job_order', 'lokasi', 'Lokasi Pekerjaan', 'teks', 'N', 'TETAP', null, 'N', 'Misal: Workshop Tanah Bumbu / Pelabuhan Batulicin'); kolom('job_order', 'catatan', 'Catatan', 'teks_panjang', 'N');
  u = 0; form('penawaran', 'Penawaran', 'PENAWARAN', 'Penawaran_Invoice');
  kolom('penawaran', 'kapal_id', 'Kapal', 'relasi_kapal', 'Y', 'TETAP', null, 'Y'); kolom('penawaran', 'tanggal', 'Tanggal', 'tanggal', 'Y');
  kolom('penawaran', 'catatan', 'Catatan / Syarat', 'teks_panjang', 'N');
  return { form: F, kolom: K, pilihan: P };
};
