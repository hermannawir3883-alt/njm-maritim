/* ============================================================================
 * komponen.js — komponen tampilan: kerangka, tabel, formulir dinamis (dibangun
 * dari Pengaturan Form), unggah berkas (kompres + per potongan), grafik SVG,
 * kalender, pratinjau sertifikat/surat, ekspor Excel (.xlsx) & cetak PDF.
 * ========================================================================== */
(function (w) {
  'use strict';
  var esc = U.esc, ik = U.ikon;
  var K = w.Komponen = {};

  K.kerangka = function (jenis) {
    if (jenis === 'dasbor') return '<div class="kerangka banner-k"></div><div class="kerangka judul-k" style="margin-top:30px"></div><div class="jenis-baris">' + '<div class="kerangka kartu-k"></div>'.repeat(5) + '</div><div class="kerangka judul-k" style="margin-top:30px"></div><div class="kartu">' + '<div class="kerangka baris-k"></div>'.repeat(6) + '</div>';
    if (jenis === 'kartu') return '<div class="kerangka judul-k"></div><div class="grid-kartu">' + '<div class="kerangka kartu-k"></div>'.repeat(6) + '</div>';
    return '<div class="kerangka judul-k"></div><div class="kartu">' + '<div class="kerangka baris-k"></div>'.repeat(8) + '</div>';
  };
  K.judul = function (judul, sub, kanan, remah) {
    return '<div class="kepala-hal"><div>' + (remah ? '<div class="remah">' + remah + '</div>' : '') + '<h1>' + esc(judul) + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>' + (kanan ? '<div class="baris-flex">' + kanan + '</div>' : '') + '</div>';
  };
  K.warnaJenis = function (w0) { return 'g-' + ({ biru: 'biru', oranye: 'oranye', merah: 'merah', teal: 'teal', ungu: 'ungu', navy: 'navy', hijau: 'hijau' }[w0] || 'biru'); };
  K.ikonJenis = function (j, kecil) { j = j || {}; return '<span class="ikon-jenis ' + K.warnaJenis(j.warna) + '"' + (kecil ? ' style="width:40px;height:40px;margin:0;border-radius:10px"' : '') + '>' + ik(j.ikon || 'shield', kecil ? '' : '') + '</span>'; };

  /* ---------------------------------------------------------------- tabel */
  K.tabel = function (o) {
    if (!o.baris || !o.baris.length) return o.kosong === false ? '' : '<div class="kartu-isi-kosong">' + U.kosong(o.kosongJudul || 'Belum ada data', o.kosongPesan || '', o.kosongTombol) + '</div>';
    var h = '<div class="tabel-wadah"><table class="tabel' + (o.kelas ? ' ' + o.kelas : '') + '"><thead><tr>' + o.kolom.map(function (k) { return '<th' + (k.num ? ' class="num"' : '') + (k.lebar ? ' style="width:' + k.lebar + '"' : '') + '>' + esc(k.label) + '</th>'; }).join('') + '</tr></thead><tbody>';
    o.baris.forEach(function (r, i) {
      h += '<tr' + (o.aksiBaris ? ' class="bisa-klik' + (o.pilih && o.pilih === r.id ? ' pilih' : '') + '" data-aksi="' + o.aksiBaris + '" data-id="' + esc(r.id) + '"' : '') + '>' + o.kolom.map(function (k) {
        var v = k.fmt ? k.fmt(r[k.k], r, i) : esc(r[k.k] === undefined || r[k.k] === null || r[k.k] === '' ? '-' : r[k.k]);
        return '<td class="' + [k.num ? 'num' : '', k.kelas || ''].join(' ').trim() + '">' + v + '</td>';
      }).join('') + '</tr>';
    });
    h += '</tbody>' + (o.kaki || '') + '</table></div>';
    return h;
  };
  K.tandaiGalat = function (root, fields) {
    U.$$('.isian.galat', root).forEach(function (e) { e.classList.remove('galat'); var g = e.querySelector('.galat-isian'); if (g) g.remove(); });
    var pertama = null;
    Object.keys(fields || {}).forEach(function (k) {
      var e = root.querySelector('.isian[data-kode="' + k + '"]'); if (!e) return;
      e.classList.add('galat'); var s = document.createElement('span'); s.className = 'galat-isian'; s.textContent = fields[k]; e.appendChild(s);
      if (!pertama) pertama = e;
    });
    if (pertama) { var ip = pertama.querySelector('input, select, textarea'); try { pertama.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (x) { } if (ip) setTimeout(function () { ip.focus({ preventScroll: true }); }, 250); }
  };

  /* ---------------------------------------------------------------- formulir dinamis */
  var BULAN_ID = BS.BULAN_ID;
  var F = w.Form = {};
  F.opsiSumber = function (tipe, data) {
    data = data || {};
    if (tipe === 'relasi_klien') return (data.klien || []).map(function (k) { return { nilai: k.id, label: k.nama }; });
    if (tipe === 'relasi_kapal') return (data.kapal || []).map(function (k) { return { nilai: k.id, label: k.nama + (k.imo ? ' · IMO ' + k.imo : '') }; });
    if (tipe === 'relasi_katalog') return (data.katalog || []).map(function (k) { return { nilai: k.id, label: k.nama + (k.merk ? ' — ' + k.merk + (k.model ? ' ' + k.model : '') : '') }; });
    if (tipe === 'relasi_instansi') return (data.instansi || []).map(function (k) { return { nilai: k.id, label: k.nama }; });
    if (tipe === 'relasi_jenis') return (Sesi.jenis() || []).filter(function (j) { return j.aktif; }).map(function (j) { return { nilai: j.kode, label: j.kode + ' — ' + j.nama }; });
    if (tipe === 'relasi_teknisi') return ((Sesi.boot || {}).teknisi || []).map(function (t) { return { nilai: t.id, label: t.nama + (t.peran === 'DIREKTUR' ? ' (QC)' : '') }; });
    return [];
  };
  F.render = function (def, nilai, o) {
    o = o || {}; nilai = nilai || {};
    var kolom = (def && def.kolom || []).filter(function (k) { return (k.aktif || o.semua) && (!o.kecuali || o.kecuali.indexOf(k.kode) < 0) && (!o.hanya || o.hanya.indexOf(k.kode) >= 0); });
    return '<div class="form' + (o.dua ? ' dua' : '') + '">' + kolom.map(function (k) { return F.isian(k, nilai[k.kode], o); }).join('') + '</div>';
  };
  F.isian = function (k, v, o) {
    var id = (o.awalan || 'f') + '-' + k.kode, wajib = k.wajib ? '<span class="wajib">*</span>' : '', mati = o.mati ? ' disabled' : '', ctl = '', penuh = ['teks_panjang', 'unggah_file', 'pilihan_ganda', 'relasi_jenis', 'relasi_teknisi'].indexOf(k.tipe) >= 0;
    if (v === undefined || v === null) v = k.bawaan || '';
    switch (k.tipe) {
      case 'teks_panjang': ctl = '<textarea id="' + id + '" name="' + k.kode + '" rows="3"' + mati + '>' + esc(v) + '</textarea>'; break;
      case 'angka': ctl = '<input id="' + id + '" name="' + k.kode + '" inputmode="decimal" value="' + esc(v) + '"' + mati + '>'; break;
      case 'tanggal': ctl = '<input id="' + id + '" name="' + k.kode + '" type="date" value="' + esc(BS.iso(v)) + '"' + mati + '>'; break;
      case 'bulan_tahun':
        var bt = String(v || '').match(/^(\d{4})-(\d{1,2})/), th = bt ? bt[1] : '', bl = bt ? +bt[2] : '';
        ctl = '<div class="bulan-tahun" data-bt><select id="' + id + '" aria-label="Bulan"' + mati + '><option value="">— Bulan —</option>' + BULAN_ID.map(function (b, i) { return '<option value="' + (i + 1) + '"' + (bl === i + 1 ? ' selected' : '') + '>' + b + '</option>'; }).join('') + '</select><input inputmode="numeric" maxlength="4" placeholder="Tahun" aria-label="Tahun" value="' + esc(th) + '"' + mati + '></div><span class="pratinjau-nilai" data-pratinjau>' + esc(v ? BS.formatTanggal(v, o.polaProduksi || BS.POLA_BAWAAN.produksi) : '') + '</span>'; break;
      case 'dropdown': case 'relasi_klien': case 'relasi_kapal': case 'relasi_katalog': case 'relasi_instansi':
        var op = k.tipe === 'dropdown' ? k.pilihan : F.opsiSumber(k.tipe, o.data);
        ctl = '<select id="' + id + '" name="' + k.kode + '"' + mati + '><option value="">— Pilih —</option>' + op.map(function (x) { return '<option value="' + esc(x.nilai) + '"' + (String(v) === String(x.nilai) ? ' selected' : '') + '>' + esc(x.label) + '</option>'; }).join('') + (v && !op.some(function (x) { return String(x.nilai) === String(v); }) ? '<option value="' + esc(v) + '" selected>' + esc(v) + '</option>' : '') + '</select>'; break;
      case 'pilihan_ganda': case 'relasi_jenis': case 'relasi_teknisi':
        var op2 = k.tipe === 'pilihan_ganda' ? k.pilihan : F.opsiSumber(k.tipe, o.data), arr = Array.isArray(v) ? v.map(String) : BS.csv(v);
        ctl = '<div class="pilihan-ganda" data-ganda role="group" aria-label="' + esc(k.label) + '">' + op2.map(function (x) { return '<label class="cek-pil"><input type="checkbox" value="' + esc(x.nilai) + '"' + (arr.indexOf(String(x.nilai)) >= 0 ? ' checked' : '') + mati + '><span>' + esc(x.label) + '</span></label>'; }).join('') + (op2.length ? '' : '<span class="redup kecil">Belum ada pilihan.</span>') + '</div>'; break;
      case 'ya_tidak': ctl = '<label class="saklar hijau"><input type="checkbox" id="' + id + '" data-yt' + (v === 'Y' || v === true ? ' checked' : '') + mati + '><span class="jalur"></span><span data-yt-label>' + (v === 'Y' || v === true ? 'Ya' : 'Tidak') + '</span></label>'; break;
      case 'unggah_file':
        var daftar = Array.isArray(v) ? v : BS.json(v, []);
        ctl = '<div data-unggah="' + esc(o.folder || 'FOTO') + '" data-nilai="' + esc(JSON.stringify(daftar || [])) + '">' + F.galeri(daftar, o.mati) + (o.mati ? '' : '<label class="zona-unggah" style="margin-top:10px">' + ik('camera') + '<span>Ambil Foto / Pilih Berkas</span><small>JPG, PNG, PDF · foto dikompres otomatis</small><input type="file" accept="image/*,application/pdf" capture="environment" multiple hidden></label>') + '</div>'; break;
      default: ctl = '<input id="' + id + '" name="' + k.kode + '" value="' + esc(v) + '"' + mati + (k.kode === 'imo' ? ' inputmode="numeric" maxlength="7"' : '') + (k.kode === 'email' ? ' type="email"' : '') + '>';
    }
    return '<div class="isian' + (penuh ? ' penuh' : '') + '" data-kode="' + esc(k.kode) + '" data-tipe="' + esc(k.tipe) + '"><label for="' + id + '">' + esc(k.label) + wajib + '</label>' + ctl + (k.bantuan ? '<span class="bantu">' + esc(k.bantuan) + '</span>' : '') + '</div>';
  };
  F.galeri = function (daftar, mati) {
    if (!daftar || !daftar.length) return '<div class="galeri" data-galeri></div>';
    return '<div class="galeri" data-galeri>' + daftar.map(function (f, i) {
      var gb = /^image\//.test(f.mime || '') || /thumbnail|^data:image/.test(f.url || '');
      return '<div class="foto" title="' + esc(f.nama) + '">' + (gb ? '<img src="' + esc(f.url) + '" alt="' + esc(f.nama) + '" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement(\'div\'),{className:\'proses\',textContent:\'Foto\'}))">' : '<a href="' + esc(f.url) + '" target="_blank" rel="noopener" class="proses">' + ik('file-text') + '</a>') + (f.proses ? '<div class="proses">' + esc(f.proses) + '</div>' : '') + (mati || f.proses ? '' : '<button type="button" data-hapus-foto="' + i + '" aria-label="Hapus">' + ik('x', 'k') + '</button>') + '</div>';
    }).join('') + '</div>';
  };
  /* Pasang perilaku interaktif pada formulir (sekali per elemen akar) */
  F.pasang = function (root, o) {
    o = o || {};
    if (root._formTerpasang) return; root._formTerpasang = true;
    root.addEventListener('change', function (e) {
      var t = e.target, bt = t.closest('[data-bt]');
      if (bt) { var isi = bt.closest('.isian'), v = F.nilaiBT(bt); var pr = isi.querySelector('[data-pratinjau]'); if (pr) pr.textContent = v ? BS.formatTanggal(v, o.polaProduksi || BS.POLA_BAWAAN.produksi) : ''; }
      if (t.matches('[data-yt]')) { var l = t.parentNode.querySelector('[data-yt-label]'); if (l) l.textContent = t.checked ? 'Ya' : 'Tidak'; }
      if (t.type === 'file' && t.closest('[data-unggah]')) { F.unggahBerkas(t.closest('[data-unggah]'), t.files, o); t.value = ''; }
      var isi2 = t.closest('.isian.galat'); if (isi2) { isi2.classList.remove('galat'); var g = isi2.querySelector('.galat-isian'); if (g) g.remove(); }
      if (o.saatUbah) o.saatUbah(t);
    });
    root.addEventListener('input', function (e) { if (o.saatUbah && !e.target.closest('[data-bt]')) o.saatUbah(e.target); var isi2 = e.target.closest('.isian.galat'); if (isi2) { isi2.classList.remove('galat'); var g = isi2.querySelector('.galat-isian'); if (g) g.remove(); } });
    root.addEventListener('click', function (e) {
      var h = e.target.closest('[data-hapus-foto]'); if (!h) return;
      var w0 = h.closest('[data-unggah]'), arr = BS.json(w0.getAttribute('data-nilai'), []);
      arr.splice(+h.getAttribute('data-hapus-foto'), 1); F.aturGaleri(w0, arr); if (o.saatUbah) o.saatUbah(w0);
    });
  };
  F.nilaiBT = function (bt) { var b = bt.querySelector('select').value, t = bt.querySelector('input').value.trim(); return b && /^\d{4}$/.test(t) ? t + '-' + BS.pad(b) : ''; };
  F.aturGaleri = function (w0, arr) { w0.setAttribute('data-nilai', JSON.stringify(arr)); var g = w0.querySelector('[data-galeri]'); var baru = document.createElement('div'); baru.innerHTML = F.galeri(arr, false); g.replaceWith(baru.firstChild); };
  F.unggahBerkas = function (w0, files, o) {
    Array.prototype.slice.call(files || []).slice(0, 8).forEach(function (file) {
      var arr = BS.json(w0.getAttribute('data-nilai'), []), tmp = { id: '', nama: file.name, mime: file.type, url: '', proses: 'Mengunggah…' };
      try { if (/^image\//.test(file.type)) tmp.url = URL.createObjectURL(file); } catch (e) { }
      arr.push(tmp); F.aturGaleri(w0, arr); w0._sibuk = (w0._sibuk || 0) + 1;
      Unggah.kirim(file, w0.getAttribute('data-unggah')).then(function (info) {
        var a = BS.json(w0.getAttribute('data-nilai'), []), i = a.findIndex(function (x) { return x.proses && x.nama === file.name; });
        if (i >= 0) a[i] = { id: info.id, nama: info.nama, mime: info.mime, url: info.url }; F.aturGaleri(w0, a);
        if (o.saatUbah) o.saatUbah(w0);
      }, function (er) {
        var a = BS.json(w0.getAttribute('data-nilai'), []); a = a.filter(function (x) { return !(x.proses && x.nama === file.name); }); F.aturGaleri(w0, a); UI.galat(er);
      }).then(function () { w0._sibuk--; });
    });
  };
  F.ambil = function (root, def, o) {
    o = o || {}; var out = {};
    U.$$('.isian[data-kode]', root).forEach(function (e) {
      var kode = e.getAttribute('data-kode'), tipe = e.getAttribute('data-tipe');
      if (o.hanya && o.hanya.indexOf(kode) < 0) return;
      if (tipe === 'bulan_tahun') out[kode] = F.nilaiBT(e.querySelector('[data-bt]'));
      else if (tipe === 'ya_tidak') out[kode] = e.querySelector('[data-yt]').checked ? 'Y' : 'N';
      else if (['pilihan_ganda', 'relasi_jenis', 'relasi_teknisi'].indexOf(tipe) >= 0) out[kode] = U.$$('[data-ganda] input:checked', e).map(function (c) { return c.value; });
      else if (tipe === 'unggah_file') out[kode] = BS.json(e.querySelector('[data-unggah]').getAttribute('data-nilai'), []).filter(function (f) { return f.id; });
      else { var c = e.querySelector('input, select, textarea'); if (c) out[kode] = c.value.trim(); }
    });
    return out;
  };
  F.sedangUnggah = function (root) { return U.$$('[data-unggah]', root).some(function (x) { return x._sibuk > 0; }); };
  F.validasi = function (root, def, nilai) {
    var g = {};
    (def.kolom || []).forEach(function (k) {
      if (!k.aktif || !k.wajib) return;
      if (!root.querySelector('.isian[data-kode="' + k.kode + '"]')) return;
      var v = nilai[k.kode]; if (v === undefined || v === null || String(v).trim() === '' || (Array.isArray(v) && !v.length)) g[k.kode] = k.label + ' wajib diisi.';
    });
    if (Object.keys(g).length) { K.tandaiGalat(root, g); return false; }
    return true;
  };

  /* ---------------------------------------------------------------- unggah */
  var Unggah = w.Unggah = {
    POTONG: 1572864,   // 1,5 MB (kelipatan 3 → base64 potongan bisa disambung)
    kompres: function (file) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400 * 1024) return Promise.resolve(file);
      return new Promise(function (ok) {
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var s = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { ok(b && b.size < file.size ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file); }, 'image/jpeg', .82);
        };
        img.onerror = function () { URL.revokeObjectURL(url); ok(file); };
        img.src = url;
      });
    },
    b64: function (blob) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(String(r.result).replace(/^data:[^,]*,/, '')); }; r.onerror = gagal; r.readAsDataURL(blob); }); },
    kirim: function (file, folder) {
      var self = this;
      if (file.size > 15 * 1024 * 1024) return Promise.reject(new ApiError('VALIDATION', 'Ukuran berkas maksimal 15 MB.'));
      return this.kompres(file).then(function (f) {
        var mime = f.type || 'application/octet-stream';
        if (f.size <= 3.5 * 1024 * 1024) return self.b64(f).then(function (d) { return T('berkas.unggah', { nama: f.name, mime: mime, ukuran: f.size, folder: folder, data: d }, { batasMs: 120000 }); });
        var n = Math.ceil(f.size / self.POTONG);
        return T('berkas.mulai', { nama: f.name, mime: mime, ukuran: f.size, folder: folder, potong: n }).then(function (m) {
          var urut = Promise.resolve();
          for (var i = 0; i < n; i++) (function (i) { urut = urut.then(function () { return self.b64(f.slice(i * self.POTONG, (i + 1) * self.POTONG)).then(function (d) { return T('berkas.potong', { uid: m.uid, ke: i, data: d }, { batasMs: 120000 }); }); }); })(i);
          return urut.then(function () { return T('berkas.selesai', { uid: m.uid }, { batasMs: 120000 }); });
        });
      });
    }
  };

  /* ---------------------------------------------------------------- grafik SVG */
  var WARNA = ['#4F67E8', '#6FD0C0', '#FF9A4D', '#F25C5C', '#3DBE7A', '#7A6FD8', '#1E2350'];
  K.WARNA = WARNA;
  var G = w.Grafik = {
    batang: function (data, seri, o) {
      o = o || {}; var W = 640, H = o.tinggi || 220, pl = 34, pb = 28, pt = 12, maks = 1;
      data.forEach(function (d) { seri.forEach(function (s) { maks = Math.max(maks, +d.nilai[s.kunci] || 0); }); });
      maks = G.bulat(maks); var lebarG = (W - pl - 8) / data.length, lb = Math.min(18, (lebarG - 10) / seri.length), svg = '';
      for (var g = 0; g <= 4; g++) { var y = pt + (H - pt - pb) * (1 - g / 4); svg += '<line x1="' + pl + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#E6E8F5"/><text x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="#8A8FB0">' + G.pendek(maks * g / 4) + '</text>'; }
      data.forEach(function (d, i) {
        var x0 = pl + i * lebarG + (lebarG - lb * seri.length - (seri.length - 1) * 3) / 2;
        seri.forEach(function (s, j) { var v = +d.nilai[s.kunci] || 0, h = (H - pt - pb) * v / maks, x = x0 + j * (lb + 3), y = H - pb - h; svg += '<rect x="' + x + '" y="' + y + '" width="' + lb + '" height="' + Math.max(0, h) + '" rx="4" fill="' + (s.warna || WARNA[j]) + '"><title>' + esc(d.label + ' · ' + s.label + ': ' + (o.uang ? U.uang(v) : BS.ribuan(v))) + '</title></rect>'; });
        svg += '<text x="' + (pl + i * lebarG + lebarG / 2) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="11" fill="' + (d.sorot ? '#4F67E8' : '#5C6185') + '" font-weight="' + (d.sorot ? 600 : 400) + '">' + esc(d.label) + '</text>';
      });
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik batang') + '" style="width:100%;height:auto;display:block">' + svg + '</svg>' + G.legenda(seri);
    },
    garis: function (data, seri, o) {
      o = o || {}; var W = 640, H = o.tinggi || 200, pl = 48, pb = 26, pt = 12, maks = 1, svg = '';
      data.forEach(function (d) { seri.forEach(function (s) { maks = Math.max(maks, +d.nilai[s.kunci] || 0); }); }); maks = G.bulat(maks);
      var lx = (W - pl - 10) / Math.max(1, data.length - 1);
      for (var g = 0; g <= 4; g++) { var y = pt + (H - pt - pb) * (1 - g / 4); svg += '<line x1="' + pl + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" stroke="#E6E8F5"/><text x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="10" fill="#8A8FB0">' + G.pendek(maks * g / 4) + '</text>'; }
      seri.forEach(function (s, j) {
        var pts = data.map(function (d, i) { return [pl + i * lx, H - pb - (H - pt - pb) * (+d.nilai[s.kunci] || 0) / maks]; });
        svg += '<polyline fill="none" stroke="' + (s.warna || WARNA[j]) + '" stroke-width="2.5" stroke-linejoin="round" points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '"/>';
        pts.forEach(function (p, i) { svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#fff" stroke="' + (s.warna || WARNA[j]) + '" stroke-width="2"><title>' + esc(data[i].label + ': ' + (o.uang ? U.uang(data[i].nilai[s.kunci]) : data[i].nilai[s.kunci])) + '</title></circle>'; });
      });
      data.forEach(function (d, i) { svg += '<text x="' + (pl + i * lx) + '" y="' + (H - 6) + '" text-anchor="middle" font-size="11" fill="#5C6185">' + esc(d.label) + '</text>'; });
      return '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.judul || 'Grafik garis') + '" style="width:100%;height:auto;display:block">' + svg + '</svg>' + G.legenda(seri);
    },
    donat: function (data, o) {
      o = o || {}; var total = data.reduce(function (n, d) { return n + (+d.nilai || 0); }, 0), r = 54, c = 2 * Math.PI * r, off = 0, svg = '';
      if (!total) return '<div class="redup kecil" style="padding:20px 0;text-align:center">Belum ada data.</div>';
      data.forEach(function (d, i) { var p = (+d.nilai || 0) / total, pj = p * c; svg += '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + (d.warna || WARNA[i % WARNA.length]) + '" stroke-width="18" stroke-dasharray="' + pj + ' ' + (c - pj) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 70 70)"><title>' + esc(d.label + ': ' + d.nilai) + '</title></circle>'; off += pj; });
      return '<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><svg viewBox="0 0 140 140" width="140" height="140" role="img" aria-label="' + esc(o.judul || 'Grafik donat') + '">' + svg + '<text x="70" y="68" text-anchor="middle" font-size="22" font-weight="700" fill="#1E2350" font-family="Rubik, sans-serif">' + total + '</text><text x="70" y="86" text-anchor="middle" font-size="10" fill="#8A8FB0">' + esc(o.satuan || 'total') + '</text></svg><div style="display:grid;gap:6px;font-size:13px">' + data.map(function (d, i) { return '<span style="display:flex;gap:8px;align-items:center"><i class="titik" style="background:' + (d.warna || WARNA[i % WARNA.length]) + '"></i>' + esc(d.label) + ' <b style="margin-left:auto;padding-left:10px">' + d.nilai + '</b></span>'; }).join('') + '</div></div>';
    },
    legenda: function (seri) { return '<div style="display:flex;gap:16px;justify-content:center;margin-top:8px;font-size:12.5px;color:#5C6185">' + seri.map(function (s, j) { return '<span style="display:inline-flex;gap:6px;align-items:center"><i style="width:10px;height:10px;border-radius:3px;background:' + (s.warna || WARNA[j]) + ';display:inline-block"></i>' + esc(s.label) + '</span>'; }).join('') + '</div>'; },
    bulat: function (n) { if (n <= 5) return 5; var p = Math.pow(10, Math.floor(Math.log10(n))), m = n / p; return (m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; },
    pendek: function (n) { return n >= 1e9 ? (n / 1e9).toFixed(1).replace('.0', '') + 'M' : n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + 'jt' : n >= 1e3 ? (n / 1e3).toFixed(0) + 'rb' : String(Math.round(n)); }
  };

  /* ---------------------------------------------------------------- kalender strip */
  K.HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  K.kalender = function (pilih, acara) {
    var d = BS.keTanggal(pilih), dow = d.getDay(), senin = BS.tambahHari(pilih, dow === 0 ? -6 : 1 - dow), hari = [], peta = {};
    (acara || []).forEach(function (a) { (peta[a.tanggal] = peta[a.tanggal] || []).push(a); });
    for (var i = 0; i < 5; i++) hari.push(BS.tambahHari(senin, i));
    var warna = { jadwal: '#6FD0C0', kedaluwarsa: '#F25C5C', revisi: '#FF9A4D' };
    return '<div class="strip-hari">' + hari.map(function (t) {
      var dt = BS.keTanggal(t), ac = peta[t] || [];
      return '<button class="hari' + (t === pilih ? ' pilih' : '') + '" data-aksi="pilihHari" data-tgl="' + t + '" aria-label="' + BS.tglIndo(t) + ', ' + ac.length + ' agenda"><small>' + K.HARI[dt.getDay()] + '</small><b>' + dt.getDate() + '</b><span class="tt">' + ac.slice(0, 3).map(function (a) { return '<i style="background:' + (warna[a.jenis] || '#4F67E8') + '"></i>'; }).join('') + '</span></button>';
    }).join('') + '</div>';
  };

  /* ---------------------------------------------------------------- ilustrasi banner (orisinal) */
  K.ilustrasi = function () {
    return '<svg viewBox="0 0 320 220" aria-hidden="true"><path d="M180 210c-60-10-90-70-60-130 25-48 100-66 150-30 52 38 44 120-10 150-25 14-50 14-80 10z" fill="#6E85F0" opacity=".55"/><path d="M60 214c-28-40-18-104 34-128 40-18 82 6 96 42 18 46-10 84-54 92-30 6-58 4-76-6z" fill="#7F93F2" opacity=".5"/><path d="M228 60c22-26 66-24 82 6" stroke="#9FB0F7" stroke-width="3" fill="none" stroke-linecap="round"/>' +
      '<g transform="translate(36 120)"><rect x="0" y="18" width="98" height="62" rx="26" fill="#FF8A3D"/><rect x="0" y="18" width="98" height="62" rx="26" fill="url(#gk)"/><rect x="22" y="18" width="10" height="62" fill="#E8590C"/><rect x="66" y="18" width="10" height="62" fill="#E8590C"/><rect x="40" y="38" width="20" height="14" rx="3" fill="#fff" opacity=".9"/><rect x="6" y="80" width="86" height="8" rx="4" fill="#1E2350" opacity=".25"/></g>' +
      '<g transform="translate(150 22)"><circle cx="40" cy="26" r="20" fill="#F3C9A8"/><path d="M20 24c0-16 12-24 22-24s20 8 20 20c-6-6-16-8-26-6-6 1-12 6-16 10z" fill="#1E2350"/><rect x="34" y="44" width="12" height="10" rx="4" fill="#F3C9A8"/><path d="M10 74c0-14 12-24 30-24s30 10 30 24v66H10z" fill="#fff"/><path d="M40 52l-6 14 6 6 6-6z" fill="#4F67E8"/><rect x="12" y="140" width="56" height="58" rx="8" fill="#1E2350"/><path d="M60 82l26 18-8 10-26-14z" fill="#F3C9A8"/><g transform="rotate(-12 86 96)"><rect x="70" y="72" width="40" height="52" rx="6" fill="#1E2350"/><rect x="74" y="78" width="32" height="40" rx="3" fill="#EEF0FF"/><path d="M80 90h20M80 98h14M80 106h18" stroke="#4F67E8" stroke-width="2.4" stroke-linecap="round"/><path d="M84 112l4 4 8-8" stroke="#3DBE7A" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g><rect x="6" y="196" width="30" height="8" rx="4" fill="#0F1438"/><rect x="44" y="196" width="30" height="8" rx="4" fill="#0F1438"/></g>' +
      '<g transform="translate(250 130)"><circle r="26" fill="none" stroke="#fff" stroke-width="12"/><circle r="26" fill="none" stroke="#F25C5C" stroke-width="12" stroke-dasharray="20.4 20.4"/></g><defs><linearGradient id="gk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs></svg>';
  };

  /* ---------------------------------------------------------------- pratinjau sertifikat */
  K.sertifikat = function (d, o) {
    o = o || {}; var P = d.perusahaan || {}, s = d.s, u0 = d.unit[0] || {}, a4 = o.kertas === 'A4', draf = s.status !== 'TERBIT';
    var qr = d.verifikasi ? QR.svg(d.verifikasi, { tepi: 1 }) : ik('qr', 'b');
    var unitBaris = d.unit.map(function (u) { return '<tr><td>' + u.no + '</td><td>' + esc(u.nomor_seri || '-') + '</td><td>' + esc(u.lokasi_unit || '-') + '</td><td>' + esc(u.produksi_fmt || '-') + '</td><td>' + esc(u.hasil_label || '') + '</td></tr>'; }).join('');
    return '<div class="kertas' + (a4 ? ' a4' : '') + '">' + (draf ? '<div class="tanda-air"><span>' + (s.status === 'DICABUT' ? 'DICABUT' : 'DRAFT') + '</span></div>' : (s.status === 'DICABUT' ? '<div class="tanda-air"><span>DICABUT</span></div>' : '')) +
      '<div class="kop"><span class="logo">' + (P.LOGO_ID ? '<img src="https://drive.google.com/thumbnail?id=' + esc(P.LOGO_ID) + '&sz=w200" alt="">' : ik('anchor', 'b')) + '</span><div><b>' + esc(String(P.NAMA_PERUSAHAAN || '').toUpperCase()) + '</b><small>' + esc(P.TAGLINE) + '</small><small>' + esc(P.ALAMAT) + ' • Tel: ' + esc(P.TELEPON) + '</small></div><div class="resmi"><span>' + (draf ? 'DRAFT' : 'OFFICIAL') + ' CERTIFICATE</span><br>Format: ' + (a4 ? 'A4 (210 × 297 mm)' : 'F4 / Folio (215 × 330 mm)') + '</div></div>' +
      '<h2 class="judul-s">CERTIFICATE OF INSPECTION &amp; RE-CERTIFICATION</h2><div class="sub-s">' + esc(d.jenis.nama_en || d.jenis.nama) + (d.jenis.standar ? ' — ' + esc(d.jenis.standar) : '') + '</div>' +
      '<div class="blok"><div><small>Vessel Name</small><b>' + esc(d.kapal.nama) + '</b></div><div><small>Certificate Number</small><b class="biru">' + esc(s.nomor || 'Diberikan saat terbit') + '</b></div><div><small>' + (s.level === 'SERI' ? 'Equipment Serial Number' : 'Inspected Units') + '</small><b>' + esc(s.level === 'SERI' ? (u0.nomor_seri || '-') : d.unit.length + ' unit') + '</b></div><div><small>Manufacturer &amp; Capacity</small><b>' + esc([u0.merk, u0.model].filter(Boolean).join(' ') || u0.katalog_nama || '-') + (u0.kapasitas ? ' • ' + esc(u0.kapasitas) : '') + '</b></div><div><small>IMO Number</small><b>' + esc(d.kapal.imo || '-') + '</b></div><div><small>Owner / Company</small><b>' + esc(d.klien.nama || '-') + '</b></div></div>' +
      '<div class="tgl-baris"><div class="tgl"><small>Issue Date</small><b>' + esc(d.fmt.terbit) + '</b></div><div class="tgl"><small>Next Inspection Date</small><b class="biru">' + esc(d.fmt.berikut) + '</b></div><div class="tgl"><small>Production Date</small><b>' + esc(d.fmt.produksi || '-') + '</b></div></div>' +
      (s.level !== 'SERI' || d.unit.length > 1 ? '<table><thead><tr><th>No</th><th>Serial Number</th><th>Location</th><th>Production</th><th>Result</th></tr></thead><tbody>' + unitBaris + '</tbody></table>' : '') +
      '<p class="pernyataan">' + esc(P.TEKS_SERTIFIKAT) + '</p>' +
      '<div class="ttd"><div><small class="redup">AUTHORIZED BY</small>' + (s.disetujui_oleh ? '<em>Approved Digitally</em>' : '<em style="color:#8A8FB0">Menunggu persetujuan QC</em>') + '<b>' + esc(P.PENANDATANGAN) + '</b><br><small class="redup">' + esc(P.JABATAN_TTD) + '</small></div><div class="qr-blok"><span class="qr">' + qr + '</span><span><b style="font-size:.9em">QR Verification</b><br><small class="redup">Scan to verify authenticity</small><br><small style="color:#4F67E8">' + esc(s.nomor ? 'ID: ' + s.nomor : 'Aktif setelah terbit') + '</small></span></div></div></div>';
  };
  K.miniSertifikat = function (s, kapal, jo, unit) {
    unit = unit || {};
    return '<div class="mini-sert"><div class="tanda-air"><span>DRAFT</span></div><div style="text-align:center"><b style="color:#4F67E8;font-size:12px;letter-spacing:.03em">' + esc(((Sesi.boot || {}).branding || {}).NAMA_PERUSAHAAN || '').toUpperCase() + '</b><br><b style="font-size:13px">CERTIFICATE OF INSPECTION</b></div><dl><dt>Kapal</dt><dd>' + esc(kapal) + '</dd><dt>Job Order</dt><dd>' + esc(jo) + '</dd><dt>Alat</dt><dd>' + esc(s.jenis_kode + (s.nomor_seri ? ' · ' + s.nomor_seri : ' · ' + (s.unit || []).length + ' unit')) + '</dd><dt>Produksi</dt><dd>' + esc(unit.bulan_produksi ? BS.formatTanggal(unit.bulan_produksi, BS.POLA_BAWAAN.produksi) : '-') + '</dd><dt>Hasil</dt><dd style="color:#3DBE7A">' + esc(unit.hasil_label || '-') + '</dd></dl><div class="baris-flex" style="border-top:1px solid #E6E8F5;padding-top:10px"><small class="redup">Petugas QC<br><b style="color:#1E2350">' + esc((Sesi.me || {}).nama || '') + '</b></small><span class="spasi"></span><span class="tbl-ikon kecil">' + ik('qr', 'k') + '</span></div></div>';
  };
  K.surat = function (d) {
    var P = (Sesi.boot || {}).branding || {};
    return '<div class="kertas a4 surat">' + (d.status !== 'TERBIT' ? '<div class="tanda-air"><span>DRAFT</span></div>' : '') + '<div class="kop"><span class="logo">' + ik('anchor', 'b') + '</span><div><b>' + esc(String(P.NAMA_PERUSAHAAN || '').toUpperCase()) + '</b><small>' + esc(P.TAGLINE) + '</small><small>' + esc(P.ALAMAT) + ' • Tel: ' + esc(P.TELEPON) + '</small></div></div>' +
      '<div style="text-align:right;margin-top:4%">' + esc(P.CABANG) + ', ' + esc(BS.tglIndo(d.tanggal)) + '</div><table style="width:auto;margin-top:2%;font-size:.95em"><tr><td style="border:0;padding:.1em .8em .1em 0">Nomor</td><td style="border:0;padding:.1em 0">: ' + esc(d.nomor || '(diberikan saat terbit)') + '</td></tr><tr><td style="border:0;padding:.1em .8em .1em 0">Lampiran</td><td style="border:0;padding:.1em 0">: ' + esc(d.lampiran || '-') + '</td></tr><tr><td style="border:0;padding:.1em .8em .1em 0">Perihal</td><td style="border:0;padding:.1em 0"><b>: ' + esc(d.perihal || '') + '</b></td></tr></table>' +
      '<div style="margin-top:4%">Kepada Yth.<br><b>' + esc(d.kepada || '') + '</b><br>' + esc(d.instansi || '') + '<br>' + esc(d.alamat || '') + '<br>di Tempat</div><div class="isi-surat">Dengan hormat,\n\n' + esc(d.isi || '') + '\n\nDemikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.</div>' +
      '<div style="margin-top:auto;padding-top:5%">Hormat kami,<br><b>' + esc(P.NAMA_PERUSAHAAN) + '</b><br><br><br><b>' + esc(P.PENANDATANGAN) + '</b><br><small class="redup">' + esc(P.JABATAN_TTD) + '</small></div></div>';
  };

  /* ---------------------------------------------------------------- ekspor */
  var Ekspor = w.Ekspor = {
    unduh: function (blob, nama) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); },
    unduhB64: function (b64, nama, mime) { var bin = atob(b64), arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); this.unduh(new Blob([arr], { type: mime }), nama); },
    xlsx: function (judul, kolom, baris) {
      var enc = new TextEncoder(), xe = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); };
      var kol = function (i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
      var sel = function (v, r, c, gaya) { var ref = kol(c) + r; if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + (gaya ? ' s="' + gaya + '"' : '') + '><v>' + v + '</v></c>'; return '<c r="' + ref + '" t="inlineStr"' + (gaya ? ' s="' + gaya + '"' : '') + '><is><t xml:space="preserve">' + xe(v === undefined || v === null ? '' : v) + '</t></is></c>'; };
      var rows = '<row r="1">' + sel(judul, 1, 0, 1) + '</row><row r="3">' + kolom.map(function (k, j) { return sel(k.label, 3, j, 2); }).join('') + '</row>';
      baris.forEach(function (b, i) { rows += '<row r="' + (i + 4) + '">' + kolom.map(function (k, j) { var v = b[k.kode]; return sel(k.tipe === 'angka' ? (Number(v) || 0) : v, i + 4, j, k.tipe === 'angka' ? 3 : 0); }).join('') + '</row>'; });
      var lebar = '<cols>' + kolom.map(function (k, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + Math.min(48, Math.max(12, k.label.length + 4)) + '" customWidth="1"/>'; }).join('') + '</cols>';
      var berkas = {
        '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
        '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
        'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Laporan" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
        'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.##"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4F67E8"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" applyFont="1"/><xf fontId="2" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>',
        'xl/worksheets/sheet1.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' + lebar + '<sheetData>' + rows + '</sheetData></worksheet>'
      };
      var bagian = [], pusat = [], ofs = 0;
      Object.keys(berkas).forEach(function (nama) {
        var nb = enc.encode(nama), data = enc.encode(berkas[nama]), crc = QR.crc32(data, 0, data.length);
        var h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
        var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, 0, true); c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, ofs, true);
        bagian.push(new Uint8Array(h.buffer), nb, data); pusat.push(new Uint8Array(c.buffer), nb);
        ofs += 30 + nb.length + data.length;
      });
      var ukPusat = pusat.reduce(function (n, x) { return n + x.length; }, 0), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, Object.keys(berkas).length, true); e.setUint16(10, Object.keys(berkas).length, true); e.setUint32(12, ukPusat, true); e.setUint32(16, ofs, true);
      return new Blob(bagian.concat(pusat, [new Uint8Array(e.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    },
    cetak: function (isiHtml, o) {
      o = o || {};
      var uk = o.kertas === 'F4' ? [215, 330] : [210, 297]; if (o.orientasi === 'LANSKAP') uk = [uk[1], uk[0]];
      var css = new URL('css/style.css', location.href).href;
      var html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(o.judul || 'Cetak') + '</title><link rel="stylesheet" href="' + css + '"><style>@page{size:' + uk[0] + 'mm ' + uk[1] + 'mm;margin:' + (o.tanpaMargin ? '0' : '12mm') + '}body{background:#fff;margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.kertas{border:0;max-width:none;width:' + uk[0] + 'mm;height:' + uk[1] + 'mm;aspect-ratio:auto;font-size:11pt;border-radius:0}.cetak-laporan{font-size:9.5pt}.cetak-laporan table{width:100%;border-collapse:collapse}.cetak-laporan th,.cetak-laporan td{border:1px solid #C5C5D6;padding:4px 6px;text-align:left}.cetak-laporan th{background:#ECEDF7}.cetak-laporan td.num{text-align:right}</style></head><body>' + isiHtml + '</body></html>';
      var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden'; document.body.appendChild(f);
      var d = f.contentDocument; d.open(); d.write(html); d.close();
      var jalan = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { UI.toast('Browser memblokir cetak. Gunakan Ctrl+P.', 'peringatan'); } setTimeout(function () { f.remove(); }, 60000); };
      var sudah = false, sekali = function () { if (sudah) return; sudah = true; setTimeout(jalan, 150); };   // cetak tepat sekali: setelah CSS termuat, atau paling lambat 1,5 dtk
      var link = d.querySelector('link');
      if (link) { link.onload = sekali; link.onerror = sekali; if (link.sheet) sekali(); setTimeout(sekali, 1500); } else sekali();
    }
  };
})(window);
