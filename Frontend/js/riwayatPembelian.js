(function () {
    'use strict';
    var api = new URL('../backend/api/', window.location.href).href;
    var list = document.getElementById('historyList');
    var message = document.getElementById('historyMessage');
    var refresh = document.getElementById('refreshHistory');

    function element(tag, className, text) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
    }
    function rupiah(value) {
        var amount = Number(value);
        return Number.isFinite(amount) ? 'Rp ' + amount.toLocaleString('id-ID') : '—';
    }
    function request(file) {
        return window.AuthGuard.fetch(api + file, { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Data riwayat gagal dimuat.');
                    return result.data;
                });
            });
    }
    function labelStatus(status) {
        return element('span', 'history-status', status || 'Menunggu');
    }
    function render(transactions, payments, installments) {
        list.textContent = '';
        if (!transactions.length) {
            list.appendChild(element('div', 'history-empty', 'Belum ada pesanan pada akun ini.'));
            message.textContent = 'Riwayat berhasil dimuat.';
            return;
        }
        var paymentsByOrder = Object.create(null);
        var installmentsByOrder = Object.create(null);
        payments.forEach(function (payment) { (paymentsByOrder[payment.id_transaksi] || (paymentsByOrder[payment.id_transaksi] = [])).push(payment); });
        installments.forEach(function (row) { (installmentsByOrder[row.id_transaksi] || (installmentsByOrder[row.id_transaksi] = [])).push(row); });

        transactions.forEach(function (transaction) {
            var orderId = String(transaction.id_transaksi);
            var card = element('article', 'history-card');
            var top = element('div', 'history-card__top');
            var unit = [transaction.merek, transaction.model, transaction.varian].filter(Boolean).join(' ') || 'Unit #' + transaction.id_mobil;
            var title = element('div', 'history-card__title');
            title.appendChild(element('h3', '', unit));
            title.appendChild(element('p', '', 'Pesanan CRZ-' + orderId.padStart(5, '0') + ' · ' + (transaction.tanggal_transaksi || 'Tanggal tidak tersedia')));
            top.appendChild(title);
            top.appendChild(labelStatus(transaction.status));
            card.appendChild(top);

            var costs = element('div', 'history-card__costs');
            costs.appendChild(element('p', '', 'Total pesanan: ' + rupiah(transaction.total_harga)));
            costs.appendChild(element('p', '', 'Uang muka: ' + rupiah(transaction.uang_muka)));
            var orderPayments = paymentsByOrder[orderId] || [];
            var terbayar = orderPayments.filter(function (payment) { return payment.status === 'Dikonfirmasi'; })
                .reduce(function (sum, payment) { return sum + Number(payment.jumlah_pembayaran || 0); }, 0);
            var menunggu = orderPayments.some(function (payment) { return payment.status === 'Menunggu'; });
            var sisa = Math.max(0, Number(transaction.total_harga || 0) - terbayar);
            costs.appendChild(element('p', '', menunggu ? 'Pembayaran menunggu verifikasi' : (sisa <= 0 ? 'Pembayaran: Lunas' : 'Sisa tagihan: ' + rupiah(sisa))));
            card.appendChild(costs);

            var paymentSection = element('section', 'history-subsection');
            paymentSection.appendChild(element('h4', '', 'Pembayaran'));
            if (!orderPayments.length) paymentSection.appendChild(element('p', 'history-muted', 'Belum ada catatan pembayaran.'));
            else orderPayments.forEach(function (payment) {
                var row = element('div', 'history-row');
                row.appendChild(element('span', '', rupiah(payment.jumlah_pembayaran) + ' · ' + (payment.metode_pembayaran || 'Metode belum diisi')));
                row.appendChild(labelStatus(payment.status));
                var proof = typeof payment.bukti_pembayaran === 'string' ? payment.bukti_pembayaran : '';
                if (/^lihat_berkas\.php\?jenis=bukti&id=\d+$/.test(proof)) {
                    var proofLink = element('a', 'history-order-link', 'Lihat bukti');
                    proofLink.href = api + proof;
                    row.appendChild(proofLink);
                }
                paymentSection.appendChild(row);
            });
            card.appendChild(paymentSection);

            var installmentSection = element('section', 'history-subsection');
            installmentSection.appendChild(element('h4', '', 'Cicilan'));
            var orderInstallments = installmentsByOrder[orderId] || [];
            if (!orderInstallments.length) installmentSection.appendChild(element('p', 'history-muted', 'Jadwal cicilan belum dibuat.'));
            else {
                var first = orderInstallments[0];
                installmentSection.appendChild(element('p', 'history-muted', 'Tenor ' + first.tenor_bulan + ' bulan · ' + rupiah(first.cicilan_per_bulan) + ' per bulan · ' + (first.status_cicilan || 'Berjalan')));
                var table = element('div', 'history-installments');
                orderInstallments.forEach(function (installment) {
                    if (installment.id_angsuran === null) return;
                    var row = element('div', 'history-row');
                    row.appendChild(element('span', '', 'Angsuran ' + installment.angsuran_ke + ' · ' + (installment.jatuh_tempo || '—') + ' · ' + rupiah(installment.jumlah)));
                    row.appendChild(labelStatus(installment.status_angsuran));
                    table.appendChild(row);
                });
                installmentSection.appendChild(table);
            }
            card.appendChild(installmentSection);
            var link = element('a', 'history-order-link', 'Lihat ringkasan pesanan');
            link.href = 'ringkasanPembayaran.xhtml?' + new URLSearchParams({ order: orderId, car: String(transaction.id_mobil) }).toString();
            card.appendChild(link);
            if (sisa > 0 && !menunggu && transaction.status !== 'Dibatalkan') {
                var payLink = element('a', 'history-order-link', 'Bayar / lanjutkan pembayaran');
                payLink.href = 'pembayaran.xhtml?' + new URLSearchParams({ order: orderId, car: String(transaction.id_mobil) }).toString();
                card.appendChild(payLink);
            }
            list.appendChild(card);
        });
        message.textContent = transactions.length + ' pesanan ditemukan.';
    }
    function load() {
        message.textContent = 'Memuat riwayat…';
        if (refresh) refresh.disabled = true;
        Promise.all([request('transaksi.php'), request('pembayaran.php'), request('cicilan.php')])
            .then(function (data) { render(data[0], data[1], data[2]); })
            .catch(function (error) { if (message) message.textContent = error.message || 'Riwayat gagal dimuat. Silakan coba lagi.'; })
            .finally(function () { if (refresh) refresh.disabled = false; });
    }
    if (refresh) refresh.addEventListener('click', load);
    var logout = document.getElementById('userLogoutLink');
    if (logout) logout.addEventListener('click', function (event) { event.preventDefault(); window.AuthGuard.logout(); });
    document.addEventListener('cariez:authenticated', load, { once: true });
    if (document.documentElement.classList.contains('auth-ready')) load();
}());
