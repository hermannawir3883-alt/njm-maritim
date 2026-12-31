/* ============================================================================
 * inti.js — klien API (turbo2), lapisan data SWR + batch + prefetch, sesi,
 * router instan, dan komponen UI dasar (toast, modal, laci, konfirmasi).
 * Halaman tidak pernah memanggil fetch langsung: hanya Q() (baca) dan T() (tulis).
 * ========================================================================== */
(function (w) {
  'use strict';
  var CFG = w.CONFIG || {};
  var DEMO = !CFG.GAS_API_URL || /TEMPEL|XXXX|GANTI/i.test(CFG.GAS_API_URL) || /[?&]demo\b/.test(location.search);
  w.MODE_DEMO = DEMO;

  /* ---------------------------------------------------------------- utilitas */
  var U = w.U = {
    esc: function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    $: function (s, r) { return (r || document).querySelector(s); },
    $$: function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); },
    ikon: function (n, k) { return '<svg class="ik' + (k ? ' ' + k : '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; },
    jeda: function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); },
    idTmp: function () { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); },
    tgl: function (v) { return v ? BS.tglIndo(v) : '-'; },
    tglP: function (v) { return v ? BS.tglPendek(v) : '-'; },
    uang: function (n) { return BS.rupiah(n); },
    angka: function (n) { return BS.ribuan(n); },
    inisial: function (s) { return String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join('') || '?'; },
    warnaAv: function (s) { var h = 0; String(s || '').split('').forEach(function (c) { h = (h + c.charCodeAt(0)) % 5; }); return 'av-' + (h + 1); },
    salin: function (t) { try { return navigator.clipboard.writeText(t).then(function () { UI.toast('Tersalin.', 'sukses'); }); } catch (e) { UI.toast('Salin manual: ' + t); } },
    sapa: function () { var j = new Date().getHours(); return j < 11 ? 'Selamat Pagi' : j < 15 ? 'Selamat Siang' : j < 18 ? 'Selamat Sore' : 'Selamat Malam'; },
    kosong: function (judul, pesan, tombol) { return '<div class="kosong">' + U.ilusKosong() + '<b>' + U.esc(judul) + '</b>' + (pesan ? '<span>' + U.esc(pesan) + '</span>' : '') + (tombol || '') + '</div>'; },
    ilusKosong: function () { return '<svg class="ilus" viewBox="0 0 120 96" fill="none"><ellipse cx="60" cy="86" rx="44" ry="6" fill="#E6E8F5"/><rect x="26" y="14" width="68" height="62" rx="10" fill="#fff" stroke="#C9CFF8" stroke-width="2"/><rect x="36" y="28" width="34" height="6" rx="3" fill="#DEE0FF"/><rect x="36" y="42" width="48" height="6" rx="3" fill="#EEF0FF"/><rect x="36" y="56" width="28" height="6" rx="3" fill="#EEF0FF"/><circle cx="88" cy="22" r="12" fill="#4F67E8"/><path d="M83 22h10M88 17v10" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>'; },
    gantiQ: function (jalur) { try { history.replaceState(null, '', '#/' + jalur); } catch (e) { } },
    q: function (o) { return Object.keys(o).filter(function (k) { return o[k] !== undefined && o[k] !== '' && o[k] !== null; }).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&'); }
  };
  var STATUS = {
    JO: { DRAFT: ['Draft', 'draf'], INSPEKSI: ['Inspeksi', 'inspeksi'], MENUNGGU_REVIEW: ['Menunggu Review', 'tunggu'], REVISI: ['Revisi', 'telat'], DISETUJUI: ['Disetujui', 'setuju'], TERBIT: ['Terbit', 'setuju'], BATAL: ['Dibatalkan', 'abu'] },
    SERT: { MENUNGGU: ['Menunggu Review', 'tunggu'], REVISI: ['Revisi', 'telat'], DISETUJUI: ['Disetujui QC', 'setuju'], TERBIT: ['Terbit', 'setuju'], DICABUT: ['Dicabut', 'telat'], KEDALUWARSA: ['Kedaluwarsa', 'telat'], BATAL: ['Batal', 'abu'] },
    UNIT: { DRAFT: ['Draf', 'draf'], DIAJUKAN: ['Diajukan', 'tunggu'], DISETUJUI: ['Disetujui', 'setuju'], REVISI: ['Revisi', 'telat'] },
    KEU: { DRAF: ['Draf', 'draf'], TERKIRIM: ['Terkirim', 'inspeksi'], DITERIMA: ['Diterima', 'setuju'], DITOLAK: ['Ditolak', 'telat'], BELUM_LUNAS: ['Belum Lunas', 'tunggu'], LUNAS: ['Lunas', 'setuju'], BATAL: ['Batal', 'abu'] },
    STOK: { NORMAL: ['Normal', 'setuju'], MENIPIS: ['Di Bawah Minimum', 'tunggu'], HABIS: ['Habis', 'telat'] }
  };
  var PIL = { draf: 'p-biru', inspeksi: 'p-teal', tunggu: 'p-kuning', telat: 'p-merah', setuju: 'p-hijau', abu: 'p-abu' };
  U.STATUS = STATUS;
  U.status = function (jenis, kode, label) { var s = (STATUS[jenis] || {})[kode] || [label || kode || '-', 'abu']; return '<span class="status"><i class="titik t-' + s[1] + '"></i>' + U.esc(label || s[0]) + '</span>'; };
  U.pil = function (jenis, kode, label) { var s = (STATUS[jenis] || {})[kode] || [label || kode || '-', 'abu']; return '<span class="pil ' + PIL[s[1]] + '">' + U.esc(label || s[0]) + '</span>'; };
  U.labelStatus = function (jenis, kode) { return ((STATUS[jenis] || {})[kode] || [kode])[0]; };

  /* ---------------------------------------------------------------- bilah muat */
  var Muat = w.Muat = {
    n: 0, el: null,
    mulai: function () { this.n++; var e = this.el || (this.el = document.getElementById('bilah-muat')); if (!e) return; e.classList.add('aktif'); e.style.width = '30%'; clearTimeout(this.t); this.t = setTimeout(function () { if (Muat.n) e.style.width = '75%'; }, 400); },
    selesai: function () { this.n = Math.max(0, this.n - 1); var e = this.el; if (!e || this.n) return; e.style.width = '100%'; setTimeout(function () { if (!Muat.n) { e.classList.remove('aktif'); e.style.width = '0'; } }, 220); }
  };

  /* ---------------------------------------------------------------- API */
  var BACA = {}; w.aksiBaca = function (d) { d.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; }); };
  aksiBaca('sistem.ping auth.config auth.boot notif.inapp dash.data master.list job.list job.detail review.antrean sertifikat.list sertifikat.detail verif.cek surat.list surat.detail stok.ringkasan stok.masukList stok.terpakaiList stok.kartu stok.minusList arsip.list keu.list keu.detail keu.ringkasan keu.margin penawaran.hitung laporan.sumber laporan.jalankan laporan.grafik laporan.templateList audit.list form.semua app.ambil pengguna.list dok.kunci migrasi.rencanaList berkas.ambil');
  var SAMPING = { 'berkas.unggah': 1, 'berkas.mulai': 1, 'berkas.potong': 1, 'berkas.selesai': 1, 'notif.kuras': 1, 'sertifikat.cetak': 1 };
  function ApiError(code, message, fields) { this.code = code || 'SERVER'; this.message = message || 'Terjadi kesalahan.'; this.fields = fields || null; }
  ApiError.prototype = Object.create(Error.prototype);
  w.ApiError = ApiError;

  var API = w.API = {
    token: '', putus: false, lastMs: 0, versiServer: '',
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this, req = { action: action, token: this.token, payload: payload || {} };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();
      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action.indexOf('auth.') !== 0) Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && !SAMPING[action] && action !== 'batch') Data.setelahTulis(o.sesudah, res.sesudah);
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this, bolehUlang = BACA[req.action] || req.action === 'batch';
      if (DEMO) return w.Demo.kirim(JSON.parse(JSON.stringify(req)));
      var ctrl = w.AbortController ? new AbortController() : null, batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 60000);
      return fetch(CFG.GAS_API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(req), redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { clearTimeout(batas); if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
        .then(function (t) { try { return JSON.parse(t); } catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec di js/config.js dan akses deploy "Siapa saja".'); } })
        .then(function (res) {
          self.putus = false;
          if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) return U.jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          return res;
        }, function (err) {
          clearTimeout(batas);
          if (bolehUlang && coba < 2) return U.jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
          self.putus = true;
          throw new ApiError('JARINGAN', err && err.name === 'AbortError' ? 'Server tidak merespons (batas waktu). Coba lagi.' : (navigator.onLine === false ? 'Perangkat sedang offline. Periksa koneksi internet.' : 'Tidak dapat terhubung ke server.'));
        });
    },
    hangatkan: function (lingkup) {
      if (DEMO) return;
      try { var k = 'warm_' + lingkup, t = +sessionStorage.getItem(k) || 0; if (Date.now() - t < 240000) return; sessionStorage.setItem(k, Date.now()); fetch(CFG.GAS_API_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { }); } catch (e) { }
    }
  };
  var kurasNotif = U.debounce(function () { API.panggil('notif.kuras', {}, { diam: true }).catch(function () { }); }, 600);

  /* ---------------------------------------------------------------- data SWR */
  function hashData(d) { var s = JSON.stringify(d), h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
  U.hash = hashData;
  var Data = w.Data = {
    c: {}, inflight: {}, epoch: 0, dipakai: {}, antre: null, SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {}; var k = this.kunci(a, p), e = this.c[k], segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) { if (e.basi || Date.now() - e.t > segar) this._jaringan(a, p, k, true); return Promise.resolve(e.d); }
      return this._jaringan(a, p, k, false);
    },
    _jaringan: function (a, p, k, latar) {
      var self = this, ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k], h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) Router.segarkanDiam();
        return d;
      }, function (er) { delete self.inflight[k]; if (latar) return null; throw er; });
      this.inflight[k] = pr; return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) { self.antre = []; setTimeout(function () { self._kirimAntre(); }, 0); }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre; this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) { var j = paket[0]; API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal); continue; }
        (function (paket) {
          API.panggil('batch', { calls: paket.map(function (j) { return { action: j.a, payload: j.p }; }) }, { diam: paket.every(function (j) { return j.diam; }) })
            .then(function (hasil) {
              paket.forEach(function (j, i) {
                var r = hasil[i] || {};
                if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
                if (r.ok) j.ok(r.data);
                else { if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message); j.gagal(new ApiError((r.error || {}).code, (r.error || {}).message, (r.error || {}).fields)); }
              });
            }, function (er) { paket.forEach(function (j) { j.gagal(er); }); });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++; var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) { var q = minta && minta[i]; if (r && r.ok && q) self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
      this.simpanSesi();
    },
    hapusSemua: function () { this.c = {}; this.inflight = {}; this.epoch++; try { sessionStorage.removeItem('swr_' + Sesi.uid); } catch (e) { } },
    prefetch: function (daftar, segera) {
      var self = this, f = function () { daftar.forEach(function (x) { var k = self.kunci(x[0], x[1]); if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true); }); };
      if (segera) f(); else if (w.requestIdleCallback) requestIdleCallback(f, { timeout: 2500 }); else setTimeout(f, 900);
    },
    simpanSesi: U.debounce(function () { try { var o = {}; Object.keys(Data.c).sort(function (a, b) { return Data.c[b].t - Data.c[a].t; }).slice(0, 30).forEach(function (k) { o[k] = Data.c[k]; }); sessionStorage.setItem('swr_' + Sesi.uid, JSON.stringify(o)); } catch (e) { } }, 1200),
    pulihkanSesi: function () { try { var o = JSON.parse(sessionStorage.getItem('swr_' + Sesi.uid) || '{}'); Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; }); } catch (e) { } }
  };
  w.Q = function (a, p, o) { return Data.ambil(a, p, o); };
  w.T = function (a, p, o) { return API.panggil(a, p, o); };

  /* ---------------------------------------------------------------- sesi */
  var Sesi = w.Sesi = {
    token: '', me: null, boot: null, uid: 'anon',
    muat: function () { try { var s = JSON.parse(localStorage.getItem('njm_sesi') || 'null'); if (s && s.token && s.exp > Date.now()) { this.token = API.token = s.token; this.me = s.me; this.uid = s.me && s.me.id || 'anon'; return true; } } catch (e) { } return false; },
    simpan: function (token, me) { this.token = API.token = token; this.me = me; this.uid = me.id; try { localStorage.setItem('njm_sesi', JSON.stringify({ token: token, me: me, exp: Date.now() + 12 * 3600e3 })); } catch (e) { } },
    simpanToken: function (t) { this.token = t; try { var s = JSON.parse(localStorage.getItem('njm_sesi') || '{}'); s.token = t; s.exp = Date.now() + 12 * 3600e3; localStorage.setItem('njm_sesi', JSON.stringify(s)); } catch (e) { } },
    terapkanBoot: function (b) { this.boot = b; this.me = Object.assign({}, this.me || {}, b.me); try { sessionStorage.setItem('boot_' + this.uid, JSON.stringify(b)); } catch (e) { } },
    bootTersimpan: function () { try { return JSON.parse(sessionStorage.getItem('boot_' + this.uid) || 'null'); } catch (e) { return null; } },
    hapus: function () { try { localStorage.removeItem('njm_sesi'); sessionStorage.removeItem('boot_' + this.uid); } catch (e) { } Data.hapusSemua(); this.token = API.token = ''; this.me = null; this.boot = null; this.uid = 'anon'; w.HST = {}; },
    berakhir: function (pesan) { if (!this.token) return; this.hapus(); UI.toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'peringatan'); Shell.bongkar(); Router.ke('masuk'); },
    masuk: function (action, payload) {
      Data.hapusSemua();
      var awal = Router.hal.dasbor && Router.hal.dasbor.muat ? Router.hal.dasbor.muat({}) : [];
      return T(action, payload, { lengkap: true, sesudah: [['auth.boot', {}]].concat(awal) }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        var boot = res.sesudah && res.sesudah[0];
        if (!boot || !boot.ok) return Q('auth.boot', {}, { paksa: true }).then(function (b) { Sesi.terapkanBoot(b); return b; });
        Sesi.terapkanBoot(boot.data);
        (res.sesudah || []).slice(1).forEach(function (r, i) { if (r.ok) Data.c[Data.kunci(awal[i][0], awal[i][1])] = { d: r.data, t: Date.now(), h: hashData(r.data) }; });
        return boot.data;
      });
    },
    peran: function () { return this.boot && this.boot.me ? this.boot.me.peran : ''; },
    boleh: function (daftar) { var p = this.peran(); return p === 'SUPERADMIN' || (daftar || []).indexOf(p) >= 0; },
    punyaMenu: function (id) { return !!(this.boot && this.boot.menu.some(function (m) { return m.id === id; })); },
    jenis: function (k) { var j = (this.boot && this.boot.jenis) || []; return k ? j.filter(function (x) { return x.kode === k; })[0] : j; },
    form: function (k) { return this.boot && this.boot.forms ? this.boot.forms[k] : null; },
    muatUlangBoot: function () { return API.panggil('auth.boot', {}, { diam: true }).then(function (b) { var lama = Sesi.boot; Sesi.terapkanBoot(b); if (!lama || hashData(lama.menu) !== hashData(b.menu) || hashData(lama.branding) !== hashData(b.branding)) Shell.gambar(); else Shell.lencana(b.badge); return b; }); }
  };
  w.HST = {};
  w.R = { SEMUA: ['SUPERADMIN', 'DIREKTUR', 'TEKNISI', 'ADMIN'], KANTOR: ['SUPERADMIN', 'DIREKTUR', 'ADMIN'], QC: ['SUPERADMIN', 'DIREKTUR'], SA: ['SUPERADMIN'], LAPANGAN: ['SUPERADMIN', 'DIREKTUR', 'TEKNISI'], KEU: ['SUPERADMIN', 'ADMIN'], KEU_LIHAT: ['SUPERADMIN', 'DIREKTUR', 'ADMIN'] };

  /* ---------------------------------------------------------------- router */
  var Router = w.Router = {
    hal: {}, seq: 0, aktif: null, ctx: null,
    daftar: function (id, def) { def.id = id; this.hal[id] = def; },
    parse: function () {
      var h = location.hash.replace(/^#\/?/, ''), qi = h.indexOf('?'), q = {}, jalur = qi >= 0 ? h.slice(0, qi) : h;
      if (qi >= 0) h.slice(qi + 1).split('&').forEach(function (s) { if (!s) return; var p = s.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
      var bag = jalur.split('/').filter(Boolean);
      return { id: bag[0] || '', param: bag.slice(1).join('/'), q: q, jalur: jalur };
    },
    ke: function (jalur) { var h = '#/' + jalur; if (location.hash === h) this.tampilkan(); else location.hash = h; },
    tampilkan: function (opsi) {
      opsi = opsi || {};
      var r = this.parse(), def = this.hal[r.id];
      if (r.id === 'v') def = this.hal.verifikasi;
      if (!def || (!def.publik && !Sesi.token)) { if (!Sesi.token) { def = this.hal.masuk; } else def = this.hal.dasbor; }
      if (!def.publik && def.id !== 'masuk' && !Sesi.boot) return;
      if (def.id === 'masuk' && Sesi.token && Sesi.boot) { this.ke('dasbor'); return; }
      if (def.menu !== false && !def.publik && def.id !== 'masuk' && !Sesi.punyaMenu(def.menu || def.id)) { UI.toast('Menu tidak tersedia untuk peran Anda.', 'peringatan'); this.ke('dasbor'); return; }
      var seq = ++this.seq, self = this, diam = !!opsi.diam;
      if (def.tanpaShell) { Shell.bongkar(); var akar = document.getElementById('app'); var el0 = document.createElement('div'); var ctx0 = this._ctx(def, r, seq, el0, null); Promise.resolve(def.render(ctx0)).then(function () { if (ctx0.basi()) return; akar.innerHTML = ''; akar.appendChild(el0); ctx0._nanti.forEach(function (f) { f(); }); }); return; }
      Shell.pastikan(); Shell.aktifkan(def.menu || def.id); Shell.judul(def.judulHp || def.judul);
      var isi = document.getElementById('isi'), panelIsi = document.getElementById('panel-isi');
      var el = document.createElement('div'); el.className = 'isi-hal';
      var pe = document.createElement('div');
      var ctx = this._ctx(def, r, seq, el, pe), terpasang = false;
      var kerangka = diam ? null : setTimeout(function () { if (!terpasang && !ctx.basi()) { isi.innerHTML = Komponen.kerangka(def.kerangka); } }, 90);
      if (!diam) Shell.tutupLaci();
      var gulir = Shell.gulir();
      this.aktif = def; this.ctx = ctx;
      Promise.resolve().then(function () { return def.render(ctx); }).then(function () {
        if (ctx.basi()) return;
        terpasang = true; clearTimeout(kerangka);
        isi.innerHTML = ''; isi.appendChild(el); isi.classList.remove('memuat-ulang'); isi.setAttribute('data-hal', def.id); isi.setAttribute('data-seq', seq);
        if (def.panel) { panelIsi.innerHTML = ''; panelIsi.appendChild(pe); } else Shell.panelBawaan(panelIsi);
        ctx._nanti.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
        if (diam) Shell.gulir(gulir); else if (!opsi.tetapGulir) Shell.gulir(0);
        if (def.judulDinamis) Shell.judul(def.judulDinamis(ctx));
      }).catch(function (er) {
        if (ctx.basi()) return;
        terpasang = true; clearTimeout(kerangka); console.error(er);
        isi.innerHTML = '<div class="kartu">' + U.kosong('Gagal memuat halaman', er && er.message, '<button class="tbl garis" onclick="Router.tampilkan()">' + U.ikon('refresh') + 'Coba lagi</button>') + '</div>';
        isi.classList.remove('memuat-ulang');
      });
    },
    _ctx: function (def, r, seq, el, pe) {
      var self = this, nanti = [];
      var ctx = { def: def, el: el, panel: pe, q: r.q, param: r.param, seq: seq, _nanti: nanti, st: (w.HST[def.id] = w.HST[def.id] || {}),
        basi: function () { return seq !== self.seq; },
        nanti: function (f) { nanti.push(f); },
        aksi: function (peta) {
          [el, pe].forEach(function (root) {
            if (!root) return;
            ['click', 'change', 'input', 'submit'].forEach(function (ev) {
              root.addEventListener(ev, function (e) {
                var t = e.target.closest('[data-aksi]'); if (!t || !root.contains(t)) return;
                var ev2 = t.getAttribute('data-ev') || (t.tagName === 'FORM' ? 'submit' : (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t.type !== 'button' && t.type !== 'submit' ? 'change' : 'click'));
                if (ev !== ev2) return;
                var f = peta[t.getAttribute('data-aksi')]; if (!f) return;
                if (ev === 'submit' || (ev === 'click' && t.tagName === 'A' && t.getAttribute('href') === '#')) e.preventDefault();
                f(t, e);
              });
            });
          });
        }
      };
      return ctx;
    },
    segarkanDiam: U.debounce(function () { if (Router.aktif && !Router.aktif.tanpaShell && !document.querySelector('.laci, .lapis') && !(Router.ctx && Router.ctx.st && Router.ctx.st.kotor)) Router.tampilkan({ diam: true }); }, 120),
    muatUlang: function () { var i = document.getElementById('isi'); if (i) i.classList.add('memuat-ulang'); this.tampilkan({ tetapGulir: true, diam: true }); }
  };

  /* ---------------------------------------------------------------- UI dasar */
  var UI = w.UI = {
    toast: function (pesan, jenis, ms) {
      var wadah = document.getElementById('toast'); if (!wadah) return;
      var t = document.createElement('div'); t.className = 'toast ' + (jenis || ''); t.setAttribute('role', jenis === 'galat' ? 'alert' : 'status');
      var ik = { sukses: 'check-circle', galat: 'alert-circle', peringatan: 'alert', info: 'info' }[jenis] || 'info';
      t.innerHTML = U.ikon(ik) + '<span>' + U.esc(pesan) + '</span><button aria-label="Tutup">' + U.ikon('x', 'k') + '</button>';
      t.querySelector('button').onclick = function () { t.remove(); };
      wadah.appendChild(t); while (wadah.children.length > 3) wadah.firstChild.remove();
      setTimeout(function () { t.remove(); }, ms || (jenis === 'galat' ? 6500 : 3800));
    },
    galat: function (er, root) {
      var pesan = (er && er.message) || 'Terjadi kesalahan.';
      if (er && er.fields && root) Komponen.tandaiGalat(root, er.fields);
      UI.toast(pesan, er && er.code === 'JARINGAN' ? 'peringatan' : 'galat');
    },
    sibuk: function (btn, pr) {
      if (!btn) return pr; var html = btn.innerHTML; btn.disabled = true; btn.innerHTML = U.ikon('refresh', 'putar k') + '<span>Memproses…</span>';
      return Promise.resolve(pr).then(function (x) { btn.disabled = false; btn.innerHTML = html; return x; }, function (e) { btn.disabled = false; btn.innerHTML = html; throw e; });
    },
    modal: function (o) {
      var lapis = document.createElement('div'); lapis.className = 'lapis';
      lapis.innerHTML = '<div class="modal ' + (o.ukuran || '') + '" role="dialog" aria-modal="true" aria-label="' + U.esc(o.judul) + '"><div class="modal-kepala"><h3>' + U.esc(o.judul) + '</h3><button class="tbl-ikon kecil" data-tutup aria-label="Tutup">' + U.ikon('x', 'k') + '</button></div><div class="modal-isi">' + (o.isi || '') + '</div>' + (o.kaki !== undefined ? '<div class="modal-kaki">' + o.kaki + '</div>' : '') + '</div>';
      document.body.appendChild(lapis);
      var tutup = function (v) { lapis.remove(); document.removeEventListener('keydown', esc); if (o.saatTutup) o.saatTutup(v); };
      var esc = function (e) { if (e.key === 'Escape') tutup(); };
      document.addEventListener('keydown', esc);
      lapis.addEventListener('click', function (e) { if (e.target === lapis || e.target.closest('[data-tutup]')) tutup(); });
      var f = lapis.querySelector('input, select, textarea, button:not([data-tutup])'); if (f) setTimeout(function () { f.focus(); }, 30);
      return { el: lapis, tutup: tutup };
    },
    konfirmasi: function (judul, pesan, o) {
      o = o || {};
      return new Promise(function (ok) {
        var m = UI.modal({ judul: judul, ukuran: 'sempit', isi: '<p style="line-height:1.6">' + pesan + '</p>', kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl ' + (o.bahaya ? 'bahaya' : '') + '" data-ya>' + U.esc(o.label || 'Ya, lanjutkan') + '</button>', saatTutup: function (v) { ok(v === true); } });
        m.el.querySelector('[data-ya]').onclick = function () { m.tutup(true); };
      });
    },
    masukan: function (judul, o) {
      o = o || {};
      return new Promise(function (ok) {
        var id = U.idTmp(), m = UI.modal({ judul: judul, ukuran: 'sempit', isi: (o.pesan ? '<p class="redup" style="margin-bottom:12px">' + o.pesan + '</p>' : '') + '<div class="isian"><label for="' + id + '">' + U.esc(o.label || 'Isian') + (o.wajib ? '<span class="wajib">*</span>' : '') + '</label>' + (o.panjang ? '<textarea id="' + id + '" rows="4" placeholder="' + U.esc(o.placeholder || '') + '">' + U.esc(o.nilai || '') + '</textarea>' : '<input id="' + id + '" type="' + (o.tipe || 'text') + '" value="' + U.esc(o.nilai || '') + '" placeholder="' + U.esc(o.placeholder || '') + '">') + '<span class="galat-isian" hidden>Wajib diisi.</span></div>', kaki: '<button class="tbl hantu" data-tutup>Batal</button><button class="tbl ' + (o.bahaya ? 'bahaya' : '') + '" data-ya>' + U.esc(o.labelTombol || 'Simpan') + '</button>', saatTutup: function (v) { ok(typeof v === 'string' ? v : null); } });
        var inp = m.el.querySelector('#' + id);
        m.el.querySelector('[data-ya]').onclick = function () { var v = inp.value.trim(); if (o.wajib && !v) { inp.closest('.isian').classList.add('galat'); m.el.querySelector('.galat-isian').hidden = false; inp.focus(); return; } m.tutup(v); };
        if (!o.panjang) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') m.el.querySelector('[data-ya]').click(); });
      });
    },
    laci: function (o) {
      var lapis = document.createElement('div'); lapis.className = 'laci-lapis';
      var laci = document.createElement('aside'); laci.className = 'laci'; laci.setAttribute('role', 'dialog'); laci.setAttribute('aria-label', o.judul);
      laci.innerHTML = '<div class="laci-kepala"><h3>' + U.esc(o.judul) + '</h3><button class="tbl-ikon kecil" data-tutup aria-label="Tutup">' + U.ikon('x', 'k') + '</button></div><div class="laci-isi">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="laci-kaki">' + o.kaki + '</div>' : '');
      document.body.appendChild(lapis); document.body.appendChild(laci);
      var tutup = function () { lapis.remove(); laci.remove(); document.removeEventListener('keydown', esc); if (o.saatTutup) o.saatTutup(); };
      var esc = function (e) { if (e.key === 'Escape') tutup(); };
      document.addEventListener('keydown', esc);
      lapis.onclick = tutup; laci.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) tutup(); });
      setTimeout(function () { var f = laci.querySelector('.laci-isi input:not([type=hidden]), .laci-isi select, .laci-isi textarea'); if (f && window.innerWidth > 767) f.focus(); }, 40);
      return { el: laci, tutup: tutup };
    }
  };

  /* ---------------------------------------------------------------- polling adaptif */
  var Notif = w.Notif = {
    terakhirAktif: Date.now(), terakhirCek: Date.now(), t: null,
    mulai: function () {
      if (this.t) return;
      ['click', 'keydown', 'touchstart'].forEach(function (e) { document.addEventListener(e, function () { Notif.terakhirAktif = Date.now(); }, { passive: true }); });
      this.t = setInterval(function () {
        if (!Sesi.token || document.visibilityState !== 'visible') return;
        var jeda = Date.now() - Notif.terakhirAktif > 120000 ? 180000 : 60000;
        if (Date.now() - Notif.terakhirCek < jeda) return;
        Notif.terakhirCek = Date.now();
        API.panggil('notif.inapp', {}, { diam: true }).then(function (b) { if (Sesi.boot) { Sesi.boot.badge = b; Shell.lencana(b); } }).catch(function () { });
      }, 15000);
    }
  };
})(window);
