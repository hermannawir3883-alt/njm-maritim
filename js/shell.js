/* ============================================================================
 * shell.js — kerangka aplikasi 3 kolom (sidebar · ruang kerja · panel kanan),
 * bilah atas (pencarian global + Tambah Baru), versi HP (bilah atas, laci menu,
 * navigasi bawah), lencana notifikasi, halaman profil.
 * ========================================================================== */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var NAV_HP = {
    TEKNISI: [['dasbor', 'Dasbor', 'dashboard'], ['job', 'Tugas Saya', 'clipboard'], ['stok', 'Stok', 'archive'], ['profil', 'Profil', 'user']],
    DIREKTUR: [['dasbor', 'Dasbor', 'dashboard'], ['review', 'Review', 'checklist'], ['job', 'Job Order', 'clipboard'], ['menu', 'Menu', 'menu']],
    ADMIN: [['dasbor', 'Dasbor', 'dashboard'], ['job', 'Job Order', 'clipboard'], ['keuangan', 'Keuangan', 'receipt'], ['menu', 'Menu', 'menu']],
    SUPERADMIN: [['dasbor', 'Dasbor', 'dashboard'], ['job', 'Job Order', 'clipboard'], ['review', 'Review', 'checklist'], ['menu', 'Menu', 'menu']]
  };
  var TAMBAH = [
    ['Job Order baru', 'clipboard', 'job?baru=1', R.KANTOR], ['Kapal', 'ship', 'master?tab=Kapal&baru=1', R.KANTOR], ['Klien', 'building', 'master?tab=Klien&baru=1', R.KANTOR],
    ['Penawaran', 'receipt', 'keuangan?baru=1', R.KEU], ['Bahan Masuk', 'package', 'stok?masuk=1', R.KEU], ['Arsip Sertifikat', 'file-up', 'arsip?unggah=1', R.KANTOR],
    ['Surat Permohonan', 'mail', 'cetak?tab=surat&baru=1', R.KANTOR], ['Pengguna', 'user-plus', 'pengguna?baru=1', R.SA]
  ];
  function logo(b) { return '<span class="logo">' + (b && b.LOGO_ID ? '<img src="https://drive.google.com/thumbnail?id=' + esc(b.LOGO_ID) + '&sz=w120" alt="" onerror="this.remove()">' : '') + 'NJM</span>'; }
  function menuHtml(boot) {
    return '<ul class="menu" role="list">' + boot.menu.map(function (m) { return '<li><a href="#/' + m.id + '" data-menu="' + m.id + '">' + ik(m.ikon) + '<span>' + esc(m.label) + '</span><span class="lencana" data-lencana="' + m.id + '" hidden></span></a></li>'; }).join('') + '</ul>';
  }
  function merek(b) { return '<div class="merek">' + logo(b) + '<div><b>' + esc(b.NAMA_SINGKAT || 'NJM Marine') + '</b><small>' + esc(b.CABANG || 'Tanah Bumbu') + '</small></div></div>'; }

  var Shell = w.Shell = {
    ada: false,
    pastikan: function () { if (!this.ada) this.gambar(); },
    gambar: function () {
      var boot = Sesi.boot, b = boot.branding || {}, me = boot.me, akar = document.getElementById('app'), peran = me.peran;
      var tambah = TAMBAH.filter(function (t) { return Sesi.boleh(t[3]); });
      akar.innerHTML = '<div class="cangkang"><aside class="sidebar" aria-label="Navigasi utama">' + merek(b) + menuHtml(boot) + '<button class="keluar" data-keluar>' + ik('logout') + '<span>Keluar</span></button></aside>' +
        '<div class="kerja" id="kerja"><main class="tengah" id="tengah"><div class="atas"><div class="cari" role="search"><input id="cari-global" type="search" placeholder="Cari kapal, IMO, nomor JO, nomor seri, atau sertifikat…" autocomplete="off" aria-label="Pencarian global">' + ik('search') + '<div class="hasil-cari" id="hasil-cari" hidden></div></div>' +
        (tambah.length ? '<div class="kanan-atas"><div class="menu-turun"><button class="tbl besar" id="tbl-tambah" aria-haspopup="true" aria-expanded="false">' + ik('plus') + '<span>Tambah Baru</span>' + ik('chevron-down', 'k') + '</button><div class="isi-turun" id="isi-tambah" hidden>' + tambah.map(function (t) { return '<a href="#/' + t[2] + '">' + ik(t[1]) + esc(t[0]) + '</a>'; }).join('') + '</div></div></div>' : '') +
        '</div><div id="isi"></div></main><aside class="panel" id="panel" aria-label="Panel informasi"><div class="profil"><a class="tbl-ikon" href="#/' + (peran === 'SUPERADMIN' ? 'aplikasi' : 'profil') + '" aria-label="Pengaturan">' + ik('settings') + '</a><div class="menu-turun"><button class="tbl-ikon" id="tbl-lonceng" aria-label="Notifikasi">' + ik('bell') + '<i class="titik-notif" hidden></i></button><div class="isi-turun" id="isi-lonceng" hidden style="left:-60px;right:auto;min-width:270px"></div></div><div class="nama"><b>' + esc(me.nama) + '</b><a href="#/profil">Lihat profil</a></div><span class="avatar ' + U.warnaAv(me.nama) + '">' + esc(me.inisial || U.inisial(me.nama)) + '</span></div><div id="panel-isi"></div></aside></div></div>' +
        '<header class="atas-hp"><button class="tbl-ikon" data-laci aria-label="Buka menu">' + ik('menu', 'b') + '</button><h1 id="judul-hp">Dasbor</h1><button class="tbl-ikon" data-lonceng-hp aria-label="Notifikasi">' + ik('bell', 'b') + '<i class="titik-notif" hidden></i></button></header>' +
        '<nav class="nav-hp" aria-label="Navigasi bawah">' + (NAV_HP[peran] || NAV_HP.ADMIN).filter(function (n) { return n[0] === 'menu' || n[0] === 'profil' || Sesi.punyaMenu(n[0]); }).map(function (n) { return n[0] === 'menu' ? '<a href="#" data-laci>' + ik(n[2]) + '<span>' + n[1] + '</span></a>' : '<a href="#/' + n[0] + '" data-nav="' + n[0] + '">' + ik(n[2]) + '<span>' + n[1] + '</span><span class="lencana" data-lencana-hp="' + n[0] + '" hidden></span></a>'; }).join('') + '</nav>' +
        '<div class="laci-menu-lapis" hidden></div><aside class="laci-menu" hidden aria-label="Menu">' + merek(b) + menuHtml(boot) + '<a class="keluar" href="#/profil">' + ik('user') + '<span>Profil Saya</span></a><button class="keluar" data-keluar>' + ik('logout') + '<span>Keluar</span></button></aside>';
      this.ada = true;
      this.pasangPerilaku();
      this.lencana(boot.badge);
      if (w.MODE_DEMO && !document.querySelector('.pita-demo')) document.body.insertAdjacentHTML('beforeend', '<button type="button" class="pita-demo" title="Ketuk untuk mengatur ulang data contoh">MODE DEMO<span class="panjang"> — data contoh di perangkat ini</span></button>');
    },
    bongkar: function () { U.$$('.lapis, .laci, .laci-lapis').forEach(function (e) { e.remove(); }); if (this.ada) { document.getElementById('app').innerHTML = ''; U.$$('.atas-hp,.nav-hp,.laci-menu,.laci-menu-lapis').forEach(function (e) { e.remove(); }); this.ada = false; } },
    pasangPerilaku: function () {
      var self = this;
      U.$$('[data-keluar]').forEach(function (b) { b.onclick = function () { UI.konfirmasi('Keluar dari aplikasi?', 'Anda perlu masuk lagi untuk membuka aplikasi.', { label: 'Keluar' }).then(function (ya) { if (!ya) return; Sesi.hapus(); self.bongkar(); Router.ke('masuk'); }); }; });
      U.$$('[data-laci]').forEach(function (b) { b.onclick = function (e) { e.preventDefault(); self.bukaLaci(); }; });
      var lapis = U.$('.laci-menu-lapis'); if (lapis) lapis.onclick = function () { self.tutupLaci(); };
      var tt = U.$('#tbl-tambah'), it = U.$('#isi-tambah');
      if (tt) { tt.onclick = function (e) { e.stopPropagation(); it.hidden = !it.hidden; tt.setAttribute('aria-expanded', String(!it.hidden)); }; it.onclick = function () { it.hidden = true; }; }
      var tl = U.$('#tbl-lonceng'), il = U.$('#isi-lonceng');
      tl.onclick = function (e) { e.stopPropagation(); il.innerHTML = self.isiNotif(); il.hidden = !il.hidden; };
      il.onclick = function () { il.hidden = true; };
      var lh = U.$('[data-lonceng-hp]'); if (lh) lh.onclick = function () { UI.modal({ judul: 'Notifikasi', isi: '<div class="isi-turun" style="position:static;box-shadow:none;padding:0">' + self.isiNotif() + '</div>', kaki: '' }).el.addEventListener('click', function (e) { if (e.target.closest('a')) this.remove(); }); };
      if (!self._dokumen) {
        self._dokumen = true;
        document.addEventListener('click', function () { U.$$('#isi-tambah, #isi-lonceng, #hasil-cari').forEach(function (x) { x.hidden = true; }); });
      }
      var cari = U.$('#cari-global'), hasil = U.$('#hasil-cari');
      cari.addEventListener('click', function (e) { e.stopPropagation(); });
      cari.addEventListener('input', U.debounce(function () { self.cari(cari.value, hasil); }, 180));
      cari.addEventListener('focus', function () { self.siapkanCari(); if (cari.value) self.cari(cari.value, hasil); });
      cari.addEventListener('keydown', function (e) {
        var item = U.$$('a', hasil), i = item.indexOf(U.$('a.fokus', hasil));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (i >= 0) item[i].classList.remove('fokus'); i = e.key === 'ArrowDown' ? Math.min(item.length - 1, i + 1) : Math.max(0, i - 1); if (item[i]) item[i].classList.add('fokus'); }
        if (e.key === 'Enter' && item.length) { (item[i] || item[0]).click(); hasil.hidden = true; cari.blur(); }
        if (e.key === 'Escape') { hasil.hidden = true; cari.blur(); }
      });
      // prefetch saat kursor/jari mendekati menu (niat) — dipasang sekali
      if (self._niat) return; self._niat = true;
      var niat = {};
      ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
        document.addEventListener(ev, function (e) {
          var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a) return;
          var id = a.getAttribute('href').slice(2).split(/[?\/]/)[0], d = Router.hal[id];
          if (!d || !d.muat || Date.now() - (niat[id] || 0) < 30000) return;
          niat[id] = Date.now(); try { Data.prefetch(d.muat({}, ''), true); } catch (x) { }
        }, { passive: true });
      });
    },
    bukaLaci: function () { var l = U.$('.laci-menu'), p = U.$('.laci-menu-lapis'); if (l) { l.hidden = false; p.hidden = false; } },
    tutupLaci: function () { var l = U.$('.laci-menu'), p = U.$('.laci-menu-lapis'); if (l) { l.hidden = true; p.hidden = true; } },
    aktifkan: function (id) {
      U.$$('[data-menu]').forEach(function (a) { var on = a.getAttribute('data-menu') === id; a.classList.toggle('aktif', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      U.$$('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.getAttribute('data-nav') === id); });
    },
    judul: function (t) { var h = U.$('#judul-hp'); if (h) h.textContent = t || ''; document.title = (t ? t + ' · ' : '') + (((Sesi.boot || {}).branding || {}).NAMA_SINGKAT || 'NJM Marine'); },
    lencana: function (b) {
      b = b || {}; var peran = Sesi.peran();
      var peta = { review: b.review, job: peran === 'TEKNISI' ? b.tugas : b.revisi, stok: (b.stokMinus || 0) + (peran === 'TEKNISI' ? 0 : b.stokMenipis || 0), cetak: b.jatuhTempo };
      Object.keys(peta).forEach(function (k) {
        U.$$('[data-lencana="' + k + '"],[data-lencana-hp="' + k + '"]').forEach(function (e) { var n = peta[k] || 0; e.hidden = !n; e.textContent = n > 99 ? '99+' : n; e.className = 'lencana' + (k === 'job' && peran === 'TEKNISI' ? ' biru' : ''); });
      });
      U.$$('.titik-notif').forEach(function (e) { e.hidden = !(b.total > 0); });
    },
    isiNotif: function () {
      var b = (Sesi.boot || {}).badge || {}, item = [];
      if (b.review) item.push(['checklist', b.review + ' draf sertifikat menunggu review QC', 'review']);
      if (b.stokMinus) item.push(['alert', b.stokMinus + ' pemakaian bahan membuat stok minus', 'review?tab=minus']);
      if (Sesi.peran() === 'TEKNISI' && b.revisi) item.push(['edit', b.revisi + ' Job Order perlu revisi', 'job']);
      if (Sesi.peran() === 'TEKNISI' && b.tugas) item.push(['clipboard', b.tugas + ' tugas inspeksi aktif', 'job']);
      if (b.stokMenipis && Sesi.peran() !== 'TEKNISI') item.push(['package', b.stokMenipis + ' bahan di bawah stok minimum', 'stok']);
      if (b.jatuhTempo) item.push(['calendar', b.jatuhTempo + ' sertifikat jatuh tempo ≤ 30 hari', 'cetak?tab=terbit&jatuh=1']);
      if (!item.length) return '<div style="padding:16px;text-align:center" class="redup">' + ik('check-circle') + '<br>Tidak ada notifikasi baru.</div>';
      return item.map(function (x) { return '<a href="#/' + x[2] + '">' + ik(x[0]) + '<span>' + esc(x[1]) + '</span></a>'; }).join('');
    },
    panelBawaan: function (el) {
      var b = (Sesi.boot || {}).badge || {};
      el.innerHTML = '<div class="panel-judul"><h3>Ringkasan Cepat</h3></div><div class="daftar-orang">' + [
        Sesi.boleh(R.QC) ? ['checklist', 'Menunggu review', b.review, 'review'] : null,
        ['clipboard', Sesi.peran() === 'TEKNISI' ? 'Tugas aktif' : 'Job perlu revisi', Sesi.peran() === 'TEKNISI' ? b.tugas : b.revisi, 'job'],
        Sesi.peran() !== 'TEKNISI' ? ['package', 'Stok di bawah minimum', b.stokMenipis, 'stok'] : null,
        Sesi.peran() !== 'TEKNISI' ? ['calendar', 'Jatuh tempo ≤ 30 hari', b.jatuhTempo, 'cetak?tab=terbit&jatuh=1'] : null
      ].filter(Boolean).map(function (x) { return '<a class="orang" href="#/' + x[3] + '" style="color:inherit"><span class="tbl-ikon kecil">' + ik(x[0], 'k') + '</span><span class="info"><b>' + esc(x[1]) + '</b></span><span class="pil ' + (x[2] ? 'p-kuning' : 'p-abu') + '">' + (x[2] || 0) + '</span></a>'; }).join('') + '</div>' +
        '<div class="panel-judul"><h3>Tips</h3></div><div class="kotak-panel kecil redup" style="line-height:1.6">Ketik nama kapal, IMO, nomor JO, atau nomor seri di kolom pencarian untuk langsung membuka datanya. Data yang pernah dibuka tampil seketika walau koneksi lambat.</div>';
    },
    gulir: function (v) {
      var k = window.innerWidth < 1200 ? U.$('#kerja') : U.$('#tengah'); if (!k) return 0;
      if (v === undefined) return k.scrollTop;
      k.scrollTop = v; return v;
    },
    siapkanCari: function () { if (Sesi.boleh(R.KANTOR)) { Q('sertifikat.list', {}); Q('master.list', { entitas: 'Kapal' }); } Q('job.list', {}); },
    cari: function (teks, wadah) {
      var q = BS.normal(teks); if (q.length < 2) { wadah.hidden = true; return; }
      var tugas = [Q('job.list', {})];
      if (Sesi.boleh(R.KANTOR)) tugas.push(Q('sertifikat.list', {}), Q('master.list', { entitas: 'Kapal' }));
      Promise.all(tugas).then(function (h) {
        var out = [], cocok = function (s) { return BS.normal(s).indexOf(q) >= 0; };
        (h[0].baris || []).filter(function (j) { return cocok([j.nomor, j.kapal, j.imo, j.klien, j.jenis_alat.join(' ')].join(' ')); }).slice(0, 5).forEach(function (j) { out.push(['clipboard', j.nomor + ' · ' + j.kapal, j.jenis_alat.join(', ') + ' — ' + U.labelStatus('JO', j.status), 'job/' + j.id]); });
        if (h[1]) (h[1].baris || []).filter(function (s) { return cocok([s.nomor, s.kapal, s.imo, s.nomor_seri, s.jo_nomor].join(' ')); }).slice(0, 5).forEach(function (s) { out.push(['badge-check', (s.nomor || 'Draf ' + s.jenis_kode) + ' · ' + s.kapal, (s.nomor_seri ? 'SN ' + s.nomor_seri + ' — ' : '') + U.labelStatus('SERT', s.status), 'cetak?id=' + s.id]); });
        if (h[2]) (h[2].baris || []).filter(function (k) { return cocok([k.nama, k.imo, k.call_sign, k.klien_nama].join(' ')); }).slice(0, 4).forEach(function (k) { out.push(['ship', k.nama, (k.imo ? 'IMO ' + k.imo + ' · ' : '') + (k.klien_nama || ''), 'master?tab=Kapal&id=' + k.id]); });
        wadah.innerHTML = out.length ? out.map(function (x) { return '<a href="#/' + x[3] + '">' + ik(x[0]) + '<span><b style="font-weight:500">' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></span></a>'; }).join('') : '<div style="padding:14px" class="redup">Tidak ada yang cocok dengan "' + esc(teks) + '".</div>';
        wadah.hidden = false;
      });
    }
  };

  /* ---------------------------------------------------------------- profil */
  var pasang = null;
  w.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pasang = e; });
  Router.daftar('profil', {
    judul: 'Profil Saya', menu: false,
    render: function (ctx) {
      var me = Sesi.boot.me, b = Sesi.boot.branding;
      ctx.el.innerHTML = Komponen.judul('Profil Saya', esc(me.peranLabel)) + '<div class="grid2"><div class="kartu"><div class="baris-flex" style="gap:16px"><span class="avatar ' + U.warnaAv(me.nama) + '" style="width:64px;height:64px;font-size:20px">' + esc(me.inisial) + '</span><div><h2>' + esc(me.nama) + '</h2><div class="redup">' + esc(me.email) + '</div><span class="pil p-biru" style="margin-top:6px">' + esc(me.peranLabel) + '</span></div></div><hr class="pemisah"><div class="baris-flex"><button class="tbl garis" data-aksi="pasang"' + (pasang ? '' : ' hidden') + '>' + ik('phone2') + 'Pasang di layar utama</button><button class="tbl hantu" data-aksi="bersih">' + ik('refresh') + 'Muat ulang data</button><button class="tbl garis-merah" data-aksi="keluar">' + ik('logout') + 'Keluar</button></div></div>' +
        '<div class="kartu"><h3>Tentang aplikasi</h3><dl style="display:grid;grid-template-columns:auto 1fr;gap:8px 16px;margin:14px 0 0" class="kecil"><dt class="redup">Perusahaan</dt><dd style="margin:0">' + esc(b.NAMA_PERUSAHAAN) + ' — ' + esc(b.CABANG) + '</dd><dt class="redup">Versi</dt><dd style="margin:0">' + esc(Sesi.boot.versi) + (w.MODE_DEMO ? ' (mode demo)' : '') + '</dd><dt class="redup">Respons server terakhir</dt><dd style="margin:0">' + (API.lastMs ? API.lastMs + ' ms' : '-') + '</dd><dt class="redup">Pasang di HP</dt><dd style="margin:0">Android: menu ⋮ → Instal aplikasi. iPhone: Safari → Bagikan → Tambahkan ke Layar Utama.</dd></dl></div></div>';
      ctx.aksi({
        pasang: function () { if (pasang) { pasang.prompt(); pasang = null; } },
        bersih: function () { Data.hapusSemua(); Sesi.muatUlangBoot().then(function () { UI.toast('Data dimuat ulang dari server.', 'sukses'); Router.tampilkan(); }); },
        keluar: function () { Sesi.hapus(); Shell.bongkar(); Router.ke('masuk'); }
      });
    }
  });
})(window);
