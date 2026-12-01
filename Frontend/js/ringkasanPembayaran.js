/* ================================================================
   CARIEZ — ringkasanPembayaran.js
   Loads the exact vehicle and transaction passed in the order URL.
   ================================================================ */
function initializeOrderHistoryPage() {
    var refreshButton = document.getElementById('refreshOrder');
    var finishButton = document.getElementById('finishOrder');
    var lastUpdated = document.getElementById('lastUpdated');
    var orderMessage = document.getElementById('orderMessage');
    var params = new URLSearchParams(window.location.search);
    var orderParam = params.get('order') || '';
    var carParam = params.get('car') || '';
    var idTransaksi = /^\d+$/.test(orderParam) ? parseInt(orderParam, 10) : 0;
    var idMobil = /^\d+$/.test(carParam) ? parseInt(carParam, 10) : 0;
    var apiBase = new URL('../backend/api/', window.location.href).href;

    if (!idTransaksi || !idMobil) {
        window.location.replace('catalog.xhtml');
        return;
    }

    sessionStorage.setItem('id_transaksi', String(idTransaksi));
    sessionStorage.setItem('id_mobil', String(idMobil));

    function formatRupiah(value) {
        var amount = Number(value);
        return Number.isFinite(amount) ? 'Rp ' + amount.toLocaleString('id-ID') : 'Belum tersedia';
    }

    function setText(id, value) {
        var element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function formatSpec(value, unit) {
        if (value === null || value === undefined || String(value).trim() === '') {
            return 'Belum tersedia';
        }
        var number = Number(value);
        return (Number.isFinite(number) ? number.toLocaleString('id-ID') : value) + unit;
    }

    function setImage(vehicle) {
        var image = document.getElementById('orderCarImage');
        if (!image) return;
        var path = typeof vehicle.foto_utama === 'string'
            ? vehicle.foto_utama.replace(/\\/g, '/')
            : '';
        if (!path || path.indexOf('..') !== -1 || /^(?:[a-z]+:|\/)/i.test(path)) {
            path = 'Img/unit-belum-tersedia.svg';
        }
        image.alt = [vehicle.merek, vehicle.model].filter(Boolean).join(' ');
        image.onerror = function () {
            image.onerror = null;
            image.src = 'Img/unit-belum-tersedia.svg';
        };
        image.src = path;
    }

    function updateSummary(transaction, vehicle) {
        if (String(transaction.id_mobil) !== String(idMobil) ||
            String(vehicle.id_mobil) !== String(idMobil)) {
            window.location.replace('catalog.xhtml');
            return false;
        }

        var nama = [vehicle.merek, vehicle.model, vehicle.varian].filter(Boolean).join(' ');
        var subtotal = Number(transaction.total_harga);
        // total_harga is stored as a snapshot at order creation: OTR + fixed admin fee.
        // Use it so later admin price edits do not rewrite an existing transaction summary.
        var biayaAdmin = 2500000;
        var hargaOtr = subtotal - biayaAdmin;
        var uangMuka = Number(transaction.uang_muka);
        if (!Number.isFinite(subtotal) || hargaOtr < 0 || !Number.isFinite(uangMuka)) {
            throw new Error('Ringkasan biaya pesanan tidak valid.');
        }

        setText('orderCarName', nama || 'Mobil #' + idMobil);
        setText('orderCarSubtitle', [vehicle.varian, vehicle.jenis_transmisi].filter(Boolean).join(' · ') || 'Informasi varian belum tersedia');
        setText('orderCarEngine', formatSpec(vehicle.kapasitas_mesin, ' cc'));
        setText('orderCarPower', formatSpec(vehicle.tenaga, ' HP'));
        setText('orderCarTorque', formatSpec(vehicle.torsi, ' Nm'));
        setText('orderOtr', formatRupiah(hargaOtr));
        setText('orderAdmin', formatRupiah(biayaAdmin));
        setText('orderSubtotal', formatRupiah(subtotal));
        setText('orderDownPayment', formatRupiah(uangMuka));
        setText('orderReference', 'PESANAN AKTIF · CRZ-' + String(idTransaksi).padStart(5, '0'));
        setText('orderSummaryName', nama || 'Mobil #' + idMobil);
        setText('lastUpdated', 'Status: ' + (transaction.status || 'Menunggu'));

        var statusElement = document.getElementById('orderStatusBadge');
        var status = transaction.status || 'Menunggu';
        if (statusElement) {
            statusElement.textContent = status;
            statusElement.className = 'order-status order-status--' + status.toLowerCase().replace(/[^a-z]+/g, '-');
        }
        if (finishButton) finishButton.hidden = status !== 'Diproses';

        var methodElement = document.querySelector('.order-contact__box strong');
        if (methodElement && transaction.metode_pembayaran) {
            methodElement.textContent = transaction.metode_pembayaran;
        }

        setImage(vehicle);
        var paymentLink = document.getElementById('orderPaymentLink');
        var paymentUrl = 'pembayaran.xhtml?' + new URLSearchParams({ order: String(idTransaksi), car: String(idMobil) }).toString();
        if (paymentLink) paymentLink.href = paymentUrl;
        var paymentDocument = document.getElementById('orderPaymentDocument');
        if (paymentDocument) paymentDocument.href = paymentUrl;
        document.querySelectorAll('[data-order-car-link="data"]').forEach(function (link) {
            link.href = 'data_pembayaran.xhtml?car=' + encodeURIComponent(idMobil);
        });
        return true;
    }

    function muatTransaksi() {
        if (lastUpdated) lastUpdated.textContent = 'Memuat status pesanan...';

        return fetch(apiBase + 'transaksi.php?id=' + encodeURIComponent(idTransaksi))
            .then(function (response) {
                if (!response.ok) throw new Error('Data pesanan gagal dimuat.');
                return response.json();
            })
            .then(function (result) {
                if (!result.status || !result.data) throw new Error('Pesanan tidak ditemukan.');
                return fetch(apiBase + 'detail_mobil.php?id=' + encodeURIComponent(idMobil))
                    .then(function (response) {
                        if (!response.ok) throw new Error('Data unit gagal dimuat.');
                        return response.json();
                    })
                    .then(function (vehicleResult) {
                        if (!vehicleResult.status || !vehicleResult.data) {
                            throw new Error('Unit pesanan tidak ditemukan.');
                        }
                        updateSummary(result.data, vehicleResult.data);
                        muatStatusPembayaran(Number(result.data.total_harga));
                    });
            })
            .catch(function (error) {
                if (lastUpdated) lastUpdated.textContent = error.message || 'Gagal memuat status pesanan.';
            });
    }

    function muatStatusPembayaran(total) {
        var target = document.getElementById('paymentVerificationStatus');
        if (!target) return;
        var fetcher = window.AuthGuard && window.AuthGuard.fetch ? window.AuthGuard.fetch.bind(window.AuthGuard) : fetch;
        fetcher(apiBase + 'pembayaran.php', { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Status pembayaran gagal dimuat.');
                    var payments = result.data.filter(function (item) { return String(item.id_transaksi) === String(idTransaksi); });
                    var confirmed = payments.filter(function (item) { return item.status === 'Dikonfirmasi'; })
                        .reduce(function (sum, item) { return sum + Number(item.jumlah_pembayaran || 0); }, 0);
                    var pending = payments.some(function (item) { return item.status === 'Menunggu'; });
                    var remaining = Math.max(0, total - confirmed);
                    target.textContent = pending
                        ? 'Pembayaran menunggu verifikasi admin.'
                        : (remaining <= 0 ? 'Pembayaran lunas dan terverifikasi.' : 'Pembayaran terverifikasi: ' + formatRupiah(confirmed) + ' · Sisa tagihan: ' + formatRupiah(remaining));
                });
            })
            .catch(function (error) { target.textContent = error.message || 'Status verifikasi pembayaran belum tersedia.'; });
    }

    muatTransaksi();

    if (refreshButton) {
        refreshButton.addEventListener('click', muatTransaksi);
    }

    if (finishButton) {
        finishButton.addEventListener('click', function () {
            finishButton.disabled = true;
            fetch(apiBase + 'transaksi.php', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id_transaksi: idTransaksi, status: 'Selesai' })
            })
                .then(function (response) {
                    return response.json().then(function (result) {
                        if (!response.ok || !result.status) {
                            throw new Error(result.pesan || 'Gagal memperbarui status pesanan.');
                        }
                        sessionStorage.setItem('id_transaksi', String(idTransaksi));
                        sessionStorage.setItem('id_mobil', String(idMobil));
                        var query = new URLSearchParams({
                            order: String(idTransaksi),
                            car: String(idMobil)
                        });
                        window.location.assign('selesaiTransaksi.xhtml?' + query.toString());
                    });
                })
                .catch(function (error) {
                    if (orderMessage) orderMessage.textContent = error.message || 'Tidak dapat terhubung ke server.';
                })
                .finally(function () { finishButton.disabled = false; });
        });
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeOrderHistoryPage);
} else {
    initializeOrderHistoryPage();
}
