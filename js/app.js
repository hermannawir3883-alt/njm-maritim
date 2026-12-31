/* ============================================================================
 * app.js — titik mulai aplikasi. Urutan boot (gas-scale-turbo2 §4.3):
 *  1. Sesi tersimpan + boot tersimpan → shell & halaman langsung tampil (0 menunggu),
 *     auth.boot disegarkan diam-diam di latar.
 *  2. Sesi tanpa boot tersimpan → satu panggilan auth.boot, lalu tampil.
 *  3. Tanpa sesi → halaman masuk (mesin GAS dipanaskan selagi pengguna memilih akun).
 * Juga: penjaga perubahan belum disimpan, aksesibilitas keyboard, service worker.
 * ========================================================================== */
(function (w) {
  'use strict';
  var akar = document.getElementById('app');

  function splash(pesan) {
    var s = akar.querySelector('.splash small');
    if (s) { s.textContent = pesan || 'Memuat ruang kerja…'; return; }
    akar.innerHTML = '<div class="splash" role="status"><div><span class="logo besar">NJM</span><b>PT. Nurandipa Jasa Maritim</b><small>' + U.esc(pesan || 'Memuat ruang kerja…') + '</small><span class="titik-muat"><i></i><i></i><i></i></span></div></div>';
  }
  function galatBoot(er) {
    akar.innerHTML = '<div class="layar-masuk"><div class="kartu-masuk">' + U.kosong('Tidak dapat memuat aplikasi', (er && er.message) || 'Periksa koneksi internet.') + '<div class="baris-flex" style="justify-content:center;margin-top:8px"><button class="tbl" id="ulang-boot">' + U.ikon('refresh') + 'Coba lagi</button><button class="tbl hantu" id="keluar-boot">Keluar</button></div></div></div>';
    document.getElementById('ulang-boot').onclick = function () { location.reload(); };
    document.getElementById('keluar-boot').onclick = function () { Sesi.hapus(); Router.ke('masuk'); };
  }

  function mulai() {
    var r = Router.parse(), publik = r.id === 'v' || r.id === 'verifikasi';
    w.addEventListener('hashchange', jagaPindah);
    if (publik) { Router.tampilkan(); return; }
    if (!Sesi.muat()) { Router.tampilkan(); return; }
    var lama = Sesi.bootTersimpan();
    if (lama) {                                   // F5 tanpa menunggu server
      Sesi.terapkanBoot(lama); Data.pulihkanSesi(); Router.tampilkan();
      Sesi.muatUlangBoot().catch(function (er) { if (er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message); });
      siapJalan(); return;
    }
    splash();
    API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
      Sesi.terapkanBoot(b); Data.pulihkanSesi(); Router.tampilkan(); siapJalan();
    }, function (er) {
      if (er.code === 'AUTH_REQUIRED' || er.code === 'FORBIDDEN') { Sesi.hapus(); UI.toast(er.message, 'peringatan'); Router.tampilkan(); }
      else galatBoot(er);
    });
  }
  function siapJalan() {
    Notif.mulai();
    if (siapJalan.sudah) return; siapJalan.sudah = true;
    // ambil lebih dulu data semua menu peran ini saat idle (digabung per 10 aksi dalam satu batch)
    try {
      var daftar = (Sesi.boot.menu || []).reduce(function (a, m) { var d = Router.hal[m.id]; return d && d.muat ? a.concat(d.muat({}, '')) : a; }, []);
      Data.prefetch(daftar);
    } catch (e) { }
  }

  w.App = { siapJalan: function () { siapJalan.sudah = false; siapJalan(); } };

  /* -------- penjaga: perubahan belum disimpan */
  function jagaPindah(e) {
    var st = Router.ctx && Router.ctx.st, lama = ((e && e.oldURL) || '').split('#')[1] || '';
    var jalurLama = lama.replace(/^\/?/, '').split('?')[0];
    if (st && st.kotor && Router.aktif && jalurLama !== Router.parse().jalur) {
      var tujuan = location.hash;
      history.replaceState(null, '', '#' + lama);          // kembalikan alamat tanpa memicu hashchange
      UI.konfirmasi('Tinggalkan halaman?', 'Ada perubahan yang belum disimpan. Bila keluar sekarang, perubahan tersebut hilang.', { label: 'Tinggalkan', bahaya: true }).then(function (ya) {
        if (!ya) return;
        st.kotor = false; st.ubah = {};
        location.hash = tujuan;
      });
      return;
    }
    Router.tampilkan();
  }
  w.addEventListener('beforeunload', function (e) { var st = Router.ctx && Router.ctx.st; if (st && st.kotor) { e.preventDefault(); e.returnValue = ''; } });

  /* -------- aksesibilitas: elemen role=button bisa ditekan Enter/Spasi */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target; if (!t || !t.matches || !t.matches('[role=button][data-aksi], tr[data-aksi], .baris-kolom[data-aksi]')) return;
    e.preventDefault(); t.click();
  });

  /* -------- pita mode demo: atur ulang data contoh */
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('.pita-demo')) return;
    UI.konfirmasi('Atur ulang data demo?', 'Semua data contoh di perangkat ini dikembalikan seperti semula dan Anda keluar dari sesi demo.', { label: 'Atur ulang', bahaya: true }).then(function (ya) { if (ya) Demo.reset(); });
  });

  /* -------- status jaringan */
  w.addEventListener('offline', function () { UI.toast('Perangkat offline. Data yang sudah dibuka tetap bisa dilihat; penyimpanan menunggu koneksi.', 'peringatan', 6000); });
  w.addEventListener('online', function () { UI.toast('Koneksi kembali.', 'sukses'); if (Sesi.token && Router.aktif && !Router.aktif.tanpaShell) Router.segarkanDiam(); });

  /* -------- service worker (aset saja; API GAS tidak pernah di-cache) */
  if ('serviceWorker' in navigator && /^https:|localhost|127\.0\.0\.1/.test(location.href) && !/[?&]nosw\b/.test(location.search)) {
    w.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        reg.addEventListener('updatefound', function () {
          var n = reg.installing; if (!n) return;
          n.addEventListener('statechange', function () { if (n.state === 'installed' && navigator.serviceWorker.controller) UI.toast('Versi baru aplikasi tersedia. Muat ulang halaman untuk memakainya.', 'info', 9000); });
        });
      }).catch(function () { });
    });
  }

  /* -------- jalankan */
  if (w.MODE_DEMO) {
    splash('Menyiapkan mode demo…');
    Demo.muat().then(mulai, function (er) { galatBoot(er); });
  } else {
    API.hangatkan('boot');
    mulai();
  }
})(window);
