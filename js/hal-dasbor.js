/* hal-dasbor.js — dasbor 3 kolom persis gambar referensi: banner sapaan, jenis alat aktif,
 * progres job order, kalender jadwal, job baru, stok menipis. Varian teknisi: kartu tugas. */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  function namaDepan(n) { n = String(n || '').replace(/^(capt\.?|ir\.?|dr\.?)\s+/i, ''); return n.split(/\s+/)[0] || n; }

  Router.daftar('dasbor', {
    judul: 'Dasbor', kerangka: 'dasbor', panel: true,
    muat: function () { return [['dash.data', {}]]; },
    render: function (ctx) {
      return Q('dash.data', {}).then(function (d) {
        if (ctx.basi()) return;
        var me = Sesi.boot.me, peran = me.peran, r = d.ringkas, st = ctx.st;
        var teks, tombol, tujuan;
        if (peran === 'TEKNISI') { teks = 'Anda memiliki ' + r.tugas + ' perintah kerja aktif' + (r.revisi ? ' dan ' + r.revisi + ' perlu revisi' : '') + '. Selamat bekerja dengan aman.'; tombol = 'Mulai Inspeksi'; tujuan = 'job'; }
        else if (Sesi.boleh(R.QC)) { teks = 'Ada ' + r.review + ' sertifikat menunggu review. ' + (r.stokMinus ? r.stokMinus + ' pemakaian bahan menunggu persetujuan stok minus. ' : '') + 'Mari mulai.'; tombol = 'Tinjau'; tujuan = 'review'; }
        else { teks = r.joAktif + ' job order aktif dengan ' + r.unitAktif + ' unit alat. ' + (d.keuangan ? d.keuangan.invoiceBelum + ' invoice belum lunas.' : ''); tombol = 'Lihat Job Order'; tujuan = 'job'; }
        var h = '<section class="banner"><div class="teks"><h1>' + U.sapa() + ', ' + esc(namaDepan(me.nama)) + '</h1><p>' + esc(teks) + '</p><a class="tbl putih" href="#/' + tujuan + '">' + esc(tombol) + '</a></div><div class="ilustrasi">' + Komponen.ilustrasi() + '</div></section>';
        if (peran === 'TEKNISI') {
          h += '<div class="grid2 tetap" style="margin-top:22px"><div class="kartu"><div class="baris-flex"><span class="redup">Tugas Aktif</span><span class="spasi"></span><span class="pil p-biru">Aktif</span></div><b style="font:700 30px var(--f-judul);display:block;margin-top:10px">' + r.tugas + '</b></div><div class="kartu"><div class="baris-flex"><span class="redup">Perlu Revisi</span><span class="spasi"></span><span class="pil p-merah">Tindakan</span></div><b style="font:700 30px var(--f-judul);display:block;margin-top:10px">' + r.revisi + '</b></div></div>';
          h += '<div class="bagian-kepala"><h2>Perintah Kerja Saya</h2><a class="tbl-pil" href="#/job">Lihat Semua</a></div>';
          h += (d.tugasSaya || []).length ? '<div class="grid-kartu">' + d.tugasSaya.slice(0, 8).map(function (j) {
            var cta = j.status === 'REVISI' ? '<a class="tbl garis-merah" style="width:100%" href="#/job/' + j.id + '">Lihat Catatan QC</a>' : j.status === 'MENUNGGU_REVIEW' ? '<a class="tbl lembut" style="width:100%" href="#/job/' + j.id + '">Lihat Detail</a>' : j.unit ? '<a class="tbl" style="width:100%" href="#/job/' + j.id + '">Lanjutkan Inspeksi</a>' : '<a class="tbl garis" style="width:100%" href="#/job/' + j.id + '">Mulai Inspeksi</a>';
            return '<div class="kartu" style="display:grid;gap:8px"><div class="baris-flex"><b style="color:var(--primer)" class="num">' + esc(j.nomor) + '</b><span class="spasi"></span>' + U.pil('JO', j.status) + '</div><h3 style="font-size:19px">' + esc(j.kapal) + '</h3><div class="redup">' + esc(j.jenis_alat.join(' & ')) + ' • ' + j.unit + ' unit' + (j.lokasi ? ' • ' + esc(j.lokasi) : '') + '</div><div class="redup kecil">' + ik('calendar', 'k') + ' ' + U.tgl(j.jadwal) + '</div>' + cta + '</div>';
          }).join('') + '</div>' : '<div class="kartu">' + U.kosong('Belum ada tugas', 'Job Order yang ditugaskan kepada Anda akan tampil di sini.') + '</div>';
        } else {
          h += '<div class="bagian-kepala"><h2>Jenis Alat Aktif</h2><a class="tbl-pil biru" href="#/master?tab=Katalog">Lihat Semua</a></div><div class="jenis-baris">' + d.jenis.slice(0, 6).map(function (j) {
            return '<button class="kartu-jenis" data-aksi="jenis" data-kode="' + esc(j.kode) + '">' + Komponen.ikonJenis(j) + '<b>' + esc(j.nama_en && j.nama_en.length < 22 ? j.nama_en : j.kode) + '</b><small>(' + j.aktif + ' job aktif)</small></button>';
          }).join('') + '</div>';
          h += '<div class="bagian-kepala"><h2>Progres Job Order</h2><a class="tbl-pil biru" href="#/job">Lihat Semua</a></div><div class="kartu rapat">' + Komponen.tabel({
            kolom: [{ k: 'kapal', label: 'Nama Kapal', kelas: 'utama' }, { k: 'jenis_alat', label: 'Jenis Alat', kelas: 'sekunder', fmt: function (v) { return esc(v.join(', ')); } }, { k: 'status', label: 'Status', kelas: 'status-sel', fmt: function (v) { return U.status('JO', v); } }, { k: 'id', label: '', kelas: 'aksi sembunyi-hp', fmt: function () { return '<span class="tbl-titik" aria-hidden="true">' + ik('more', 'k') + '</span>'; } }],
            baris: d.progres, aksiBaris: 'bukaJo', pilih: st.pilih || (d.progres.filter(function (j) { return j.status === 'DISETUJUI'; })[0] || {}).id, kelas: 'hp-kartu',
            kosongJudul: 'Belum ada Job Order', kosongPesan: 'Buat Job Order pertama dari tombol Tambah Baru.', kosongTombol: Sesi.boleh(R.KANTOR) ? '<a class="tbl" href="#/job?baru=1">' + ik('plus') + 'Buat Job Order</a>' : ''
          }) + '</div>';
        }
        ctx.el.innerHTML = h;
        // panel kanan
        var pilih = st.hari || Sesi.boot.hariIni || BS.hariIni(), ac = d.acara;
        var p = '<div class="panel-judul kalender-kepala"><h3>Kalender Jadwal</h3><button class="tbl-ikon kecil" data-aksi="minggu" data-arah="-7" aria-label="Minggu sebelumnya" style="background:none">' + ik('chevron-left', 'k') + '</button><button class="tbl-ikon kecil" data-aksi="minggu" data-arah="7" aria-label="Minggu berikutnya" style="background:none">' + ik('chevron-right', 'k') + '</button><span class="tbl-pil">' + ik('calendar', 'k') + esc(BS.formatTanggal(pilih, '[Bulan_ID]').slice(0, 3) + ' ' + String(pilih).slice(0, 4)) + '</span></div>' + Komponen.kalender(pilih, ac);
        var hariIni = ac.filter(function (a) { return a.tanggal === pilih; });
        p += '<div style="margin-top:10px">' + (hariIni.length ? hariIni.map(function (a) { return '<a class="acara" href="#/' + (a.jenis === 'jadwal' ? 'job/' + a.id : 'cetak?id=' + a.id) + '" style="color:inherit"><i class="titik ' + (a.jenis === 'jadwal' ? 't-inspeksi' : 't-telat') + '" style="margin-top:6px"></i><span>' + esc(a.label) + '</span></a>'; }).join('') : '<div class="redup kecil" style="padding:6px 0">Tidak ada agenda pada ' + U.tgl(pilih) + '.</div>') + '</div>';
        if (peran !== 'TEKNISI') {
          p += '<div class="panel-judul"><h3>Job Baru</h3><a class="tbl-pil" href="#/job?status=AKTIF">Lihat Semua</a></div><div class="kotak-panel daftar-orang">' + (d.jobBaru.length ? d.jobBaru.map(function (j) {
            return '<div class="orang"><span class="avatar kecil ' + U.warnaAv(j.kapal) + '">' + esc(U.inisial(j.kapal.replace(/^(MV|KM|TB|BG|MT|SPOB)\s+/i, ''))) + '</span><span class="info"><b>' + esc(j.kapal) + '</b><small>Alat: ' + esc(j.jenis_alat.join(', ')) + '</small></span><span class="aksi-orang"><a class="tbl-ikon kecil biru" href="#/job/' + j.id + '" aria-label="Lihat ' + esc(j.nomor) + '">' + ik('eye', 'k') + '</a>' + (j.hp ? '<a class="tbl-ikon kecil biru" href="tel:' + esc(j.hp) + '" aria-label="Telepon klien">' + ik('phone', 'k') + '</a>' : '') + '</span></div>';
          }).join('') : '<div class="redup kecil">Belum ada job baru.</div>') + '</div>';
          p += '<div class="panel-judul"><h3>Stok Menipis</h3><a class="tbl-pil" href="#/stok">Lihat Semua</a></div>' + (d.stokMenipis.length ? '<div class="stok-mini">' + d.stokMenipis.slice(0, 3).map(function (b) {
            return '<div class="kotak"><b>' + esc(b.nama) + '</b><em>' + BS.ribuan(b.sisa) + ' ' + esc(b.satuan || '') + ' tersisa</em>' + (Sesi.boleh(R.KEU) ? '<a class="tbl kecil" href="#/stok?masuk=' + b.id + '">Catat Masuk</a>' : '') + '</div>';
          }).join('') + '</div>' : '<div class="kotak-panel redup kecil">' + ik('check-circle', 'k') + ' Semua stok di atas minimum.</div>');
        } else {
          p += '<div class="panel-judul"><h3>Catatan</h3></div><div class="kotak-panel kecil" style="line-height:1.6">Simpan draf sesering mungkin. Setelah semua unit diisi, tekan <b>Ajukan Review</b> agar QC dapat memeriksa.</div>';
        }
        ctx.panel.innerHTML = p;
        ctx.aksi({
          jenis: function (b) { Router.ke('job?jenis=' + b.getAttribute('data-kode')); },
          bukaJo: function (tr) { st.pilih = tr.getAttribute('data-id'); Router.ke('job/' + st.pilih); },
          pilihHari: function (b) { st.hari = b.getAttribute('data-tgl'); Router.tampilkan({ diam: true }); },
          minggu: function (b) { st.hari = BS.tambahHari(pilih, +b.getAttribute('data-arah')); Router.tampilkan({ diam: true }); }
        });
        // ambil lebih dulu menu teratas milik peran saat idle
        ctx.nanti(function () {
          var daftar = [];
          Sesi.boot.menu.slice(1, 6).forEach(function (m) { var hd = Router.hal[m.id]; if (hd && hd.muat) daftar = daftar.concat(hd.muat({}, '')); });
          Data.prefetch(daftar);
        });
      });
    }
  });
})(window);
