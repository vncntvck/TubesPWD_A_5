/* ================================================================
   CARIEZ — detail.js  (versi dinamis)
   Mengambil data mobil dari backend/api/detail_mobil.php berdasarkan
   ?id=ID di URL, lalu mengisi semua elemen DOM tanpa mengubah CSS.
   ================================================================ */

(function () {
    'use strict';

    /* ── Path API ──────────────────────────────────────────────── */
    var API_BASE = '../backend/api/';

    /* ── Ambil ID mobil dari URL ────────────────────────────────── */
    var params = new URLSearchParams(window.location.search);
    var idParam = params.get('id') || '';
    var carId   = /^\d+$/.test(idParam) ? parseInt(idParam, 10) : 0;
    var mobilDetailAktif = null;

    /* Jika tidak ada ID, redirect ke katalog */
    if (!carId || carId < 1) {
        window.location.replace('catalog.xhtml');
        return;
    }

    /* ── Simpan ID agar halaman pembayaran bisa mengambilnya ───── */
    if (carId) sessionStorage.setItem('id_mobil', carId);

    var motionOK = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ==============================================================
       IMAGE MAPPING
       Cocokkan nama mobil dari DB dengan file yang ada di folder Img.
       Kunci: kata-kata dari merek/model (lowercase, tanpa spasi).
       Nilai: { hero, thumbs[] } — semua path relatif dari Frontend/
    ============================================================== */
    var IMG_BASE = 'Img/Mobil_New/';

    /* Thumbnail interior per merek/model */
    var INTERIOR_MAZDA_MX5 = [
        IMG_BASE + 'Interior Mazda/Interior Mazda MX5/usnpx-26mazdamiata-jmv-0011.webp',
        IMG_BASE + 'Interior Mazda/Interior Mazda MX5/usnpx-26mazdamiata-jmv-0353.webp',
        IMG_BASE + 'Interior Mazda/Interior Mazda MX5/usnpx-26mazdamiata-jmv-0965.webp',
        IMG_BASE + 'Interior Mazda/Interior Mazda MX5/usnpx-26mazdamiata-jmv-0830.webp',
    ];
    var INTERIOR_RX7 = [
        IMG_BASE + 'Interior Mazda/rx7/rs7 dashboard.jpeg',
        IMG_BASE + 'Interior Mazda/rx7/rs7 mesin.jpeg',
        IMG_BASE + 'mazzda/Mazda RX7 FD.png',
        IMG_BASE + 'mazzda/Mazda RX7 FD.png',
    ];
    var INTERIOR_RX8 = [
        IMG_BASE + 'Interior Mazda/interior rx8/rx8 dashboard.webp',
        IMG_BASE + 'Interior Mazda/interior rx8/rx8 bawah.webp',
        IMG_BASE + 'mazzda/Mazda RX8.png',
        IMG_BASE + 'mazzda/Mazda RX8.png',
    ];
    var INTERIOR_MAZDA3 = [
        IMG_BASE + 'Interior Mazda/interior mazda 3 hatchback/mazda dashborad.webp',
        IMG_BASE + 'Interior Mazda/interior mazda 3 hatchback/mazda depan.webp',
        IMG_BASE + 'mazzda/Mazda3 hatchback.png',
        IMG_BASE + 'mazzda/Mazda3 hatchback.png',
    ];
    var INTERIOR_COSMO = [
        IMG_BASE + 'Interior Mazda/cosmo/cosmo 1.jpeg',
        IMG_BASE + 'Interior Mazda/cosmo/cosmo 2.jpeg',
        IMG_BASE + 'mazzda/Mazda_Cosmo_Sport_110S_png._1967_Mazda_Cosmo_110_Sport-23.png',
        IMG_BASE + 'mazzda/Mazda_Cosmo_Sport_110S_png._1967_Mazda_Cosmo_110_Sport-23.png',
    ];
    var INTERIOR_TOYOTA = [
        IMG_BASE + 'toyota/Toyota_GR86.png',
        IMG_BASE + 'toyota/Toyota_GR86.png',
        IMG_BASE + 'toyota/Toyota_GR86.png',
        IMG_BASE + 'toyota/Toyota_GR86.png',
    ];

    /* Gambar default jika tidak ada yang cocok */
    var DEFAULT_IMG    = 'Img/unit-belum-tersedia.svg';
    var DEFAULT_THUMBS = [DEFAULT_IMG, DEFAULT_IMG, DEFAULT_IMG, DEFAULT_IMG];

    /**
     * Cari gambar berdasarkan merek + model dari DB.
     * Mengembalikan { hero: string, thumbs: string[] }
     */
    function getImageSet(merek, model, fotoUtama) {
        var key = ((merek || '') + ' ' + (model || '')).toLowerCase();

        /* Kalau DB sudah punya foto_utama, pakai itu sebagai hero */
        var hero = (fotoUtama && fotoUtama.trim()) ? fotoUtama : null;

        /* Mazda */
        if (key.indexOf('mx-5') !== -1 || key.indexOf('mx5') !== -1 || key.indexOf('miata') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'mazzda/WhatsApp Image 2026-11-19 at 10.26.15.jpeg',
                thumbs: [
                    hero || IMG_BASE + 'mazzda/WhatsApp Image 2026-11-19 at 10.26.15.jpeg',
                    IMG_BASE + 'mazzda/Mazda MX5 ND.png',
                ].concat(INTERIOR_MAZDA_MX5.slice(0, 2))
            };
        }
        if (key.indexOf('rx-7') !== -1 || key.indexOf('rx7') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'mazzda/Mazda RX7 FD.png',
                thumbs: [hero || IMG_BASE + 'mazzda/Mazda RX7 FD.png'].concat(INTERIOR_RX7.slice(0, 3))
            };
        }
        if (key.indexOf('rx-8') !== -1 || key.indexOf('rx8') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'mazzda/Mazda RX8.png',
                thumbs: [hero || IMG_BASE + 'mazzda/Mazda RX8.png'].concat(INTERIOR_RX8.slice(0, 3))
            };
        }
        if (key.indexOf('mazda3') !== -1 || key.indexOf('mazda 3') !== -1 || key.indexOf('hatchback') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'mazzda/Mazda3 hatchback.png',
                thumbs: [hero || IMG_BASE + 'mazzda/Mazda3 hatchback.png'].concat(INTERIOR_MAZDA3.slice(0, 3))
            };
        }
        if (key.indexOf('cosmo') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'mazzda/Mazda_Cosmo_Sport_110S_png._1967_Mazda_Cosmo_110_Sport-23.png',
                thumbs: INTERIOR_COSMO
            };
        }

        /* Toyota */
        if (key.indexOf('gr86') !== -1 || key.indexOf('gr 86') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'toyota/Toyota_GR86.png',
                thumbs: [hero || IMG_BASE + 'toyota/Toyota_GR86.png'].concat(INTERIOR_TOYOTA.slice(0, 3))
            };
        }
        if (key.indexOf('supra') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'toyota/GR SUPRA.png',
                thumbs: [
                    hero || IMG_BASE + 'toyota/GR SUPRA.png',
                    IMG_BASE + 'toyota/GR SUPRA.png',
                    IMG_BASE + 'toyota/Toyota_GR86.png',
                    IMG_BASE + 'toyota/Toyota_GR86.png',
                ]
            };
        }
        if (key.indexOf('ae86') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'toyota/Toyota AE86 Trueno.jpeg',
                thumbs: [
                    hero || IMG_BASE + 'toyota/Toyota AE86 Trueno.jpeg',
                    IMG_BASE + 'toyota/Toyota AE86 Trueno.jpeg',
                    IMG_BASE + 'toyota/Toyota_GR86.png',
                    IMG_BASE + 'toyota/Toyota_GR86.png',
                ]
            };
        }
        if (key.indexOf('celica') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'toyota/Toyota Celica ST205.png',
                thumbs: [
                    hero || IMG_BASE + 'toyota/Toyota Celica ST205.png',
                    IMG_BASE + 'toyota/Toyota Celica ST205.png',
                    IMG_BASE + 'toyota/Toyota MR2 SW20.png',
                    IMG_BASE + 'toyota/Toyota MR2 SW20.png',
                ]
            };
        }
        if (key.indexOf('mr2') !== -1) {
            return {
                hero:   hero || IMG_BASE + 'toyota/Toyota MR2 SW20.png',
                thumbs: [
                    hero || IMG_BASE + 'toyota/Toyota MR2 SW20.png',
                    IMG_BASE + 'toyota/Toyota MR2 SW20.png',
                    IMG_BASE + 'toyota/Toyota Celica ST205.png',
                    IMG_BASE + 'toyota/Toyota Celica ST205.png',
                ]
            };
        }

        /* Fallback: kalau foto_utama ada dari DB, pakai itu */
        if (hero) {
            return { hero: hero, thumbs: [hero, hero, hero, hero] };
        }

        return { hero: DEFAULT_IMG, thumbs: DEFAULT_THUMBS };
    }

    /* ==============================================================
       UTILITAS DOM
    ============================================================== */
    function setText(id, value) {
        var el = document.getElementById(id);
        if (el) el.textContent = value || '—';
    }

    function setHtml(id, value) {
        var el = document.getElementById(id);
        if (el) el.innerHTML = value || '';
    }

    function setAttr(id, attr, value) {
        var el = document.getElementById(id);
        if (el) el.setAttribute(attr, value || '');
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function hasValue(value) {
        return value !== null && value !== undefined && String(value).trim() !== '';
    }

    function formatRupiah(angka) {
        if (!hasValue(angka)) return 'Belum tersedia';
        var nominal = Number(angka);
        return Number.isFinite(nominal)
            ? 'Rp ' + nominal.toLocaleString('id-ID')
            : 'Belum tersedia';
    }

    function formatCicilan(mobil) {
        var cicilan = mobil.cicilan_per_bulan;
        if (hasValue(cicilan) && Number.isFinite(Number(cicilan)) && Number(cicilan) > 0) {
            return formatRupiah(cicilan) + ' /bln';
        }

        var harga = Number(mobil.harga);
        if (!Number.isFinite(harga) || harga <= 0) return 'Belum tersedia';
        var pokok = harga * 0.70;
        var total = pokok * (1 + (0.035 * 4));
        return formatRupiah(Math.round(total / 48)) + ' /bln';
    }

    function formatUkuranMesin(value) {
        if (!hasValue(value)) return null;
        var angka = Number(value);
        return (Number.isFinite(angka) ? angka.toLocaleString('id-ID') : value) + ' cc';
    }

    /* ==============================================================
       ISI DOM DARI DATA MOBIL
    ============================================================== */
    function isiDOM(mobil) {
        mobilDetailAktif = mobil;
        var namaMobil = [mobil.merek, mobil.model].filter(hasValue).join(' ');
        var namaLengkap = [namaMobil, mobil.varian].filter(hasValue).join(' ') || 'Mobil #' + mobil.id_mobil;

        /* ── <title> halaman ─────────────────────────────────── */
        document.title = namaLengkap + ' — Detail Mobil | CARIEZ';

        /* ── Breadcrumb ──────────────────────────────────────── */
        var bcKategori = document.getElementById('bcKategori');
        var bcModel    = document.getElementById('bcModel');
        var bcKatLink  = document.getElementById('bcKategoriLink');
        if (bcKategori) bcKategori.textContent = mobil.kategori || 'Kategori belum tersedia';
        if (bcModel)    bcModel.textContent    = namaLengkap;
        if (bcKatLink) {
            bcKatLink.setAttribute('href', hasValue(mobil.kategori)
                ? 'catalog.xhtml?category=' + encodeURIComponent(mobil.kategori)
                : 'catalog.xhtml');
        }

        /* ── Badge kategori & tahun ──────────────────────────── */
        var badgeEv = document.getElementById('badgeKategori');
        if (badgeEv) {
            badgeEv.textContent = mobil.kategori || 'Kategori belum tersedia';
        }
        setText('infoTahun', mobil.tahun_produksi
            ? 'Model Year ' + mobil.tahun_produksi
            : 'Tahun belum tersedia');

        /* ── Judul & deskripsi ───────────────────────────────── */
        setText('infoJudul', namaLengkap);
        setText('infoDesc',  mobil.deskripsi || 'Informasi deskripsi belum tersedia.');

        setText('highlightJarak', hasValue(mobil.kilometer)
            ? Number(mobil.kilometer).toLocaleString('id-ID') + ' km'
            : 'Belum tersedia');
        setText('highlightMesin', formatUkuranMesin(mobil.kapasitas_mesin) || 'Belum tersedia');
        setText('highlightTenaga', hasValue(mobil.tenaga) ? mobil.tenaga + ' HP' : 'Belum tersedia');
        setText('highlightTorsi', hasValue(mobil.torsi) ? mobil.torsi + ' Nm' : 'Belum tersedia');

        /* ── Harga & cicilan ─────────────────────────────────── */
        setText('infoHarga',   formatRupiah(mobil.harga));
        setText('infoCicilan', formatCicilan(mobil));
        var creditLink = document.getElementById('btnSimulasiKredit');
        if (creditLink) creditLink.href = 'simulasiKredit.xhtml?car=' + encodeURIComponent(mobil.id_mobil);

        /* ── Varian badge di tabel spesifikasi ──────────────── */
        setText('specsVarian', mobil.varian || namaMobil || 'Varian belum tersedia');
        setText('colorName', mobil.warna || 'Warna belum tersedia');
        var swatches = document.querySelector('.d-swatches');
        if (swatches) {
            swatches.hidden = true;
            swatches.style.display = 'none';
        }

        /* ── Tabel spesifikasi ───────────────────────────────── */
        var tbody = document.getElementById('specsBody');
        if (tbody) {
            var rows = [];

            var push = function (label, value) {
                if (value != null && String(value).trim()) {
                    rows.push('<tr><td>' + escapeHtml(label) + '</td><td>' + escapeHtml(value) + '</td></tr>');
                }
            };

            push('Merek',         mobil.merek);
            push('Model',         [mobil.model, mobil.varian].filter(hasValue).join(' '));
            push('Tahun Produksi', mobil.tahun_produksi);
            push('Kategori',      mobil.kategori);
            push('Kondisi',       mobil.kondisi);
            push('Transmisi',     mobil.jenis_transmisi);
            push('Warna',         mobil.warna);
            push('Kilometer', hasValue(mobil.kilometer)
                ? Number(mobil.kilometer).toLocaleString('id-ID') + ' km'
                : null);
            push('Kapasitas Mesin', formatUkuranMesin(mobil.kapasitas_mesin));
            push('Tenaga Maksimum', hasValue(mobil.tenaga) ? mobil.tenaga + ' HP' : null);
            push('Torsi Maksimum', hasValue(mobil.torsi) ? mobil.torsi + ' Nm' : null);
            push('Kapasitas Penumpang', hasValue(mobil.kapasitas_penumpang)
                ? mobil.kapasitas_penumpang + ' orang'
                : null);
            push('Harga Kredit', hasValue(mobil.harga_kredit) ? formatRupiah(mobil.harga_kredit) : null);

            tbody.innerHTML = rows.length
                ? rows.join('')
                : '<tr><td colspan="2" style="color:#9ca3af;">Data spesifikasi belum tersedia.</td></tr>';
        }

        /* ── Harga di kartu promo ────────────────────────────── */
        setText('promoHarga', formatCicilan(mobil));

        /* ── Tombol Pesan Unit ───────────────────────────────── */
        var btnPesan = document.getElementById('btnPesanUnit');
        var btnPesanLabel = document.getElementById('btnPesanLabel');
        var unitTersedia = mobil.status === 'Tersedia';
        if (btnPesan && unitTersedia) {
            btnPesan.setAttribute('href', 'pembayaran.xhtml?car=' + encodeURIComponent(mobil.id_mobil));
            btnPesan.removeAttribute('aria-disabled');
            btnPesan.removeAttribute('tabindex');
            btnPesan.classList.remove('is-disabled');
        } else if (btnPesan) {
            btnPesan.removeAttribute('href');
            btnPesan.setAttribute('aria-disabled', 'true');
            btnPesan.setAttribute('tabindex', '-1');
            if (btnPesanLabel) btnPesanLabel.textContent = mobil.status === 'Terjual' ? 'Unit Sudah Terjual' : 'Unit Sedang Dipesan';
            btnPesan.classList.add('is-disabled');
        }
        /* ── Galeri gambar ───────────────────────────────────── */
        var imgSet  = getImageSet(mobil.merek, mobil.model, mobil.foto_utama);
        var imgA    = document.getElementById('mainImgA');
        var imgB    = document.getElementById('mainImgB');

        if (imgA) {
            imgA.src = imgSet.hero;
            imgA.alt = namaLengkap;
            imgA.onerror = function () {
                imgA.onerror = null;
                imgA.src = DEFAULT_IMG;
            };
        }
        if (imgB) {
            imgB.src = imgSet.hero;
            imgB.alt = namaLengkap;
            imgB.onerror = function () {
                imgB.onerror = null;
                imgB.src = DEFAULT_IMG;
            };
        }

        /* Thumbnail strip */
        var thumbsContainer = document.getElementById('dThumbs');
        if (thumbsContainer) {
            thumbsContainer.innerHTML = '';
            var labels = ['Eksterior Depan', 'Tampak Samping', 'Interior', 'Detail'];
            imgSet.thumbs.forEach(function (src, i) {
                var btn = document.createElement('button');
                btn.type      = 'button';
                btn.className = 'd-thumb' + (i === 0 ? ' d-thumb--active' : '');
                btn.setAttribute('data-src', src);
                btn.setAttribute('data-label', labels[i] || 'Foto ' + (i + 1));

                var img = document.createElement('img');
                img.src     = src;
                img.alt     = namaLengkap + ' — ' + (labels[i] || '');
                img.loading = 'lazy';
                img.onerror = function () {
                    img.onerror = null;
                    img.src = DEFAULT_IMG;
                };

                btn.appendChild(img);
                thumbsContainer.appendChild(btn);
            });

            /* Re-attach event listener klik thumbnail */
            initThumbClicks();
        }

    }

    /* Inquiry form: one native form handles test drives, consultations and brochures. */
    var inquiryModal = document.getElementById('inquiryModal');
    var inquiryForm = document.getElementById('inquiryForm');
    var inquiryType = document.getElementById('inquiryType');
    var inquirySchedule = document.getElementById('inquirySchedule');
    var inquiryMessage = document.getElementById('inquiryMessage');
    var inquirySubmit = document.getElementById('submitInquiry');

    function syncInquiryType() {
        var isTestDrive = inquiryType && inquiryType.value === 'Test Drive';
        if (inquirySchedule) {
            inquirySchedule.required = !!isTestDrive;
            if (!isTestDrive) inquirySchedule.value = '';
        }
        var label = document.getElementById('inquiryScheduleLabel');
        if (label) label.textContent = isTestDrive ? 'Jadwal test drive (wajib)' : 'Jadwal yang diinginkan (opsional)';
    }

    function bukaInquiry(jenis) {
        if (!inquiryModal || !inquiryForm || !mobilDetailAktif) return;
        inquiryForm.reset();
        if (inquiryType) inquiryType.value = jenis;
        syncInquiryType();
        if (inquiryMessage) inquiryMessage.textContent = '';
        if (inquirySubmit) inquirySubmit.disabled = false;
        var vehicleName = [mobilDetailAktif.merek, mobilDetailAktif.model, mobilDetailAktif.varian].filter(hasValue).join(' ');
        var vehicleLabel = document.getElementById('inquiryCarName');
        if (vehicleLabel) vehicleLabel.textContent = vehicleName + ' · Rp ' + Number(mobilDetailAktif.harga || 0).toLocaleString('id-ID');
        inquiryModal.hidden = false;
        document.body.classList.add('d-inquiry-open');

        fetch(API_BASE + 'profile.php', { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) { return response.ok ? response.json() : null; })
            .then(function (result) {
                if (!result || !result.status || !result.data) return;
                var defaults = { inquiryName: result.data.nama_lengkap, inquiryEmail: result.data.email, inquiryPhone: result.data.no_hp };
                Object.keys(defaults).forEach(function (id) {
                    var field = document.getElementById(id);
                    if (field && !field.value && defaults[id]) field.value = defaults[id];
                });
            }).catch(function () {});
        var first = document.getElementById('inquiryName');
        if (first) first.focus();
    }

    function tutupInquiry() {
        if (!inquiryModal) return;
        inquiryModal.hidden = true;
        document.body.classList.remove('d-inquiry-open');
        if (inquiryForm) inquiryForm.reset();
        if (inquiryMessage) inquiryMessage.textContent = '';
    }

    [
        ['btnTestDrive', 'Test Drive'], ['btnKonsultasi', 'Konsultasi']
    ].forEach(function (binding) {
        var button = document.getElementById(binding[0]);
        if (!button) return;
        button.setAttribute('href', '#inquiryModal');
        button.addEventListener('click', function (event) {
            event.preventDefault();
            bukaInquiry(binding[1]);
        });
    });
    var closeInquiry = document.getElementById('closeInquiry');
    if (closeInquiry) closeInquiry.addEventListener('click', tutupInquiry);
    if (inquiryModal) inquiryModal.addEventListener('click', function (event) { if (event.target === inquiryModal) tutupInquiry(); });
    if (inquiryType) inquiryType.addEventListener('change', syncInquiryType);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && inquiryModal && !inquiryModal.hidden) tutupInquiry(); });
    if (inquiryForm) inquiryForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!inquiryForm.reportValidity() || !mobilDetailAktif) return;
        var payload = {
            car_id: Number(mobilDetailAktif.id_mobil),
            jenis: inquiryType.value,
            nama: document.getElementById('inquiryName').value.trim(),
            email: document.getElementById('inquiryEmail').value.trim(),
            no_hp: document.getElementById('inquiryPhone').value.trim(),
            jadwal: inquirySchedule.value,
            catatan: document.getElementById('inquiryNotes').value.trim()
        };
        if (inquirySubmit) inquirySubmit.disabled = true;
        if (inquiryMessage) inquiryMessage.textContent = 'Mengirim permintaan…';
        fetch(API_BASE + 'inquiry.php', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Permintaan gagal dikirim.');
                if (inquiryMessage) inquiryMessage.textContent = result.pesan + ' Nomor pengajuan: #' + result.data.id_inquiry;
                if (inquiryForm) inquiryForm.reset();
                syncInquiryType();
            });
        }).catch(function (error) {
            if (inquiryMessage) inquiryMessage.textContent = error.message || 'Permintaan gagal dikirim.';
        }).finally(function () { if (inquirySubmit) inquirySubmit.disabled = false; });
    });

    /* Digital brochure preview and request logging. */
    var brochureModal = document.getElementById('brochureModal');
    var brochureMessage = document.getElementById('brochureLogMessage');
    var brochureRetry = null;
    var brochureContext = null;
    var brochureBusy = false;

    function formatBrochurePrice(value) {
        var amount = Number(value);
        return Number.isFinite(amount) ? 'Rp ' + amount.toLocaleString('id-ID') : 'Belum tersedia';
    }

    function renderBrochure(mobil) {
        var name = [mobil.merek, mobil.model].filter(hasValue).join(' ') || 'Mobil #' + mobil.id_mobil;
        var completeName = [name, mobil.varian].filter(hasValue).join(' ');
        document.getElementById('brochureTitle').textContent = completeName;
        document.getElementById('brochureBrandModel').textContent = (mobil.merek || 'CARIEZ') + ' · ' + (mobil.kategori || 'Koleksi showroom');
        document.getElementById('brochureSubtitle').textContent = [mobil.tahun_produksi ? 'Tahun ' + mobil.tahun_produksi : '', mobil.kondisi || '', mobil.plat || ''].filter(Boolean).join(' · ');
        var issued = document.getElementById('brochureIssueDate');
        if (issued) {
            issued.dateTime = new Date().toISOString().slice(0, 10);
            issued.textContent = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }).format(new Date());
        }
        var status = document.getElementById('brochureAvailability');
        if (status) {
            status.textContent = 'Status unit: ' + (mobil.status || 'Belum diketahui');
            status.className = 'brochure-unit-status ' + (mobil.status === 'Tersedia' ? 'is-available' : 'is-unavailable');
        }
        var image = document.getElementById('brochureImage');
        if (image) {
            var path = typeof mobil.foto_utama === 'string' ? mobil.foto_utama.replace(/\\/g, '/') : '';
            if (!path || path.indexOf('..') !== -1 || /^(?:[a-z]+:|\/)/i.test(path)) path = DEFAULT_IMG;
            var resolved = new URL(path, window.location.href);
            image.onerror = function () { image.onerror = null; image.src = DEFAULT_IMG; };
            image.src = resolved.href;
            image.alt = completeName;
        }

        var promo = !!mobil.promo_active && Number(mobil.effective_discount_amount) > 0;
        var badge = document.getElementById('brochurePromoBadge');
        var original = document.getElementById('brochureOriginalPrice');
        var saving = document.getElementById('brochureSaving');
        var netPrice = document.getElementById('brochureNetPrice');
        if (badge) {
            badge.hidden = !promo;
            badge.textContent = promo ? ((mobil.promo_label || 'PROMO AKTIF') + ' · HEMAT ' + Number(mobil.effective_discount_percent).toLocaleString('id-ID') + '%') : '';
        }
        if (original) {
            original.hidden = !promo;
            original.textContent = promo ? formatBrochurePrice(mobil.harga) : '';
        }
        if (saving) {
            saving.hidden = !promo;
            saving.textContent = promo ? 'Hemat ' + formatBrochurePrice(mobil.effective_discount_amount) : '';
        }
        if (netPrice) netPrice.textContent = formatBrochurePrice(promo ? mobil.discounted_price : mobil.harga);
        var monthly = document.getElementById('brochureMonthly');
        if (monthly) monthly.textContent = 'Estimasi angsuran: ' + formatBrochurePrice(mobil.estimated_monthly_payment) + ' / bulan · DP 30%, tenor 48 bulan.';
        var promoNote = document.getElementById('brochurePromoNote');
        if (promoNote) promoNote.textContent = promo
            ? (mobil.promo_label || 'Promo aktif') + '. Syarat promo mengikuti ketentuan showroom. Informasi garansi mengikuti dokumen resmi unit.'
            : 'Belum ada diskon aktif untuk unit ini. Informasi garansi mengikuti dokumen resmi unit dari showroom.';

        var specs = document.getElementById('brochureSpecs');
        if (specs) {
            specs.textContent = '';
            [
                ['Transmisi', mobil.jenis_transmisi], ['Bahan bakar', mobil.bahan_bakar || 'Belum tersedia'],
                ['Kondisi', mobil.kondisi], ['Jarak tempuh', hasValue(mobil.kilometer) ? Number(mobil.kilometer).toLocaleString('id-ID') + ' km' : null],
                ['Warna', mobil.warna], ['Kapasitas mesin', hasValue(mobil.kapasitas_cc) ? Number(mobil.kapasitas_cc).toLocaleString('id-ID') + ' cc' : null],
                ['Tenaga', hasValue(mobil.tenaga_hp) ? mobil.tenaga_hp + ' HP' : null],
                ['Kapasitas kursi', hasValue(mobil.kapasitas_kursi) ? mobil.kapasitas_kursi + ' orang' : null]
            ].forEach(function (row) {
                var item = document.createElement('div');
                item.className = 'brochure-spec';
                var label = document.createElement('span');
                label.textContent = row[0];
                var value = document.createElement('strong');
                value.textContent = hasValue(row[1]) ? String(row[1]) : 'Belum tersedia';
                item.appendChild(label);
                item.appendChild(value);
                specs.appendChild(item);
            });
        }
    }

    function catatPermintaanBrosur() {
        if (!brochureContext || brochureBusy) return Promise.resolve(false);
        brochureBusy = true;
        if (brochureMessage) brochureMessage.textContent = 'Mencatat permintaan brosur…';
        return fetch(API_BASE + 'brosur.php', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(brochureContext.payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Riwayat permintaan belum tercatat.');
                if (brochureMessage) brochureMessage.textContent = result.pesan + ' · Nomor #' + result.data.id_request;
                if (brochureRetry) brochureRetry.remove();
                return true;
            });
        }).catch(function (error) {
            if (brochureMessage) brochureMessage.textContent = error.message || 'Permintaan brosur belum tercatat.';
            if (!brochureRetry && brochureMessage) {
                brochureRetry = document.createElement('button');
                brochureRetry.type = 'button';
                brochureRetry.className = 'brochure-retry';
                brochureRetry.textContent = 'Coba catat ulang';
                brochureRetry.addEventListener('click', catatPermintaanBrosur);
                brochureMessage.insertAdjacentElement('afterend', brochureRetry);
            }
            return false;
        }).finally(function () { brochureBusy = false; });
    }

    function unduhBrosurHtml(mobil) {
        var sheet = document.getElementById('brochureSheet');
        if (!sheet) throw new Error('Lembar brosur tidak ditemukan.');
        var salinan = sheet.cloneNode(true);
        salinan.removeAttribute('id');
        Array.prototype.forEach.call(salinan.querySelectorAll('.brochure-close, .brochure-actions, .brochure-log-message'), function (node) {
            node.remove();
        });

        var cssHref = new URL('css/detail.css', window.location.href).href;
        var html = '<!doctype html><html lang="id"><head><meta charset="utf-8" />' +
            '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
            '<title>Brosur CARIEZ - ' + escapeHtml([mobil.merek, mobil.model].filter(hasValue).join(' ')) + '</title>' +
            '<link rel="stylesheet" href="' + escapeHtml(cssHref) + '" />' +
            '<style>body{margin:0;padding:24px;background:#fff}.brochure-sheet{width:100%;max-width:850px;margin:0 auto;max-height:none;overflow:visible;border-radius:0;box-shadow:none}.brochure-hero{height:75mm}@media print{body{padding:0}.brochure-sheet{max-width:none}}</style>' +
            '</head><body>' + salinan.outerHTML + '</body></html>';
        var file = new Blob([html], { type: 'text/html;charset=utf-8' });
        var alamat = URL.createObjectURL(file);
        var tautan = document.createElement('a');
        tautan.href = alamat;
        tautan.download = 'brosur-cariez-' + String(mobil.id_mobil || 'mobil') + '.html';
        document.body.appendChild(tautan);
        tautan.click();
        tautan.remove();
        window.setTimeout(function () { URL.revokeObjectURL(alamat); }, 1000);
    }

    function bukaBrosur(unduhLangsung) {
        if (!mobilDetailAktif || !brochureModal) return;
        if (!unduhLangsung) {
            brochureModal.hidden = false;
            document.body.classList.add('brochure-open');
        }
        var printButton = document.getElementById('printBrochure');
        if (printButton) printButton.disabled = true;
        if (brochureMessage) brochureMessage.textContent = 'Memuat informasi promo…';
        if (brochureRetry) { brochureRetry.remove(); brochureRetry = null; }
        var profileRequest = fetch(API_BASE + 'profile.php', { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) { return response.ok ? response.json() : null; })
            .then(function (result) { return result && result.status ? result.data : null; })
            .catch(function () { return null; });
        var carRequest = fetch(API_BASE + 'brosur.php?car_id=' + encodeURIComponent(mobilDetailAktif.id_mobil), { cache: 'no-store' })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !result.data) throw new Error(result.pesan || 'Data brosur gagal dimuat.');
                    return result.data;
                });
            });
        Promise.all([carRequest, profileRequest]).then(function (results) {
            renderBrochure(results[0]);
            if (printButton) printButton.disabled = false;
            var profile = results[1] || {};
            brochureContext = {
                payload: {
                    car_id: Number(results[0].id_mobil),
                    nama: profile.nama_lengkap || '',
                    email: profile.email || '',
                    no_hp: profile.no_hp || ''
                }
            };
            return catatPermintaanBrosur().then(function (berhasilDicatat) {
                if (unduhLangsung) {
                    unduhBrosurHtml(results[0]);
                    if (!berhasilDicatat) {
                        brochureModal.hidden = false;
                        document.body.classList.add('brochure-open');
                    }
                }
            });
        }).catch(function (error) {
            brochureModal.hidden = false;
            document.body.classList.add('brochure-open');
            if (brochureMessage) brochureMessage.textContent = error.message || 'Data brosur gagal dimuat.';
            if (printButton) printButton.disabled = true;
        });
    }

    ['btnBrosur', 'btnSpecs'].forEach(function (id) {
        var brochureButton = document.getElementById(id);
        if (!brochureButton) return;
        brochureButton.setAttribute('href', id === 'btnBrosur' ? '#' : '#brochureModal');
        brochureButton.addEventListener('click', function (event) {
            event.preventDefault();
            bukaBrosur(id === 'btnBrosur');
        });
    });
    function tutupBrosur() {
        if (brochureModal) brochureModal.hidden = true;
        document.body.classList.remove('brochure-open', 'brochure-printing');
    }
    ['closeBrochure', 'closeBrochureAction'].forEach(function (id) {
        var button = document.getElementById(id);
        if (button) button.addEventListener('click', tutupBrosur);
    });
    if (brochureModal) brochureModal.addEventListener('click', function (event) { if (event.target === brochureModal) tutupBrosur(); });
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && brochureModal && !brochureModal.hidden) tutupBrosur(); });
    var printBrochure = document.getElementById('printBrochure');
    if (printBrochure) printBrochure.addEventListener('click', function () {
        document.body.classList.add('brochure-printing');
        window.setTimeout(function () { window.print(); }, 50);
    });
    window.addEventListener('afterprint', function () { document.body.classList.remove('brochure-printing'); });

    /* ==============================================================
       FETCH DATA DARI API
    ============================================================== */
    function muatDetail() {
        if (!carId) return;

        fetch(API_BASE + 'detail_mobil.php?id=' + encodeURIComponent(carId))
            .then(function (res) {
                if (!res.ok) throw new Error('HTTP ' + res.status);
                return res.json();
            })
            .then(function (json) {
                if (!json.status || !json.data) {
                    /* Mobil tidak ditemukan → kembali ke katalog */
                    window.location.replace('catalog.xhtml');
                    return;
                }
                isiDOM(json.data);
                /* Muat rekomendasi mobil lain setelah data utama tampil */
                muatRekomendasi(carId);
            })
            .catch(function () {
                /* Gagal koneksi → kembali ke katalog */
                window.location.replace('catalog.xhtml');
            });
    }

    /* ==============================================================
       REKOMENDASI — Ambil 3 mobil lain dari DB (bukan mobil ini)
    ============================================================== */
    function muatRekomendasi(idSaatIni) {
        fetch(API_BASE + 'mobil.php')
            .then(function (res) { return res.json(); })
            .then(function (json) {
                if (!json.status || !Array.isArray(json.data)) return;

                /* Ambil maks 3 mobil berbeda dari yang sedang ditampilkan */
                var lain = json.data
                    .filter(function (m) { return String(m.id_mobil) !== String(idSaatIni); })
                    .slice(0, 3);

                var grid = document.querySelector('.d-reco__grid');
                if (!grid || !lain.length) return;

                var badgeClass = ['d-reco-card__badge--blue', 'd-reco-card__badge--green', 'd-reco-card__badge--purple'];
                var delay      = ['0s', '0.1s', '0.2s'];

                grid.innerHTML = lain.map(function (m, i) {
                    var nama   = [m.merek, m.model].filter(hasValue).join(' ') || 'Mobil #' + m.id_mobil;
                    var imgSet = getImageSet(m.merek, m.model, m.foto_utama);
                    var harga  = hasValue(m.harga) ? 'Mulai ' + formatRupiah(m.harga) : 'Harga belum tersedia';
                    return [
                        '<a href="detail.xhtml?id=' + encodeURIComponent(m.id_mobil) + '" class="d-reco-card sr-item" style="--sr-delay:' + delay[i] + '">',
                        '  <div class="d-reco-card__img-wrap">',
                        '    <img src="' + escapeHtml(imgSet.hero) + '" alt="' + escapeHtml(nama) + '" loading="lazy" class="d-reco-card__img"',
                        '         onerror="this.onerror=null;this.src=\'' + DEFAULT_IMG + '\'" />',
                        '    <span class="d-reco-card__badge ' + badgeClass[i] + '">' + escapeHtml(m.kategori || 'Mobil') + '</span>',
                        '  </div>',
                        '  <div class="d-reco-card__body">',
                        '      <span class="d-reco-card__brand">' + escapeHtml(m.merek || '') + '</span>',
                        '    <div class="d-reco-card__name-row">',
                        '      <span class="d-reco-card__name">' + escapeHtml([m.model, m.varian].filter(hasValue).join(' ') || 'Detail mobil') + '</span>',
                        '      <span class="d-reco-card__arrow" aria-hidden="true">&#8594;</span>',
                        '    </div>',
                        '    <span class="d-reco-card__price">' + harga + '</span>',
                        '  </div>',
                        '</a>',
                    ].join('\n');
                }).join('\n');

                /* Re-trigger scroll reveal untuk kartu baru */
                if (typeof initScrollReveal === 'function') initScrollReveal();
                else reInitReveal();
            })
            .catch(function () { /* rekomendasi gagal — tidak masalah */ });
    }

    /* ==============================================================
       GALERI — crossfade thumbnail
    ============================================================== */
    var imgA   = document.getElementById('mainImgA');
    var imgB   = document.getElementById('mainImgB');
    var active = 'A';

    function switchImage(src) {
        if (!imgA || !imgB) return;
        if (active === 'A') {
            imgB.src = src;
            imgB.classList.add('is-shown');
            imgA.classList.remove('is-shown');
            active = 'B';
        } else {
            imgA.src = src;
            imgA.classList.add('is-shown');
            imgB.classList.remove('is-shown');
            active = 'A';
        }
    }

    function initThumbClicks() {
        var thumbEls = document.querySelectorAll('.d-thumb');
        thumbEls.forEach(function (thumb) {
            thumb.addEventListener('click', function () {
                var src = thumb.getAttribute('data-src');
                if (!src) return;
                thumbEls.forEach(function (t) { t.classList.remove('d-thumb--active'); });
                thumb.classList.add('d-thumb--active');
                switchImage(src);
            });
            thumb.addEventListener('keydown', function (e) {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); thumb.click(); }
            });
        });
    }

    /* ==============================================================
       NAVBAR
    ============================================================== */
    var navbar = document.getElementById('dNavbar');
    if (navbar) {
        var onScroll = function () {
            navbar.classList.toggle('is-scrolled', window.scrollY > 10);
        };
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }

    var burger  = document.getElementById('dBurger');
    var navMenu = document.getElementById('dNavMenu');
    if (burger && navMenu) {
        burger.addEventListener('click', function () {
            var isOpen = navMenu.classList.toggle('is-open');
            burger.classList.toggle('is-open', isOpen);
            burger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });
        document.addEventListener('click', function (e) {
            if (navbar && !navbar.contains(e.target)) {
                navMenu.classList.remove('is-open');
                burger.classList.remove('is-open');
                burger.setAttribute('aria-expanded', 'false');
            }
        });
    }

    /* ==============================================================
       SCROLL REVEAL
    ============================================================== */
    function reInitReveal() {
        var items = document.querySelectorAll('.sr-item:not(.is-visible)');
        if (!items.length) return;
        if (!motionOK) {
            items.forEach(function (el) { el.classList.add('is-visible'); });
            return;
        }
        if (!('IntersectionObserver' in window)) {
            items.forEach(function (el) { el.classList.add('is-visible'); });
            return;
        }
        var observer = new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-visible');
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
        items.forEach(function (el) { observer.observe(el); });
    }

    function initScrollReveal() { reInitReveal(); }

    /* ==============================================================
       NUMBER COUNTER
    ============================================================== */
    function easeOut(t) { return 1 - Math.pow(1 - t, 3); }

    function animateCounter(el) {
        var target   = parseFloat(el.getAttribute('data-target') || '0');
        var suffix   = el.getAttribute('data-suffix')  || '';
        var decimals = parseInt(el.getAttribute('data-decimal') || '0', 10);
        var duration = 1400;
        var start    = null;
        function step(ts) {
            if (!start) start = ts;
            var progress = Math.min((ts - start) / duration, 1);
            el.textContent = (easeOut(progress) * target).toFixed(decimals) + suffix;
            if (progress < 1) requestAnimationFrame(step);
            else el.textContent = target.toFixed(decimals) + suffix;
        }
        requestAnimationFrame(step);
    }

    function initCounters() {
        var counters = document.querySelectorAll('.d-counter');
        if (!counters.length) return;
        if (!motionOK) {
            counters.forEach(function (el) {
                el.textContent = parseFloat(el.getAttribute('data-target') || '0')
                    .toFixed(parseInt(el.getAttribute('data-decimal') || '0', 10))
                    + (el.getAttribute('data-suffix') || '');
            });
            return;
        }
        if (!('IntersectionObserver' in window)) {
            counters.forEach(function (el) {
                el.textContent = parseFloat(el.getAttribute('data-target') || '0')
                    .toFixed(parseInt(el.getAttribute('data-decimal') || '0', 10))
                    + (el.getAttribute('data-suffix') || '');
            });
            return;
        }
        var io = new IntersectionObserver(function (entries, obs) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting) return;
                animateCounter(entry.target);
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.4 });
        counters.forEach(function (el) { io.observe(el); });
    }

    /* ==============================================================
       TOMBOL PRESS
    ============================================================== */
    function initButtonPress() {
        var btns = document.querySelectorAll('.d-btn, .d-promo-card__btn, .d-navbar__cta');
        btns.forEach(function (btn) {
            btn.addEventListener('mousedown', function () {
                btn.style.transform = 'scale(0.98)';
                btn.style.transitionDuration = '0.08s';
            });
            var reset = function () {
                btn.style.transform = '';
                btn.style.transitionDuration = '';
            };
            btn.addEventListener('mouseup',    reset);
            btn.addEventListener('mouseleave', reset);
        });
    }

    /* ==============================================================
       REKOMENDASI — panah navigasi
    ============================================================== */
    var recoPrev = document.getElementById('recoPrev');
    var recoNext = document.getElementById('recoNext');
    var recoGrid = document.querySelector('.d-reco__grid');
    if (recoPrev && recoNext && recoGrid) {
        recoNext.addEventListener('click', function () { recoGrid.scrollBy({ left: 320, behavior: 'smooth' }); });
        recoPrev.addEventListener('click', function () { recoGrid.scrollBy({ left: -320, behavior: 'smooth' }); });
    }

    /* ==============================================================
       WARNA PICKER — biarkan berfungsi dengan gambar yang sudah diisi
       Pemilih warna tidak lagi hardcode; ia hanya mengganti gambar
       pada galeri yang sudah diinisialisasi oleh isiDOM().
    ============================================================== */
    var swatches  = document.querySelectorAll('.d-swatch');
    var colorName = document.getElementById('colorName');

    swatches.forEach(function (swatch) {
        swatch.addEventListener('click', function () {
            swatches.forEach(function (s) {
                s.classList.remove('d-swatch--active');
                s.setAttribute('aria-checked', 'false');
            });
            swatch.classList.add('d-swatch--active');
            swatch.setAttribute('aria-checked', 'true');

            var name = swatch.getAttribute('data-name') || '';
            if (colorName) {
                colorName.style.transition = 'opacity 0.18s ease';
                colorName.style.opacity    = '0';
                setTimeout(function () {
                    colorName.textContent   = name;
                    colorName.style.opacity = '1';
                }, 190);
            }
            /* Tidak perlu switch gambar — warna picker sudah jadi dekoratif
               kecuali data gambar per-warna di DB sudah tersedia */
        });
    });

    /* ==============================================================
       INIT
    ============================================================== */
    document.addEventListener('DOMContentLoaded', function () {
        initScrollReveal();
        initCounters();
        initButtonPress();
        muatDetail();   /* ← titik masuk utama */
    });

}());
