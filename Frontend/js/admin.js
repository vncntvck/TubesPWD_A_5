/* ================================================================
   CARIEZ Admin Dashboard — admin.js
   Single-page admin panel. Fetches data from backend API.
   ================================================================ */

(function () {
    'use strict';

    /* ---- API Base URL (relative to Frontend/) ---- */
    var API = new URL('../backend/api/', window.location.href).href;

    /* ---- Helpers ---- */
    function rupiah(angka) {
        if (!angka && angka !== 0) return '—';
        return 'Rp ' + Number(angka).toLocaleString('id-ID');
    }

    function tanggal(str) {
        if (!str) return '—';
        var d = new Date(str);
        return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    function safeText(val, fallback) {
        return escapeHtml((val !== null && val !== undefined && val !== '') ? val : (fallback || '—'));
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[char];
        });
    }

    function el(id) { return document.getElementById(id); }

    /* ---- Toast ---- */
    var toastContainer = el('toastContainer');

    function showToast(message, type) {
        if (!toastContainer) return;
        type = type || 'info';
        var icons = {
            success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>',
            error:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
            info:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><circle cx="12" cy="16" r="1" fill="currentColor"/></svg>'
        };
        var div = document.createElement('div');
        div.className = 'toast toast--' + type;
        div.innerHTML = (icons[type] || icons.info) + '<span>' + escapeHtml(message) + '</span>';
        toastContainer.appendChild(div);
        setTimeout(function () {
            div.style.opacity = '0';
            div.style.transition = 'opacity 0.3s ease';
            setTimeout(function () { div.remove(); }, 320);
        }, 3500);
    }

    /* ---- Badge builder ---- */
    function statusBadge(status) {
        var map = {
            'Tersedia':   'green',
            'Dipesan':    'yellow',
            'Terjual':    'muted',
            'Diproses':   'blue',
            'Selesai':    'green',
            'Menunggu':   'yellow',
            'Dibatalkan': 'red',
            'Dijadwalkan': 'blue',
            'Dikonfirmasi': 'green',
            'Ditolak':    'red',
            'Terverifikasi': 'green'
        };
        var cls = map[status] || 'muted';
        return '<span class="badge badge--' + cls + '">' + safeText(status) + '</span>';
    }

    function kondisiBadge(kondisi) {
        return kondisi === 'Baru'
            ? '<span class="badge badge--blue">' + kondisi + '</span>'
            : '<span class="badge badge--orange">' + escapeHtml(kondisi) + '</span>';
    }

    /* ============================================================
       NAVIGATION — Single Page App
       ============================================================ */
    var currentPage = 'dashboard';
    var globalSearch = el('globalSearch');

    function terapkanPencarianGlobal() {
        if (!globalSearch) return;
        var query = globalSearch.value.trim().toLowerCase();
        var page = el('page-' + currentPage);
        if (!page) return;
        page.querySelectorAll('tbody tr').forEach(function (row) {
            row.hidden = !!query && (row.textContent || '').toLowerCase().indexOf(query) === -1;
        });
    }

    if (globalSearch) globalSearch.addEventListener('input', terapkanPencarianGlobal);

    function navigate(page) {
        /* Deactivate all pages */
        document.querySelectorAll('.page').forEach(function (p) {
            p.classList.remove('is-active');
        });
        document.querySelectorAll('.sidebar__link').forEach(function (l) {
            l.classList.remove('is-active');
        });

        /* Activate target */
        var target = el('page-' + page);
        if (target) target.classList.add('is-active');

        var link = document.querySelector('.sidebar__link[data-page="' + page + '"]');
        if (link) link.classList.add('is-active');

        /* Update topbar title */
        var titles = {
            dashboard:   'Dashboard',
            mobil:       'Kelola Mobil',
            transaksi:   'Transaksi',
            pembayaran:  'Pembayaran',
            riwayat:     'Riwayat Servis',
            pengguna:   'Verifikasi KTP',
            inquiry:    'Inquiry & Test Drive',
            brosur:     'Permintaan Brosur'
        };
        var topTitle = el('topbarTitle');
        if (topTitle) topTitle.textContent = titles[page] || page;

        currentPage = page;
        closeSidebar();

        /* Load data for the page */
        pageLoaders[page] && pageLoaders[page]();
        terapkanPencarianGlobal();
    }

    /* ---- Sidebar links ---- */
    document.querySelectorAll('[data-page]').forEach(function (link) {
        link.addEventListener('click', function () {
            var page = link.getAttribute('data-page');
            if (page) navigate(page);
        });
    });

    /* ---- Mobile sidebar ---- */
    var sidebarEl  = el('sidebar');
    var sidebarOverlay = el('sidebarOverlay');
    var hamburger  = el('hamburger');

    function openSidebar() {
        if (sidebarEl) sidebarEl.classList.add('is-open');
        if (sidebarOverlay) sidebarOverlay.style.display = 'block';
    }

    function closeSidebar() {
        if (sidebarEl) sidebarEl.classList.remove('is-open');
        if (sidebarOverlay) sidebarOverlay.style.display = 'none';
    }

    if (hamburger) hamburger.addEventListener('click', openSidebar);
    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);

    /* ============================================================
       DASHBOARD PAGE
       ============================================================ */
    var dashboardStockCategories = [];

    function renderStockDistribution(data) {
        var list = el('stockDistributionList');
        var total = data.length;
        var categoryCounts = Object.create(null);
        var categoryLabels = Object.create(null);
        var colors = {
            'suv & crossover': '#171717',
            'sedan premium': '#f59e0b',
            'electric vehicle (ev)': '#78350f',
            'mpv keluarga': '#a3a3a3'
        };
        var palette = ['#2866a5', '#16845d', '#926100', '#bd3d37'];

        data.forEach(function (mobil) {
            var rawCategory = String(mobil.kategori || '').trim();
            var normalized = rawCategory.toLowerCase();
            var label = rawCategory || 'Lainnya';

            if (normalized.indexOf('suv') !== -1 || normalized.indexOf('crossover') !== -1) {
                label = 'SUV & Crossover';
            } else if (normalized.indexOf('sedan') !== -1) {
                label = 'Sedan Premium';
            } else if (normalized === 'ev' || normalized.indexOf('electric') !== -1) {
                label = 'Electric Vehicle (EV)';
            } else if (normalized.indexOf('mpv') !== -1) {
                label = 'MPV Keluarga';
            }

            categoryCounts[label] = (categoryCounts[label] || 0) + 1;
            categoryLabels[label.toLowerCase()] = label;
        });

        dashboardStockCategories = Object.keys(categoryCounts).map(function (label) {
            return { label: categoryLabels[label.toLowerCase()], count: categoryCounts[label] };
        }).sort(function (a, b) {
            return b.count - a.count || a.label.localeCompare(b.label, 'id');
        });

        if (total > 0) {
            var roundedTotal = 0;
            dashboardStockCategories.forEach(function (category) {
                var exactPercentage = (category.count / total) * 100;
                category.percentage = Math.floor(exactPercentage);
                category.remainder = exactPercentage - category.percentage;
                roundedTotal += category.percentage;
            });

            var remainingPercentage = 100 - roundedTotal;
            dashboardStockCategories.slice().sort(function (a, b) {
                return b.remainder - a.remainder || b.count - a.count || a.label.localeCompare(b.label, 'id');
            }).forEach(function (category, index) {
                if (index < remainingPercentage) category.percentage += 1;
            });
        }

        if (el('statStokMobil')) el('statStokMobil').textContent = total;
        if (el('stockDistributionTotal')) el('stockDistributionTotal').textContent = total;
        if (el('stockDistributionAvailable')) {
            el('stockDistributionAvailable').textContent = total + ' Unit';
        }
        if (el('stockDistributionPercent')) {
            el('stockDistributionPercent').textContent = total > 0 ? '100%' : '0%';
        }
        if (!list) return;

        if (total === 0) {
            list.innerHTML = '<p class="stock-distribution__message">Belum ada unit tersedia.</p>';
            return;
        }

        list.innerHTML = dashboardStockCategories.map(function (category, index) {
            var percentage = category.percentage;
            var color = colors[category.label.toLowerCase()] || palette[index % palette.length];

            return '<div class="stock-category">' +
                '<div class="stock-category__meta">' +
                    '<span class="stock-category__name">' +
                        '<span class="stock-category__dot" style="--stock-color:' + color + '"></span>' +
                        escapeHtml(category.label) +
                    '</span>' +
                    '<span class="stock-category__count">' +
                        category.count + ' Unit <span>(' + percentage + '%)</span>' +
                    '</span>' +
                '</div>' +
                '<div class="stock-category__track" role="progressbar" aria-label="' +
                    escapeHtml(category.label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
                    percentage + '">' +
                    '<span class="stock-category__bar" style="width:' + percentage +
                        '%;--stock-color:' + color + '"></span>' +
                '</div>' +
            '</div>';
        }).join('');
    }

    function showStockDistributionError() {
        dashboardStockCategories = [];
        if (el('statStokMobil')) el('statStokMobil').textContent = '—';
        if (el('stockDistributionTotal')) el('stockDistributionTotal').textContent = '—';
        if (el('stockDistributionAvailable')) el('stockDistributionAvailable').textContent = '— Unit';
        if (el('stockDistributionPercent')) el('stockDistributionPercent').textContent = '—%';
        if (el('stockDistributionList')) {
            el('stockDistributionList').innerHTML =
                '<p class="stock-distribution__message stock-distribution__message--error">Gagal memuat distribusi stok.</p>';
        }
    }

    function loadDashboard() {
        fetch(API + 'mobil.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status) throw new Error(res.pesan || 'Gagal memuat data mobil.');
                    return res;
                });
            })
            .then(function (res) {
                if (!res.status || !Array.isArray(res.data)) {
                    showStockDistributionError();
                    return;
                }
                renderStockDistribution(res.data);
            })
            .catch(showStockDistributionError);

        fetch(API + 'transaksi.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status || !Array.isArray(res.data)) {
                        throw new Error(res.pesan || 'Data transaksi gagal dimuat.');
                    }
                    return res;
                });
            })
            .then(function (res) {
                var total    = res.data.length;
                var proses   = res.data.filter(function (t) { return t.status === 'Diproses'; }).length;
                var pendapatan = res.data
                    .filter(function (t) { return t.status === 'Selesai'; })
                    .reduce(function (acc, t) { return acc + Number(t.total_harga || 0); }, 0);

                if (el('statTotalTransaksi')) el('statTotalTransaksi').textContent = total;
                if (el('statDiproses'))      el('statDiproses').textContent       = proses;
                if (el('statPendapatan'))    el('statPendapatan').textContent      = rupiah(pendapatan);

                /* Recent transactions */
                var tbody = el('recentTransaksiBody');
                if (!tbody) return;
                tbody.innerHTML = '';
                var slice = res.data.slice(0, 6);
                if (slice.length === 0) {
                    tbody.innerHTML = '<tr><td colspan="5" class="empty-state" style="padding:40px"><p>Belum ada transaksi</p></td></tr>';
                    return;
                }
                slice.forEach(function (t) {
                    tbody.insertAdjacentHTML('beforeend',
                        '<tr>' +
                        '<td><strong>#' + t.id_transaksi + '</strong></td>' +
                        '<td>' + safeText(t.username) + '</td>' +
                        '<td>' + safeText(t.merek) + ' ' + safeText(t.model) + '</td>' +
                        '<td>' + rupiah(t.total_harga) + '</td>' +
                        '<td>' + statusBadge(t.status) + '</td>' +
                        '</tr>'
                    );
                });
            })
            .catch(function (error) {
                var tbody = el('recentTransaksiBody');
                if (tbody) {
                    tbody.innerHTML = '<tr><td colspan="5" class="empty-state" style="padding:40px"><p>' + safeText(error.message || 'Gagal memuat data transaksi.') + '</p></td></tr>';
                }
                if (el('statTotalTransaksi')) el('statTotalTransaksi').textContent = '—';
                if (el('statDiproses')) el('statDiproses').textContent = '—';
                if (el('statPendapatan')) el('statPendapatan').textContent = '—';
            });
    }

    function downloadDashboardReport() {
        var rows = [
            ['Laporan Dashboard Penjualan Showroom CARIEZ'],
            ['Dibuat pada', new Date().toLocaleString('id-ID')],
            ['Total unit tersedia', el('statStokMobil') ? el('statStokMobil').textContent : '—'],
            ['Total transaksi', el('statTotalTransaksi') ? el('statTotalTransaksi').textContent : '—'],
            ['Transaksi diproses', el('statDiproses') ? el('statDiproses').textContent : '—'],
            ['Total pendapatan', el('statPendapatan') ? el('statPendapatan').textContent : '—'],
            [],
            ['Distribusi stok'],
            ['Kategori', 'Jumlah unit', 'Persentase']
        ];

        dashboardStockCategories.forEach(function (category) {
            rows.push([category.label, category.count, category.percentage + '%']);
        });

        function escapeCsv(value) {
            return '"' + String(value === null || value === undefined ? '' : value).replace(/"/g, '""') + '"';
        }

        var csv = '\uFEFF' + rows.map(function (row) {
            return row.map(escapeCsv).join(',');
        }).join('\r\n');
        var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        var link = document.createElement('a');
        link.href = url;
        var date = new Date();
        var dateStamp = date.getFullYear() + '-' +
            ('0' + (date.getMonth() + 1)).slice(-2) + '-' +
            ('0' + date.getDate()).slice(-2);
        link.download = 'laporan-dashboard-cariez-' + dateStamp + '.csv';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(function () { URL.revokeObjectURL(url); }, 0);
    }

    var downloadReportButton = el('btnDownloadReport');
    if (downloadReportButton) {
        downloadReportButton.addEventListener('click', downloadDashboardReport);
    }

    /* ============================================================
       MOBIL PAGE
       ============================================================ */
    var daftarMobil = [];

    function loadMobil() {
        var tbody = el('mobilBody');
        if (!tbody) return;

        tbody.innerHTML = '<tr><td colspan="10"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';

<<<<<<< HEAD
        fetch(API + 'mobil.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status) throw new Error(res.pesan || 'Gagal memuat data mobil.');
                    return res;
                });
            })
=======
        fetch(API + 'mobil.php', { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
            .then(function (res) {
                if (!res.status || !Array.isArray(res.data)) throw new Error(res.pesan || 'Data mobil gagal dimuat.');
                daftarMobil = res.data || [];
                renderMobil(daftarMobil);
            })
            .catch(function (error) {
                tbody.innerHTML = '<tr><td colspan="10" class="empty-state"><p>' + escapeHtml(error.message || 'Gagal memuat data mobil.') + '</p></td></tr>';
            });
    }

    function renderMobil(data) {
        var tbody = el('mobilBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="10"><div class="empty-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg><p>Tidak ada data mobil.</p></div></td></tr>';
            return;
        }

        data.forEach(function (m) {
            var imgSrc = '';
            if (typeof m.foto_utama === 'string' && m.foto_utama.trim()) {
                try {
                    var imageUrl = new URL(m.foto_utama.replace(/\\/g, '/'), window.location.href);
                    if (imageUrl.protocol === 'http:' || imageUrl.protocol === 'https:') imgSrc = imageUrl.href;
                } catch (ignore) {}
            }
            var mobileId = Number(m.id_mobil);
            var harga = Number(m.harga) || 0;
            var nominalPromo = Number(m.discount_amount) > 0 ? Number(m.discount_amount) : harga * (Number(m.discount_percent) || 0) / 100;
            var labelPromo = m.promo_label || (Number(m.discount_percent) > 0 ? 'Diskon ' + Number(m.discount_percent) + '%' : 'Potongan harga');
            var promoCell = nominalPromo > 0
                ? '<span class="badge badge--orange">' + safeText(labelPromo) + '</span><br /><span class="td-muted">Hemat ' + rupiah(nominalPromo) + '</span>'
                : '<span class="td-muted">Tanpa promo</span>';
            tbody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><span class="td-muted">#' + mobileId + '</span></td>' +
                '<td>' +
                (imgSrc ? '<img class="car-row-img" src="' + escapeHtml(imgSrc) + '" alt="" />' : '<div class="car-row-img" style="display:flex;align-items:center;justify-content:center;color:var(--text-muted)">?</div>') +
                '</td>' +
                '<td><div class="car-row-name">' + safeText(m.merek) + ' ' + safeText(m.model) + '</div><div class="car-row-sub">' + safeText(m.varian) + ' · ' + safeText(m.tahun_produksi) + '</div></td>' +
                '<td>' + kondisiBadge(m.kondisi || 'Bekas') + '</td>' +
                '<td>' + safeText(m.kategori) + '</td>' +
                '<td>' + rupiah(m.harga) + '</td>' +
                '<td>' + promoCell + '</td>' +
                '<td>' + (m.kilometer ? Number(m.kilometer).toLocaleString('id-ID') + ' km' : '—') + '</td>' +
                '<td>' + statusBadge(m.status) + '</td>' +
                '<td>' +
                '<div class="table-actions">' +
                '<button class="btn btn-secondary btn-sm" type="button" data-edit-mobil="' + mobileId + '">Edit</button>' +
                '<button class="btn btn-danger btn-sm" type="button" data-delete-mobil="' + mobileId + '">Hapus</button>' +
                '</div>' +
                '</td>' +
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    /* Filter mobil */
    var mobilSearch = el('mobilSearch');
    var mobilFilterKategori = el('mobilFilterKategori');

    function filterMobil() {
        var kata = mobilSearch ? mobilSearch.value.trim().toLowerCase() : '';
        var kategori = mobilFilterKategori ? mobilFilterKategori.value : 'all';
        var filtered = daftarMobil.filter(function (m) {
            var nama = (m.merek + ' ' + m.model + ' ' + m.varian).toLowerCase();
            var okKata = !kata || nama.includes(kata);
            var okKategori = kategori === 'all' || m.kategori === kategori;
            return okKata && okKategori;
        });
        renderMobil(filtered);
    }

    if (mobilSearch) mobilSearch.addEventListener('input', filterMobil);
    if (mobilFilterKategori) mobilFilterKategori.addEventListener('change', filterMobil);
    var mobilBody = el('mobilBody');
    if (mobilBody) mobilBody.addEventListener('click', function (event) {
        var editButton = event.target.closest('[data-edit-mobil]');
<<<<<<< HEAD
        var deleteButton = event.target.closest('[data-delete-mobil]');
        if (editButton) editMobil(Number(editButton.getAttribute('data-edit-mobil')));
        if (deleteButton) hapusMobil(Number(deleteButton.getAttribute('data-delete-mobil')), deleteButton);
=======
        if (editButton) {
            editMobil(Number(editButton.getAttribute('data-edit-mobil')));
            return;
        }
        var deleteButton = event.target.closest('[data-delete-mobil]');
        if (!deleteButton) return;
        var id = Number(deleteButton.getAttribute('data-delete-mobil'));
        if (!id || !window.confirm('Hapus mobil #' + id + '? Data yang sudah memiliki riwayat terkait mungkin tidak dapat dihapus.')) return;
        deleteButton.disabled = true;
        fetch(API + 'mobil.php?id_mobil=' + encodeURIComponent(id), {
            method: 'DELETE', credentials: 'same-origin'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status || typeof result.pesan !== 'string' || Array.isArray(result.data)) {
                    throw new Error(result.pesan || 'Endpoint hapus mobil belum tersedia di backend.');
                }
                showToast(result.pesan || 'Mobil berhasil dihapus.', 'success');
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () { deleteButton.disabled = false; });
    });

    var modalTambahMobil = el('modalTambahMobil');
    var formTambahMobil = el('formTambahMobil');
    var tambahMobilMessage = el('tambahMobilMessage');

    function tutupModalTambahMobil() {
        if (modalTambahMobil) modalTambahMobil.classList.remove('is-open');
        if (formTambahMobil) formTambahMobil.reset();
        if (tambahMobilMessage) tambahMobilMessage.textContent = '';
    }

    var btnTambahMobil = el('btnTambahMobil');
    function bukaModalTambahMobil() {
        if (modalTambahMobil) modalTambahMobil.classList.add('is-open');
        if (formTambahMobil) formTambahMobil.elements.merek.focus();
    }
    if (btnTambahMobil) btnTambahMobil.addEventListener('click', bukaModalTambahMobil);
    var btnTambahMobilDashboard = el('btnTambahMobilDashboard');
    if (btnTambahMobilDashboard) btnTambahMobilDashboard.addEventListener('click', function () {
        navigate('mobil');
        bukaModalTambahMobil();
    });
    [el('btnTutupTambahMobil'), el('btnBatalTambahMobil')].forEach(function (button) {
        if (button) button.addEventListener('click', tutupModalTambahMobil);
    });
    if (modalTambahMobil) modalTambahMobil.addEventListener('click', function (event) {
        if (event.target === modalTambahMobil) tutupModalTambahMobil();
    });
    if (formTambahMobil) formTambahMobil.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!formTambahMobil.reportValidity()) return;

        var payload = {};
        Array.prototype.forEach.call(formTambahMobil.elements, function (field) {
            if (!field.name) return;
            if (field.type === 'number') {
                payload[field.name] = field.value === '' ? null : Number(field.value);
            } else {
                payload[field.name] = field.value.trim();
            }
        });

        var button = el('btnSimpanTambahMobil');
        if (button) button.disabled = true;
        if (tambahMobilMessage) tambahMobilMessage.textContent = 'Menyimpan mobil...';
        fetch(API + 'mobil.php', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status || !result.data || Array.isArray(result.data) || !result.data.id_mobil) {
                    throw new Error(result.pesan || 'Endpoint tambah mobil belum tersedia di backend.');
                }
                showToast(result.pesan || 'Mobil berhasil ditambahkan.', 'success');
                tutupModalTambahMobil();
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            if (tambahMobilMessage) tambahMobilMessage.textContent = error.message || 'Koneksi gagal.';
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () { if (button) button.disabled = false; });
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
    });

    function hapusMobil(idMobil, button) {
        if (!idMobil || !window.confirm('Hapus unit mobil #' + idMobil + '? Data dengan transaksi, servis, atau inquiry terkait tidak dapat dihapus.')) return;
        button.disabled = true;
        button.textContent = 'Menghapus…';
        fetch(API + 'mobil.php?id=' + encodeURIComponent(idMobil), {
            method: 'DELETE',
            credentials: 'same-origin'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Mobil gagal dihapus.');
                showToast(result.pesan || 'Mobil berhasil dihapus.', 'success');
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () {
            button.disabled = false;
            button.textContent = 'Hapus';
        });
    }

    /* ============================================================
       TRANSAKSI PAGE
       ============================================================ */
    var daftarTransaksi = [];

    function loadTransaksi() {
        var tbody = el('transaksiBody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="8"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';

        fetch(API + 'transaksi.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status || !Array.isArray(res.data)) {
                        throw new Error(res.pesan || 'Data transaksi gagal dimuat.');
                    }
                    return res;
                });
            })
            .then(function (res) {
                daftarTransaksi = res.data;
                renderTransaksi(daftarTransaksi);
            })
            .catch(function (error) {
                tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><p>' + safeText(error.message || 'Gagal memuat data transaksi.') + '</p></div></td></tr>';
            });
    }

    function renderTransaksi(data) {
        var tbody = el('transaksiBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8"><div class="empty-state"><p>Tidak ada transaksi.</p></div></td></tr>';
            return;
        }

        data.forEach(function (t) {
            var transactionId = Number(t.id_transaksi);
            var statuses = ['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];
            var options = statuses.map(function (status) {
                return '<option value="' + status + '"' + (t.status === status ? ' selected="selected"' : '') + '>' + status + '</option>';
            }).join('');
            tbody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><strong>#' + transactionId + '</strong></td>' +
                '<td>' + safeText(t.username) + '<br /><span class="td-muted">' + safeText(t.email) + '</span></td>' +
                '<td>' + safeText(t.merek) + ' ' + safeText(t.model) + '<br /><span class="td-muted">' + safeText(t.varian) + '</span></td>' +
                '<td>' + rupiah(t.total_harga) + '</td>' +
                '<td>' + safeText(t.metode_pembayaran) + '</td>' +
                '<td>' + statusBadge(t.status) + '</td>' +
                '<td>' + tanggal(t.tanggal_transaksi) + '</td>' +
<<<<<<< HEAD
                '<td class="transaction-status-actions"><select aria-label="Status transaksi ' + transactionId + '" data-transaction-status="' + transactionId + '">' + options + '</select><button class="btn btn-secondary btn-sm" type="button" data-save-transaction="' + transactionId + '">Simpan</button><button class="btn btn-danger btn-sm" type="button" data-delete-transaction="' + transactionId + '">Hapus</button></td>' +
=======
                '<td><div class="transaction-status-actions"><select aria-label="Status transaksi ' + transactionId + '" data-transaction-status="' + transactionId + '">' + options + '</select><button class="btn btn-secondary btn-sm" type="button" data-save-transaction="' + transactionId + '">Simpan</button><button class="btn btn-danger btn-sm" type="button" data-delete-transaction="' + transactionId + '">Hapus</button></div></td>' +
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    /* Filter transaksi */
    var transaksiSearch = el('transaksiSearch');
    var transaksiFilterStatus = el('transaksiFilterStatus');

    function filterTransaksi() {
        var kata   = transaksiSearch ? transaksiSearch.value.trim().toLowerCase() : '';
        var status = transaksiFilterStatus ? transaksiFilterStatus.value : 'all';
        var filtered = daftarTransaksi.filter(function (t) {
            var text = ((t.username || '') + ' ' + (t.merek || '') + ' ' + (t.model || '')).toLowerCase();
            return (!kata || text.includes(kata)) && (status === 'all' || t.status === status);
        });
        renderTransaksi(filtered);
    }

    if (transaksiSearch) transaksiSearch.addEventListener('input', filterTransaksi);
    if (transaksiFilterStatus) transaksiFilterStatus.addEventListener('change', filterTransaksi);
    var transaksiBody = el('transaksiBody');
    if (transaksiBody) transaksiBody.addEventListener('click', function (event) {
        var deleteButton = event.target.closest('[data-delete-transaction]');
        if (deleteButton) {
<<<<<<< HEAD
            hapusTransaksi(Number(deleteButton.getAttribute('data-delete-transaction')), deleteButton);
            return;
        }
=======
            var deleteId = Number(deleteButton.getAttribute('data-delete-transaction'));
            if (!deleteId || !window.confirm('Hapus transaksi #' + deleteId + '?')) return;
            deleteButton.disabled = true;
            fetch(API + 'transaksi.php?id=' + encodeURIComponent(deleteId), {
                method: 'DELETE', credentials: 'same-origin'
            }).then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status) throw new Error(result.pesan || 'Transaksi gagal dihapus.');
                    showToast(result.pesan || 'Transaksi berhasil dihapus.', 'success');
                    loadTransaksi();
                    loadMobil();
                    loadDashboard();
                });
            }).catch(function (error) { showToast(error.message || 'Koneksi gagal.', 'error'); })
              .finally(function () { deleteButton.disabled = false; });
            return;
        }

>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
        var button = event.target.closest('[data-save-transaction]');
        if (!button) return;
        var id = Number(button.getAttribute('data-save-transaction'));
        var select = transaksiBody.querySelector('[data-transaction-status="' + id + '"]');
        if (!id || !select) return;
        button.disabled = true;
        fetch(API + 'transaksi.php', {
            method: 'PUT', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_transaksi: id, status: select.value })
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Status transaksi gagal diperbarui.');
                showToast(result.pesan, 'success');
                loadTransaksi();
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) { showToast(error.message || 'Koneksi gagal.', 'error'); })
          .finally(function () { button.disabled = false; });
    });

    function hapusTransaksi(idTransaksi, button) {
        if (!idTransaksi || !window.confirm('Hapus transaksi #' + idTransaksi + '? Tindakan ini tidak dapat dibatalkan.')) return;
        button.disabled = true;
        button.textContent = 'Menghapus…';
        fetch(API + 'transaksi.php?id=' + encodeURIComponent(idTransaksi), {
            method: 'DELETE',
            credentials: 'same-origin'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Transaksi gagal dihapus.');
                daftarTransaksi = daftarTransaksi.filter(function (item) {
                    return Number(item.id_transaksi) !== idTransaksi;
                });
                filterTransaksi();
                showToast(result.pesan || 'Transaksi berhasil dihapus.', 'success');
                loadTransaksi();
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () {
            button.disabled = false;
            button.textContent = 'Hapus';
        });
    }

    /* ============================================================
       PEMBAYARAN PAGE
       ============================================================ */
    var daftarPembayaran = [];

    function loadPembayaran() {
        var tbody = el('pembayaranBody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';

        fetch(API + 'pembayaran.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status || !Array.isArray(res.data)) {
                        throw new Error(res.pesan || 'Data pembayaran gagal dimuat.');
                    }
                    return res;
                });
            })
            .then(function (res) {
                daftarPembayaran = res.data;
                renderPembayaran(daftarPembayaran);
            })
            .catch(function (error) {
                tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>' + safeText(error.message || 'Gagal memuat data pembayaran.') + '</p></div></td></tr>';
            });
    }

    function renderPembayaran(data) {
        var tbody = el('pembayaranBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>Tidak ada pembayaran.</p></div></td></tr>';
            return;
        }

        data.forEach(function (p) {
            var paymentId = Number(p.id_pembayaran);
            var statuses = ['Menunggu', 'Dikonfirmasi', 'Ditolak'];
            var options = statuses.map(function (status) {
                return '<option value="' + status + '"' + (p.status === status ? ' selected="selected"' : '') + '>' + status + '</option>';
            }).join('');
            var proof = typeof p.bukti_pembayaran === 'string' && /^lihat_berkas\.php\?jenis=bukti&id=\d+$/.test(p.bukti_pembayaran)
                ? '<a href="' + escapeHtml(API + p.bukti_pembayaran) + '" target="_blank" rel="noopener">Lihat bukti</a>'
                : '<span class="td-muted">Belum ada bukti</span>';
            tbody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><strong>#' + p.id_pembayaran + '</strong></td>' +
                '<td><span class="td-muted">#' + p.id_transaksi + '</span></td>' +
                '<td>' + safeText(p.username) + '</td>' +
                '<td>' + rupiah(p.jumlah_pembayaran) + '</td>' +
                '<td>' + safeText(p.metode_pembayaran) + '</td>' +
                '<td>' + statusBadge(p.status) + '</td>' +
                '<td><div class="transaction-status-actions">' + proof + '<select aria-label="Status pembayaran ' + paymentId + '" data-payment-status="' + paymentId + '">' + options + '</select><button class="btn btn-secondary btn-sm" type="button" data-save-payment="' + paymentId + '">Simpan</button></div></td>' +
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    var pembayaranFilterStatus = el('pembayaranFilterStatus');

    function filterPembayaran() {
        var status = pembayaranFilterStatus ? pembayaranFilterStatus.value : 'all';
        var filtered = status === 'all' ? daftarPembayaran : daftarPembayaran.filter(function (p) {
            return p.status === status;
        });
        renderPembayaran(filtered);
    }

    if (pembayaranFilterStatus) pembayaranFilterStatus.addEventListener('change', filterPembayaran);
    var pembayaranBody = el('pembayaranBody');
    if (pembayaranBody) pembayaranBody.addEventListener('click', function (event) {
        var button = event.target.closest('[data-save-payment]');
        if (!button) return;
        var id = Number(button.getAttribute('data-save-payment'));
        var select = pembayaranBody.querySelector('[data-payment-status="' + id + '"]');
        if (!id || !select) return;
        button.disabled = true;
        fetch(API + 'pembayaran.php', {
            method: 'PUT', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_pembayaran: id, status: select.value })
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Status pembayaran gagal diperbarui.');
                showToast(result.pesan || 'Status pembayaran diperbarui.', 'success');
                loadPembayaran();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () { button.disabled = false; });
    });

    /* ============================================================
       VERIFIKASI KTP
       ============================================================ */
    var daftarKtp = [];
    var ktpFilterStatus = el('ktpFilterStatus');
    var ktpBody = el('ktpBody');

    function loadVerifikasiKtp() {
        if (!ktpBody) return;
        ktpBody.innerHTML = '<tr><td colspan="7"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';

        fetch(API + 'verifikasi_ktp.php', { credentials: 'same-origin' })
            .then(function (response) {
                return response.json().then(function (res) {
                    if (!response.ok || !res.status) {
                        throw new Error(res.pesan || 'Data KTP gagal dimuat.');
                    }
                    return res.data;
                });
            })
            .then(function (data) {
                daftarKtp = Array.isArray(data) ? data : [];
                filterVerifikasiKtp();
            })
            .catch(function (error) {
                ktpBody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>' +
                    escapeHtml(error.message || 'Data KTP gagal dimuat.') + '</p></div></td></tr>';
            });
    }

    function renderVerifikasiKtp(data) {
        if (!ktpBody) return;
        ktpBody.innerHTML = '';

        if (data.length === 0) {
            ktpBody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>Belum ada dokumen KTP.</p></div></td></tr>';
            return;
        }

        data.forEach(function (ktp) {
            var idPembeli = Number(ktp.id_pembeli);
            var viewLink = '<a class="btn btn-secondary btn-sm" href="' +
                API + 'lihat_ktp.php?id_pembeli=' + encodeURIComponent(idPembeli) +
                '" target="_blank" rel="noopener noreferrer">Lihat KTP</a>';
            var reviewActions = '';
            if (ktp.status_verifikasi === 'Menunggu') {
                reviewActions = '<button class="btn btn-primary btn-sm" data-ktp-id="' + idPembeli +
                    '" data-ktp-status="terverifikasi">Setujui</button>' +
                    ' <button class="btn btn-secondary btn-sm" data-ktp-id="' + idPembeli +
                    '" data-ktp-status="ditolak">Tolak</button>';
            }

            ktpBody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><strong>#' + idPembeli + '</strong></td>' +
                '<td>' + safeText(ktp.nama_lengkap) + '</td>' +
                '<td>' + safeText(ktp.username) + '<br /><span class="td-muted">' +
                safeText(ktp.email) + '</span></td>' +
                '<td>' + safeText(ktp.nik) + '</td>' +
                '<td>' + viewLink + '</td>' +
                '<td>' + statusBadge(ktp.status_verifikasi) + '</td>' +
                '<td>' + reviewActions + '</td>' +
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    function filterVerifikasiKtp() {
        var status = ktpFilterStatus ? ktpFilterStatus.value : 'all';
        var filtered = status === 'all'
            ? daftarKtp
            : daftarKtp.filter(function (ktp) { return ktp.status_verifikasi === status; });
        renderVerifikasiKtp(filtered);
    }

    function updateStatusKtp(button) {
        var idPembeli = Number(button.getAttribute('data-ktp-id'));
        var status = button.getAttribute('data-ktp-status');
        if (!idPembeli || !status) return;
        button.disabled = true;

        fetch(API + 'verifikasi_ktp.php', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_pembeli: idPembeli, status: status })
        })
            .then(function (response) {
                return response.json().then(function (res) {
                    if (!response.ok || !res.status) {
                        throw new Error(res.pesan || 'Status KTP gagal diperbarui.');
                    }
                    return res;
                });
            })
            .then(function (res) {
                showToast(res.pesan || 'Status KTP diperbarui.', 'success');
                loadVerifikasiKtp();
            })
            .catch(function (error) {
                showToast(error.message || 'Status KTP gagal diperbarui.', 'error');
                button.disabled = false;
            });
    }

    if (ktpFilterStatus) ktpFilterStatus.addEventListener('change', filterVerifikasiKtp);
    if (ktpBody) {
        ktpBody.addEventListener('click', function (event) {
            var button = event.target.closest('button[data-ktp-status]');
            if (button) updateStatusKtp(button);
        });
    }

    /* ============================================================
       INQUIRY & TEST DRIVE
       ============================================================ */
    var daftarInquiry = [];
    var inquiryBody = el('inquiryBody');

    function loadInquiry() {
        if (!inquiryBody) return;
        inquiryBody.innerHTML = '<tr><td colspan="7"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';
        fetch(API + 'inquiry.php', { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Daftar inquiry gagal dimuat.');
                    daftarInquiry = result.data;
                    renderInquiry(daftarInquiry);
                });
            })
            .catch(function (error) {
                inquiryBody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>' + escapeHtml(error.message || 'Daftar inquiry gagal dimuat.') + '</p></div></td></tr>';
            });
    }

    function renderInquiry(rows) {
        if (!inquiryBody) return;
        inquiryBody.textContent = '';
        if (!rows.length) {
            inquiryBody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>Belum ada pengajuan inquiry.</p></div></td></tr>';
            return;
        }
        rows.forEach(function (item) {
            var id = Number(item.id_inquiry);
            var options = ['Menunggu', 'Dijadwalkan', 'Selesai', 'Ditolak'].map(function (status) {
                return '<option value="' + status + '"' + (item.status === status ? ' selected="selected"' : '') + '>' + status + '</option>';
            }).join('');
            var unit = [item.merek, item.model, item.varian].filter(Boolean).join(' ') || ('Mobil #' + item.car_id);
            var schedule = item.jadwal ? String(item.jadwal).replace('T', ' ').slice(0, 16) : 'Belum ditentukan';
            inquiryBody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><strong>#' + id + '</strong><br /><span class="td-muted">' + tanggal(item.dibuat_pada) + '</span></td>' +
                '<td>' + safeText(item.jenis) + '<br /><span class="td-muted">' + safeText(unit) + '</span></td>' +
                '<td>' + safeText(item.nama) + '<br /><span class="td-muted">' + safeText(item.email) + '<br />' + safeText(item.no_hp) + '</span></td>' +
                '<td>' + safeText(schedule) + '</td>' +
                '<td>' + safeText(item.catatan, '—') + '</td>' +
                '<td>' + statusBadge(item.status) + '</td>' +
                '<td class="transaction-status-actions"><select aria-label="Status inquiry ' + id + '" data-inquiry-status="' + id + '">' + options + '</select><button class="btn btn-secondary btn-sm" type="button" data-save-inquiry="' + id + '">Simpan</button></td>' +
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    var refreshInquiry = el('refreshInquiry');
    if (refreshInquiry) refreshInquiry.addEventListener('click', loadInquiry);
    if (inquiryBody) inquiryBody.addEventListener('click', function (event) {
        var button = event.target.closest('[data-save-inquiry]');
        if (!button) return;
        var id = Number(button.getAttribute('data-save-inquiry'));
        var select = inquiryBody.querySelector('[data-inquiry-status="' + id + '"]');
        if (!id || !select) return;
        button.disabled = true;
        fetch(API + 'inquiry.php', {
            method: 'PUT', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id_inquiry: id, status: select.value })
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Status inquiry gagal diperbarui.');
                showToast(result.pesan || 'Status inquiry diperbarui.', 'success');
                loadInquiry();
            });
        }).catch(function (error) {
            showToast(error.message || 'Status inquiry gagal diperbarui.', 'error');
        }).finally(function () { button.disabled = false; });
    });

    /* ============================================================
       BROCHURE REQUEST SUMMARY
       ============================================================ */
    var brochureRequestsBody = el('brochureRequestsBody');
    function loadBrochureRequests() {
        if (!brochureRequestsBody) return;
        brochureRequestsBody.innerHTML = '<tr><td colspan="5"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';
        fetch(API + 'brosur.php?summary=1', { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Ringkasan permintaan brosur gagal dimuat.');
                    renderBrochureRequests(result.data);
                });
            }).catch(function (error) {
                brochureRequestsBody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><p>' + escapeHtml(error.message || 'Ringkasan brosur gagal dimuat.') + '</p></div></td></tr>';
            });
    }
    function renderBrochureRequests(rows) {
        if (!brochureRequestsBody) return;
        brochureRequestsBody.textContent = '';
        if (!rows.length) {
            brochureRequestsBody.innerHTML = '<tr><td colspan="5"><div class="empty-state"><p>Belum ada permintaan brosur.</p></div></td></tr>';
            return;
        }
        rows.forEach(function (row) {
            var name = [row.merek, row.model, row.varian].filter(Boolean).join(' ') || ('Mobil #' + row.car_id);
            var discount = Number(row.effective_discount_amount) || 0;
            var promo = discount > 0
                ? '<span class="badge badge--orange">' + safeText(row.promo_label, 'Promo aktif') + '</span><br /><span class="td-muted">Hemat ' + rupiah(discount) + ' · Harga net ' + rupiah(row.discounted_price) + '</span>'
                : '<span class="td-muted">Tidak ada diskon aktif</span>';
            brochureRequestsBody.insertAdjacentHTML('beforeend',
                '<tr><td><strong>' + safeText(name) + '</strong><br /><span class="td-muted">#' + Number(row.car_id) + '</span></td>' +
                '<td>' + rupiah(row.harga) + '</td><td>' + promo + '</td>' +
                '<td><span class="badge badge--blue">' + Number(row.request_count) + ' permintaan</span></td>' +
                '<td>' + safeText(tanggal(row.latest_request)) + '</td></tr>'
            );
        });
        terapkanPencarianGlobal();
    }
    var refreshBrosurRequests = el('refreshBrosurRequests');
    if (refreshBrosurRequests) refreshBrosurRequests.addEventListener('click', loadBrochureRequests);

    /* ============================================================
       RIWAYAT SERVIS PAGE
       ============================================================ */
    var daftarRiwayat = [];

    function loadRiwayat() {
        var tbody = el('riwayatBody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="7"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></td></tr>';

<<<<<<< HEAD
        fetch(API + 'riwayat_servis.php', { cache: 'no-store', credentials: 'same-origin' })
            .then(function (r) {
                return r.json().then(function (res) {
                    if (!r.ok || !res.status) throw new Error(res.pesan || 'Gagal memuat riwayat servis.');
                    return res;
                });
            })
=======
        fetch(API + 'riwayat_servis.php', { credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
            .then(function (res) {
                if (!res.status || !Array.isArray(res.data)) throw new Error(res.pesan || 'Riwayat servis gagal dimuat.');
                daftarRiwayat = res.data || [];
                renderRiwayat(daftarRiwayat);
            })
<<<<<<< HEAD
            .catch(function () {
                tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>Gagal memuat riwayat servis.</p></div></td></tr>';
=======
            .catch(function (error) {
                tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>' + escapeHtml(error.message || 'Gagal memuat riwayat servis.') + '</p></div></td></tr>';
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
            });
    }

    function renderRiwayat(data) {
        var tbody = el('riwayatBody');
        if (!tbody) return;
        tbody.innerHTML = '';

        if (data.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7"><div class="empty-state"><p>Tidak ada riwayat servis.</p></div></td></tr>';
            return;
        }

        data.forEach(function (r) {
            tbody.insertAdjacentHTML('beforeend',
                '<tr>' +
                '<td><strong>#' + safeText(r.id_riwayat_servis) + '</strong></td>' +
                '<td><span class="td-muted">#' + safeText(r.id_mobil) + '</span></td>' +
                '<td>' + tanggal(r.tanggal_servis) + '</td>' +
                '<td>' + safeText(r.deskripsi_servis) + '</td>' +
                '<td>' + rupiah(r.biaya_servis) + '</td>' +
                '<td>' + safeText(r.nama_bengkel) + '</td>' +
<<<<<<< HEAD
                '<td><div style="display:flex;gap:6px"><button class="btn btn-secondary btn-sm" type="button" data-edit-riwayat="' + escapeHtml(r.id_riwayat_servis) + '">Edit</button><button class="btn btn-danger btn-sm" type="button" data-delete-riwayat="' + escapeHtml(r.id_riwayat_servis) + '">Hapus</button></div></td>' +
=======
                '<td><div class="table-actions"><button class="btn btn-secondary btn-sm" type="button" data-edit-riwayat="' + Number(r.id_riwayat_servis) + '">Edit</button><button class="btn btn-danger btn-sm" type="button" data-delete-riwayat="' + Number(r.id_riwayat_servis) + '">Hapus</button></div></td>' +
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
                '</tr>'
            );
        });
        terapkanPencarianGlobal();
    }

    var modalEditRiwayat = el('modalEditRiwayat');
    var formEditRiwayat = el('formEditRiwayat');
    var editRiwayatMessage = el('editRiwayatMessage');

    function tutupEditRiwayat() {
        if (modalEditRiwayat) modalEditRiwayat.classList.remove('is-open');
        if (formEditRiwayat) formEditRiwayat.reset();
        if (editRiwayatMessage) editRiwayatMessage.textContent = '';
    }

    function editRiwayat(id) {
        if (!id || !formEditRiwayat || !modalEditRiwayat) return;
        if (editRiwayatMessage) editRiwayatMessage.textContent = 'Memuat data servis...';
        modalEditRiwayat.classList.add('is-open');
        fetch(API + 'riwayat_servis.php?id=' + encodeURIComponent(id), {
            credentials: 'same-origin', cache: 'no-store'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status || !Array.isArray(result.data) || !result.data[0]) {
                    throw new Error(result.pesan || 'Data riwayat servis tidak ditemukan.');
                }
                return result.data[0];
            });
        }).then(function (record) {
            formEditRiwayat.elements.id_riwayat_servis.value = record.id_riwayat_servis;
            formEditRiwayat.elements.tanggal_servis.value = String(record.tanggal_servis || '').slice(0, 10);
            formEditRiwayat.elements.deskripsi_servis.value = record.deskripsi_servis || '';
            formEditRiwayat.elements.biaya_servis.value = record.biaya_servis === null ? 0 : record.biaya_servis;
            formEditRiwayat.elements.nama_bengkel.value = record.nama_bengkel || '';
            var mobil = el('editRiwayatMobil');
            if (mobil) mobil.textContent = 'Riwayat #' + record.id_riwayat_servis + ' · Mobil #' + record.id_mobil;
            if (editRiwayatMessage) editRiwayatMessage.textContent = '';
            formEditRiwayat.elements.tanggal_servis.focus();
        }).catch(function (error) {
            if (editRiwayatMessage) editRiwayatMessage.textContent = error.message || 'Gagal memuat data servis.';
            showToast(error.message || 'Gagal memuat data servis.', 'error');
        });
    }

    [el('btnTutupEditRiwayat'), el('btnBatalEditRiwayat')].forEach(function (button) {
        if (button) button.addEventListener('click', tutupEditRiwayat);
    });
    if (modalEditRiwayat) modalEditRiwayat.addEventListener('click', function (event) {
        if (event.target === modalEditRiwayat) tutupEditRiwayat();
    });

    if (formEditRiwayat) formEditRiwayat.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!formEditRiwayat.reportValidity()) return;
        var payload = {
            id_riwayat_servis: Number(formEditRiwayat.elements.id_riwayat_servis.value),
            tanggal_servis: formEditRiwayat.elements.tanggal_servis.value,
            deskripsi_servis: formEditRiwayat.elements.deskripsi_servis.value.trim(),
            biaya_servis: Number(formEditRiwayat.elements.biaya_servis.value),
            nama_bengkel: formEditRiwayat.elements.nama_bengkel.value.trim()
        };
        var button = el('btnSimpanEditRiwayat');
        if (button) button.disabled = true;
        if (editRiwayatMessage) editRiwayatMessage.textContent = 'Menyimpan perubahan...';
        fetch(API + 'riwayat_servis.php', {
            method: 'PUT', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Riwayat servis gagal diperbarui.');
                showToast(result.pesan || 'Riwayat servis berhasil diperbarui.', 'success');
                tutupEditRiwayat();
                loadRiwayat();
            });
        }).catch(function (error) {
            if (editRiwayatMessage) editRiwayatMessage.textContent = error.message || 'Koneksi gagal.';
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () { if (button) button.disabled = false; });
    });

    var riwayatBody = el('riwayatBody');
    if (riwayatBody) riwayatBody.addEventListener('click', function (event) {
        var editButton = event.target.closest('[data-edit-riwayat]');
        if (editButton) {
            editRiwayat(Number(editButton.getAttribute('data-edit-riwayat')));
            return;
        }
        var deleteButton = event.target.closest('[data-delete-riwayat]');
        if (!deleteButton) return;
        var id = Number(deleteButton.getAttribute('data-delete-riwayat'));
        if (!id || !window.confirm('Hapus riwayat servis #' + id + '?')) return;
        deleteButton.disabled = true;
        fetch(API + 'riwayat_servis.php?id_riwayat_servis=' + encodeURIComponent(id), {
            method: 'DELETE', credentials: 'same-origin'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Riwayat servis gagal dihapus.');
                showToast(result.pesan || 'Riwayat servis berhasil dihapus.', 'success');
                loadRiwayat();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () { deleteButton.disabled = false; });
    });

    /* ============================================================
       TAMBAH RIWAYAT SERVIS — Modal
       ============================================================ */
    var modalTambahRiwayat = el('modalTambahRiwayat');

    function bukaModalRiwayat() {
        if (modalTambahRiwayat) {
            if (!el('rwIdRiwayat').value) {
                el('modalRiwayatTitle').textContent = 'Tambah Riwayat Servis';
                el('btnSimpanRiwayat').textContent = 'Simpan';
            }
            modalTambahRiwayat.classList.add('is-open');
        }
    }

    function tutupModalRiwayat() {
        if (modalTambahRiwayat) {
            modalTambahRiwayat.classList.remove('is-open');
            var form = el('formTambahRiwayat');
            if (form) form.reset();
        }
    }

    var btnTambahRiwayat = el('btnTambahRiwayat');
    if (btnTambahRiwayat) btnTambahRiwayat.addEventListener('click', bukaModalRiwayat);

    var btnTutupModalRiwayat = el('btnTutupModalRiwayat');
    if (btnTutupModalRiwayat) btnTutupModalRiwayat.addEventListener('click', tutupModalRiwayat);

    var btnBatalRiwayat = el('btnBatalRiwayat');
    if (btnBatalRiwayat) btnBatalRiwayat.addEventListener('click', tutupModalRiwayat);

    var riwayatBody = el('riwayatBody');
    if (riwayatBody) riwayatBody.addEventListener('click', function (event) {
        var editButton = event.target.closest('[data-edit-riwayat]');
        var deleteButton = event.target.closest('[data-delete-riwayat]');
        if (editButton) {
            var idEdit = Number(editButton.getAttribute('data-edit-riwayat'));
            var riwayat = daftarRiwayat.find(function (item) {
                return Number(item.id_riwayat_servis) === idEdit;
            });
            if (!riwayat) {
                showToast('Data riwayat servis tidak ditemukan. Muat ulang daftar.', 'error');
                return;
            }
            el('rwIdRiwayat').value = idEdit;
            el('rwIdMobil').value = riwayat.id_mobil || '';
            el('rwTanggal').value = String(riwayat.tanggal_servis || '').slice(0, 10);
            el('rwDeskripsi').value = riwayat.deskripsi_servis || '';
            el('rwBiaya').value = riwayat.biaya_servis || 0;
            el('rwBengkel').value = riwayat.nama_bengkel || '';
            el('modalRiwayatTitle').textContent = 'Edit Riwayat Servis #' + idEdit;
            el('btnSimpanRiwayat').textContent = 'Simpan Perubahan';
            bukaModalRiwayat();
        }
        if (deleteButton) hapusRiwayat(Number(deleteButton.getAttribute('data-delete-riwayat')), deleteButton);
    });

    function hapusRiwayat(idRiwayat, button) {
        if (!idRiwayat || !window.confirm('Hapus riwayat servis #' + idRiwayat + '?')) return;
        button.disabled = true;
        button.textContent = 'Menghapus…';
        fetch(API + 'riwayat_servis.php?id_riwayat_servis=' + encodeURIComponent(idRiwayat), {
            method: 'DELETE',
            credentials: 'same-origin'
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Riwayat servis gagal dihapus.');
                daftarRiwayat = daftarRiwayat.filter(function (item) {
                    return Number(item.id_riwayat_servis) !== idRiwayat;
                });
                renderRiwayat(daftarRiwayat);
                showToast(result.pesan || 'Riwayat servis berhasil dihapus.', 'success');
                loadRiwayat();
            });
        }).catch(function (error) {
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () {
            button.disabled = false;
            button.textContent = 'Hapus';
        });
    }

    var formTambahRiwayat = el('formTambahRiwayat');
    if (formTambahRiwayat) {
        formTambahRiwayat.addEventListener('submit', function (e) {
            e.preventDefault();
            if (!formTambahRiwayat.reportValidity()) return;
            var idRiwayat = Number(el('rwIdRiwayat').value);
            var payload = {
                id_mobil:         Number(el('rwIdMobil').value),
                tanggal_servis:   el('rwTanggal').value,
                deskripsi_servis: el('rwDeskripsi').value,
                biaya_servis:     Number(el('rwBiaya').value),
                nama_bengkel:     el('rwBengkel').value
            };

            if (idRiwayat) {
                payload.id_riwayat_servis = idRiwayat;
            }
            var submitButton = el('btnSimpanRiwayat');
            submitButton.disabled = true;
            fetch(API + 'riwayat_servis.php', {
<<<<<<< HEAD
                method: idRiwayat ? 'PUT' : 'POST',
=======
                method: 'POST',
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
                .then(function (response) {
                    return response.json().then(function (res) {
<<<<<<< HEAD
                        if (!response.ok || !res.status) throw new Error(res.pesan || 'Riwayat servis gagal disimpan.');
                        showToast(res.pesan || (idRiwayat ? 'Riwayat servis berhasil diperbarui.' : 'Riwayat servis berhasil ditambahkan.'), 'success');
=======
                        if (!response.ok || !res.status) throw new Error(res.pesan || 'Gagal menambahkan riwayat servis.');
                        showToast(res.pesan || 'Riwayat servis berhasil ditambahkan.', 'success');
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
                        tutupModalRiwayat();
                        loadRiwayat();
                    });
                })
<<<<<<< HEAD
                .catch(function (error) { showToast(error.message || 'Koneksi gagal.', 'error'); })
                .finally(function () { submitButton.disabled = false; });
=======
                .catch(function (error) { showToast(error.message || 'Koneksi gagal.', 'error'); });
>>>>>>> 7d35f935d5ef7da60e55bde6573b275f6b2ab65f
        });
    }

    /* ============================================================
       TAMBAH MOBIL
       ============================================================ */
    var modalTambahMobil = el('modalTambahMobil');
    var formTambahMobil = el('formTambahMobil');

    function tutupTambahMobil() {
        if (modalTambahMobil) modalTambahMobil.classList.remove('is-open');
        if (formTambahMobil) formTambahMobil.reset();
        if (el('tambahMobilMessage')) el('tambahMobilMessage').textContent = '';
    }

    var btnTambahMobil = el('btnTambahMobil');
    if (btnTambahMobil) btnTambahMobil.addEventListener('click', function () {
        if (modalTambahMobil) modalTambahMobil.classList.add('is-open');
        if (formTambahMobil) formTambahMobil.elements.merek.focus();
    });

    [el('closeTambahMobil'), el('cancelTambahMobil')].forEach(function (button) {
        if (button) button.addEventListener('click', tutupTambahMobil);
    });
    if (modalTambahMobil) modalTambahMobil.addEventListener('click', function (event) {
        if (event.target === modalTambahMobil) tutupTambahMobil();
    });

    if (formTambahMobil) formTambahMobil.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!formTambahMobil.reportValidity()) return;

        var payload = {};
        Array.prototype.forEach.call(formTambahMobil.elements, function (field) {
            if (!field.name) return;
            if (field.type === 'number') {
                payload[field.name] = field.value === '' ? null : Number(field.value);
            } else {
                payload[field.name] = field.value.trim();
            }
        });
        var button = el('saveTambahMobil');
        var message = el('tambahMobilMessage');
        button.disabled = true;
        message.textContent = 'Menyimpan unit…';
        fetch(API + 'mobil.php', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Mobil gagal ditambahkan.');
                showToast(result.pesan || 'Mobil berhasil ditambahkan.', 'success');
                tutupTambahMobil();
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            message.textContent = error.message || 'Koneksi gagal.';
            showToast(error.message || 'Koneksi gagal.', 'error');
        }).finally(function () {
            button.disabled = false;
        });
    });

    /* ============================================================
       EDIT MOBIL
       ============================================================ */
    var modalEditMobil = el('modalEditMobil');
    var formEditMobil = el('formEditMobil');
    var editMobilMessage = el('editMobilMessage');

    function fieldVal(form, name) {
        return form.elements[name] ? form.elements[name].value : '';
    }

    function isiFieldEdit(name, value) {
        var field = formEditMobil && formEditMobil.elements[name];
        if (field) field.value = value === null || value === undefined ? '' : value;
    }

    function tutupEditMobil() {
        if (modalEditMobil) modalEditMobil.classList.remove('is-open');
        if (formEditMobil) formEditMobil.reset();
        if (editMobilMessage) editMobilMessage.textContent = '';
    }

    function editMobil(idMobil) {
        var mobil = daftarMobil.find(function (item) { return Number(item.id_mobil) === Number(idMobil); });
        if (!mobil || !formEditMobil || !modalEditMobil) {
            showToast('Data unit tidak ditemukan. Muat ulang daftar mobil.', 'error');
            return;
        }
        isiFieldEdit('id_mobil', mobil.id_mobil);
        ['harga', 'harga_kredit', 'discount_percent', 'discount_amount', 'promo_label', 'tahun_produksi', 'warna', 'jenis_transmisi', 'kilometer', 'kondisi', 'kategori', 'kapasitas_cc', 'tenaga_hp', 'torsi_nm', 'kapasitas_kursi', 'status'].forEach(function (key) { isiFieldEdit(key, mobil[key]); });
        var name = el('editMobilName');
        if (name) name.textContent = [mobil.merek, mobil.model, mobil.varian].filter(Boolean).join(' ');
        modalEditMobil.classList.add('is-open');
        var first = formEditMobil.elements.harga;
        if (first) first.focus();
    }

    var closeEditButtons = [el('closeEditMobil'), el('cancelEditMobil')];
    closeEditButtons.forEach(function (button) { if (button) button.addEventListener('click', tutupEditMobil); });
    if (modalEditMobil) modalEditMobil.addEventListener('click', function (event) { if (event.target === modalEditMobil) tutupEditMobil(); });

    if (formEditMobil) formEditMobil.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!formEditMobil.reportValidity()) return;
        var payload = { id_mobil: Number(fieldVal(formEditMobil, 'id_mobil')) };
        ['harga', 'harga_kredit', 'discount_percent', 'discount_amount', 'promo_label', 'tahun_produksi', 'warna', 'jenis_transmisi', 'kilometer', 'kondisi', 'kategori', 'kapasitas_cc', 'tenaga_hp', 'torsi_nm', 'kapasitas_kursi', 'status'].forEach(function (key) {
            var value = fieldVal(formEditMobil, key);
            payload[key] = value === '' ? null : (formEditMobil.elements[key].type === 'number' ? Number(value) : value);
        });
        var button = el('saveEditMobil');
        if (button) button.disabled = true;
        if (editMobilMessage) editMobilMessage.textContent = 'Menyimpan perubahan…';
        fetch(API + 'update_mobil.php', {
            method: 'PUT', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Unit gagal diperbarui.');
                showToast(result.pesan, 'success');
                tutupEditMobil();
                loadMobil();
                loadDashboard();
            });
        }).catch(function (error) {
            if (editMobilMessage) editMobilMessage.textContent = error.message || 'Koneksi gagal.';
        }).finally(function () { if (button) button.disabled = false; });
    });

    /* ============================================================
       PAGE LOADERS MAP
       ============================================================ */
    var pageLoaders = {
        dashboard:  loadDashboard,
        mobil:      loadMobil,
        transaksi:  loadTransaksi,
        pembayaran: loadPembayaran,
        riwayat:    loadRiwayat,
        pengguna:   loadVerifikasiKtp,
        inquiry:    loadInquiry,
        brosur:     loadBrochureRequests
    };

    /* ============================================================
       LOGOUT
       ============================================================ */
    function renderSidebarUser(user) {
        user = user || {};
        var name = String(user.nama_lengkap || user.username || 'Nama tidak tersedia');
        var username = el('sidebarUsername');
        var role = el('sidebarRole');
        var avatar = el('sidebarAvatar');
        if (username) username.textContent = name;
        if (role) role.textContent = String(user.role || 'admin').toLowerCase() === 'admin' ? 'Administrator' : (user.role || 'Pengguna');
        if (avatar) avatar.textContent = name.trim().split(/\s+/).slice(0, 2).map(function (part) {
            return part.charAt(0).toUpperCase();
        }).join('') || '—';
    }

    document.addEventListener('cariez:authenticated', function (event) {
        renderSidebarUser(event.detail);
    });
    document.addEventListener('cariez:auth-error', function (event) {
        var message = event.detail && event.detail.message || 'Data akun tidak dapat dimuat.';
        if (el('sidebarUsername')) el('sidebarUsername').textContent = message;
        if (el('sidebarRole')) el('sidebarRole').textContent = 'Sesi tidak tersedia';
        if (el('sidebarAvatar')) el('sidebarAvatar').textContent = '—';
    });
    if (window.cariezAuthenticatedUser) renderSidebarUser(window.cariezAuthenticatedUser);
    else if (document.documentElement.classList.contains('auth-error')) {
        var authError = document.getElementById('authGuardMessage');
        document.dispatchEvent(new CustomEvent('cariez:auth-error', {
            detail: { message: authError ? authError.textContent : 'Data akun tidak dapat dimuat.' }
        }));
    }

    /* ---- INIT ---- */
    navigate('dashboard');

}());
