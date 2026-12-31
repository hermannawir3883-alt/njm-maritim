/* hal-masuk.js — halaman masuk (Google Sign-In / akses darurat / demo) dan verifikasi publik sertifikat */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var LOGO_G = '<svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

  function selesaiMasuk() { Shell.ada = false; Router.ke('dasbor'); if (w.App) setTimeout(App.siapJalan, 400); else Notif.mulai(); }
  function gagal(er, btn) { UI.galat(er); if (btn) btn.disabled = false; }

  Router.daftar('masuk', {
    judul: 'Masuk', publik: true, tanpaShell: true,
    render: function (ctx) {
      API.hangatkan('masuk');
      return Q('auth.config', {}, { ttl: 600000 }).catch(function () { return {}; }).then(function (c) {
        var demo = w.MODE_DEMO;
        ctx.el.innerHTML = '<div class="layar-masuk"><div class="kartu-masuk"><span class="logo besar" style="margin:0 auto">' + (c.logo ? '<img src="https://drive.google.com/thumbnail?id=' + esc(c.logo) + '&sz=w200" alt="" onerror="this.remove()">' : '') + 'NJM</span><h1>' + esc(c.nama || 'PT. Nurandipa Jasa Maritim') + '</h1><p class="sub">' + esc(c.cabang || 'Tanah Bumbu') + ' — Stasiun Layanan Keselamatan Maritim<br>(LSA &amp; FFA)</p>' +
          (demo ? '<div class="catatan peringatan" style="margin-top:24px;text-align:left">' + ik('info') + '<span><b>Mode demo.</b> Alamat server belum diisi di <code>js/config.js</code>. Pilih peran untuk mencoba aplikasi dengan data contoh yang tersimpan di perangkat ini.</span></div><div class="peran-demo">' + [['SUPERADMIN', 'Superadmin', 'Operator'], ['DIREKTUR', 'Direktur / QC', 'Review & approval'], ['TEKNISI', 'Teknisi', 'Inspeksi lapangan'], ['ADMIN', 'Admin & Keuangan', 'Penawaran & invoice']].map(function (p) { return '<button data-aksi="demo" data-peran="' + p[0] + '"><b>' + p[1] + '</b><small>' + p[2] + '</small></button>'; }).join('') + '</div>'
            : (c.googleClientId ? '<div id="gsi-wadah" aria-live="polite"><button class="tbl-google" disabled>' + LOGO_G + '<span>Memuat Masuk dengan Google…</span></button></div>' : '<button class="tbl-google" data-aksi="tanpaGoogle">' + LOGO_G + '<span>Masuk dengan Google</span></button>')) +
          (demo ? '' : '<div id="darurat" hidden><form class="form-darurat" data-aksi="darurat"><div class="catatan info">' + ik('shield-check') + '<span>Akses darurat khusus Superadmin, dipakai saat pertama kali memasang aplikasi atau bila login Google bermasalah.</span></div><div class="isian"><label for="du">Nama pengguna</label><input id="du" autocomplete="username" value="darurat"></div><div class="isian"><label for="ds">Kata sandi</label><input id="ds" type="password" autocomplete="current-password"></div><button class="tbl besar" type="submit">' + ik('login') + 'Masuk</button></form></div><p style="margin-top:18px"><button class="tbl-teks kecil" data-aksi="bukaDarurat">Akses darurat (Superadmin)</button></p>') +
          '<div class="kaki-masuk">Ruang Kerja Operasional Internal • Khusus Personel Berwenang</div></div></div>';
        if (!demo && c.googleClientId) ctx.nanti(function () { pasangGoogle(c.googleClientId); });
        if (!demo && !c.googleClientId && c.nama) ctx.nanti(function () { var d = document.getElementById('darurat'); if (d) d.hidden = false; });
        ctx.aksi({
          demo: function (b) { b.disabled = true; Sesi.masuk('auth.demo', { peran: b.getAttribute('data-peran') }).then(selesaiMasuk, function (e) { gagal(e, b); }); },
          bukaDarurat: function () { var d = document.getElementById('darurat'); d.hidden = !d.hidden; if (!d.hidden) document.getElementById('ds').focus(); },
          tanpaGoogle: function () { UI.toast('Login Google belum diaktifkan. Superadmin: masuk dengan akses darurat lalu isi Client ID di Pengaturan Aplikasi → Integrasi.', 'peringatan', 8000); var d = document.getElementById('darurat'); if (d) d.hidden = false; },
          darurat: function (f) {
            var btn = f.querySelector('button[type=submit]');
            UI.sibuk(btn, Sesi.masuk('auth.darurat', { username: f.querySelector('#du').value, sandi: f.querySelector('#ds').value })).then(selesaiMasuk, function (e) { UI.galat(e); f.querySelector('#ds').select(); });
          }
        });
      });
    }
  });
  function pasangGoogle(cid) {
    var mulai = function () {
      try {
        google.accounts.id.initialize({ client_id: cid, callback: function (r) { var wd = document.getElementById('gsi-wadah'); if (wd) wd.innerHTML = '<button class="tbl-google" disabled>' + ik('refresh', 'putar') + '<span>Memeriksa akun…</span></button>'; Sesi.masuk('auth.google', { credential: r.credential }).then(selesaiMasuk, function (e) { UI.galat(e); Router.tampilkan(); }); }, ux_mode: 'popup', auto_select: false, itp_support: true });
        var wd = document.getElementById('gsi-wadah'); if (!wd) return; wd.innerHTML = '';
        google.accounts.id.renderButton(wd, { theme: 'outline', size: 'large', text: 'signin_with', shape: 'rectangular', width: Math.min(460, wd.clientWidth || 320), locale: 'id', logo_alignment: 'center' });
      } catch (e) { UI.toast('Gagal memuat login Google: ' + e.message, 'galat'); }
    };
    if (w.google && w.google.accounts) return mulai();
    var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.defer = true; s.onload = mulai;
    s.onerror = function () { var wd = document.getElementById('gsi-wadah'); if (wd) wd.innerHTML = '<div class="catatan bahaya">' + ik('offline') + '<span>Tidak dapat memuat layanan Google. Periksa koneksi lalu muat ulang halaman.</span></div>'; };
    document.head.appendChild(s);
  }

  Router.daftar('verifikasi', {
    judul: 'Verifikasi Sertifikat', publik: true, tanpaShell: true,
    render: function (ctx) {
      var kode = Router.parse().param || ctx.param;
      return Q('verif.cek', { kode: kode }).then(function (r) {
        var sah = r.valid, warna = sah ? 'p-hijau' : 'p-merah', label = sah ? 'SERTIFIKAT SAH' : (r.status === 'KEDALUWARSA' ? 'SERTIFIKAT KEDALUWARSA' : r.status === 'DICABUT' ? 'SERTIFIKAT DICABUT' : 'TIDAK DITEMUKAN');
        var baris = r.nomor ? [['Nomor Sertifikat', r.nomor], ['Jenis Alat', r.jenis], ['Kapal', r.kapal + (r.imo ? ' (IMO ' + r.imo + ')' : '')], r.nomor_seri ? ['Nomor Seri', r.nomor_seri] : ['Jumlah Unit', r.jumlah_unit + ' unit'], ['Tanggal Terbit', r.terbit], ['Berlaku Sampai', r.berlaku], ['Disetujui QC', r.disetujui]] : [];
        ctx.el.innerHTML = '<div class="verif"><div class="kartu"><div class="baris-flex"><span class="logo">NJM</span><div><b>' + esc(r.perusahaan || 'PT. Nurandipa Jasa Maritim') + '</b><div class="redup kecil">' + esc(r.cabang || '') + ' — Verifikasi keaslian sertifikat</div></div></div><div style="margin-top:20px"><span class="pil ' + warna + '" style="font-size:14px;padding:6px 16px">' + ik(sah ? 'shield-check' : 'alert', 'k') + label + '</span></div>' + (r.pesan ? '<p style="margin-top:12px">' + esc(r.pesan) + '</p>' : '') + (baris.length ? '<dl>' + baris.map(function (b) { return '<dt>' + esc(b[0]) + '</dt><dd>' + esc(b[1]) + '</dd>'; }).join('') + '</dl>' : '') + '<p class="redup kecil" style="margin-top:16px">Diperiksa ' + esc(BS.tglIndo(new Date())) + '. Data dibaca langsung dari sistem penerbitan.</p></div></div>';
      }, function (e) { ctx.el.innerHTML = '<div class="verif"><div class="kartu">' + U.kosong('Verifikasi gagal', e.message) + '</div></div>'; });
    }
  });
})(window);
