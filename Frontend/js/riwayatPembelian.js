(function () {
    'use strict';
    function initializePurchaseHistoryPage() {
    var api = new URL('../backend/api/', window.location.href).href;
    var list = document.getElementById('historyList');
    var message = document.getElementById('historyMessage');
    var refresh = document.getElementById('refreshHistory');
    var search = document.getElementById('historySearch');
    var period = document.getElementById('historyPeriod');
    var statusButtons = document.querySelectorAll('[data-history-status]');
    var filterCounts = {
        all: document.getElementById('historyCountAll'),
        unpaid: document.getElementById('historyCountUnpaid'),
        paid: document.getElementById('historyCountPaid')
    };
    var summary = {
        total: document.getElementById('historyTotal'),
        totalDetail: document.getElementById('historyTotalDetail'),
        paid: document.getElementById('historyPaid'),
        paidDetail: document.getElementById('historyPaidDetail'),
        balance: document.getElementById('historyBalance'),
        balanceDetail: document.getElementById('historyBalanceDetail')
    };
    var transactions = [];
    var paymentsByOrder = Object.create(null);
    var installmentsByOrder = Object.create(null);
    var loadErrors = { payments: null, installments: null };
    var activeStatus = 'all';
    var historyLoadPending = false;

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
        var controller = new AbortController();
        var timeout = window.setTimeout(function () { controller.abort(); }, 15000);
        return Promise.resolve().then(function () {
            if (!window.AuthGuard || typeof window.AuthGuard.fetch !== 'function') {
                throw new Error('Status login belum siap. Muat ulang halaman.');
            }
            return window.AuthGuard.fetch(api + file + '?me=1', { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
        })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Data riwayat gagal dimuat.');
                    return result.data;
                });
            })
            .catch(function (error) {
                if (error.name === 'AbortError') throw new Error('Permintaan riwayat melewati batas waktu. Coba perbarui kembali.');
                throw error;
            })
            .finally(function () { window.clearTimeout(timeout); });
    }
    function labelStatus(status) {
        return element('span', 'history-status', status || 'Menunggu');
    }
    function orderPaymentSummary(transaction, paymentsByOrder) {
        var orderPayments = paymentsByOrder[String(transaction.id_transaksi)] || [];
        var terbayar = orderPayments.filter(function (payment) { return payment.status === 'Dikonfirmasi'; })
            .reduce(function (sum, payment) { return sum + Number(payment.jumlah_pembayaran || 0); }, 0);
        return {
            payments: orderPayments,
            pending: orderPayments.some(function (payment) { return payment.status === 'Menunggu'; }),
            remaining: loadErrors.payments
                ? null
                : Math.max(0, Number(transaction.total_harga || 0) - terbayar)
        };
    }
    function renderSummary(transactions, paymentsByOrder) {
        var lunas = 0;
        var belumLunas = 0;
        var sisaTotal = 0;
        transactions.forEach(function (transaction) {
            var paymentSummary = orderPaymentSummary(transaction, paymentsByOrder);
            if (paymentSummary.remaining <= 0) lunas += 1;
            else {
                belumLunas += 1;
                sisaTotal += paymentSummary.remaining;
            }
        });
        summary.total.textContent = transactions.length + ' mobil';
        summary.totalDetail.textContent = 'Semua ' + transactions.length + ' pesanan Anda';
        if (loadErrors.payments) {
            summary.paid.textContent = '—';
            summary.paidDetail.textContent = 'Data pembayaran tidak dapat dimuat.';
            summary.balance.textContent = '—';
            summary.balanceDetail.textContent = 'Sisa tagihan belum dapat dihitung.';
            return;
        }
        summary.paid.textContent = lunas + ' mobil';
        summary.paidDetail.textContent = 'Pembayaran selesai untuk ' + lunas + ' mobil';
        summary.balance.textContent = rupiah(sisaTotal);
        summary.balanceDetail.textContent = 'Dari ' + belumLunas + ' mobil belum lunas';
    }
    function transactionDate(value) {
        if (typeof value !== 'string' || !value.trim()) return null;
        var parsed = new Date(value.trim().replace(' ', 'T'));
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }
    function matchesSearchAndPeriod(transaction) {
        var query = search.value.trim().toLowerCase();
        if (query) {
            var orderId = String(transaction.id_transaksi);
            var orderNumber = 'crz-' + orderId.padStart(5, '0');
            var unit = [transaction.merek, transaction.model, transaction.varian].filter(Boolean).join(' ')
                || 'Unit #' + transaction.id_mobil;
            if ((unit + ' ' + orderId + ' ' + orderNumber).toLowerCase().indexOf(query) === -1) return false;
        }
        if (period.value === 'all') return true;
        var date = transactionDate(transaction.tanggal_transaksi);
        if (!date) return false;
        var now = new Date();
        if (period.value === 'year') return date.getFullYear() === now.getFullYear();
        var days = Number(period.value);
        return Number.isFinite(days) && date.getTime() >= now.getTime() - days * 24 * 60 * 60 * 1000;
    }
    function updateFilterCounts(baseTransactions) {
        var paid = 0;
        if (loadErrors.payments) {
            filterCounts.all.textContent = String(baseTransactions.length);
            filterCounts.paid.textContent = '—';
            filterCounts.unpaid.textContent = '—';
            return;
        }
        baseTransactions.forEach(function (transaction) {
            if (orderPaymentSummary(transaction, paymentsByOrder).remaining <= 0) paid += 1;
        });
        filterCounts.all.textContent = String(baseTransactions.length);
        filterCounts.paid.textContent = String(paid);
        filterCounts.unpaid.textContent = String(baseTransactions.length - paid);
    }
    function renderHistory(filteredTransactions) {
        list.textContent = '';
        if (!filteredTransactions.length) {
            var emptyMessage = transactions.length ? 'Tidak ada pesanan yang cocok dengan filter.' : 'Belum ada pesanan pada akun ini.';
            list.appendChild(element('div', 'history-empty', emptyMessage));
            message.textContent = (transactions.length ? '0 pesanan ditemukan.' : 'Riwayat berhasil dimuat.')
                + detailLoadMessage();
            return;
        }

        filteredTransactions.forEach(function (transaction) {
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
            var paymentSummary = orderPaymentSummary(transaction, paymentsByOrder);
            var sisa = paymentSummary.remaining;
            costs.appendChild(element('p', '', loadErrors.payments
                ? 'Status tagihan tidak dapat dihitung.'
                : (paymentSummary.pending ? 'Pembayaran menunggu verifikasi' : (sisa <= 0 ? 'Pembayaran: Lunas' : 'Sisa tagihan: ' + rupiah(sisa)))));
            card.appendChild(costs);

            var paymentSection = element('section', 'history-subsection');
            paymentSection.appendChild(element('h4', '', 'Pembayaran'));
            if (loadErrors.payments) paymentSection.appendChild(element('p', 'history-muted', 'Riwayat pembayaran sementara tidak dapat dimuat.'));
            else if (!paymentSummary.payments.length) paymentSection.appendChild(element('p', 'history-muted', 'Belum ada catatan pembayaran.'));
            else paymentSummary.payments.forEach(function (payment) {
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
            if (loadErrors.installments) installmentSection.appendChild(element('p', 'history-muted', 'Jadwal cicilan sementara tidak dapat dimuat.'));
            else if (!orderInstallments.length) installmentSection.appendChild(element('p', 'history-muted', 'Jadwal cicilan belum dibuat.'));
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
            if (sisa !== null && sisa > 0 && !paymentSummary.pending && transaction.status !== 'Dibatalkan') {
                var payLink = element('a', 'history-order-link', 'Bayar / lanjutkan pembayaran');
                payLink.href = 'pembayaran.xhtml?' + new URLSearchParams({ order: orderId, car: String(transaction.id_mobil) }).toString();
                card.appendChild(payLink);
            }
            list.appendChild(card);
        });
        message.textContent = filteredTransactions.length + ' pesanan ditemukan.' + detailLoadMessage();
    }
    function detailLoadMessage() {
        var failures = [];
        if (loadErrors.payments) failures.push('pembayaran');
        if (loadErrors.installments) failures.push('cicilan');
        return failures.length ? ' Data ' + failures.join(' dan ') + ' sementara tidak dapat dimuat.' : '';
    }
    function applyFilters() {
        var baseTransactions = transactions.filter(matchesSearchAndPeriod);
        updateFilterCounts(baseTransactions);
        var filteredTransactions = baseTransactions.filter(function (transaction) {
            if (loadErrors.payments) return activeStatus === 'all';
            var isPaid = orderPaymentSummary(transaction, paymentsByOrder).remaining <= 0;
            return activeStatus === 'all' || (activeStatus === 'paid' ? isPaid : !isPaid);
        });
        renderHistory(filteredTransactions);
    }
    function render(dataTransactions, payments, installments, errors) {
        transactions = dataTransactions;
        loadErrors = errors;
        statusButtons.forEach(function (button) {
            var status = button.getAttribute('data-history-status');
            button.disabled = !!loadErrors.payments && status !== 'all';
        });
        if (loadErrors.payments && activeStatus !== 'all') {
            activeStatus = 'all';
            statusButtons.forEach(function (button) {
                var active = button.getAttribute('data-history-status') === 'all';
                button.classList.toggle('is-active', active);
                button.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
        }
        paymentsByOrder = Object.create(null);
        installmentsByOrder = Object.create(null);
        payments.forEach(function (payment) { (paymentsByOrder[payment.id_transaksi] || (paymentsByOrder[payment.id_transaksi] = [])).push(payment); });
        installments.forEach(function (row) { (installmentsByOrder[row.id_transaksi] || (installmentsByOrder[row.id_transaksi] = [])).push(row); });
        renderSummary(transactions, paymentsByOrder);
        applyFilters();
    }
    function load() {
        if (historyLoadPending) return;
        historyLoadPending = true;
        message.textContent = 'Memuat riwayat…';
        summary.total.textContent = '—';
        summary.totalDetail.textContent = 'Memuat ringkasan…';
        summary.paid.textContent = '—';
        summary.paidDetail.textContent = 'Memuat ringkasan…';
        summary.balance.textContent = '—';
        summary.balanceDetail.textContent = 'Memuat ringkasan…';
        list.textContent = '';
        list.appendChild(element('div', 'history-empty', 'Memuat pesanan dan detail pembayaran…'));
        if (refresh) refresh.disabled = true;
        function optionalRequest(file) {
            return request(file).then(function (data) {
                return { data: data, error: null };
            }).catch(function (error) {
                return { data: [], error: error.message || 'Data gagal dimuat.' };
            });
        }
        Promise.all([
            request('transaksi.php'),
            optionalRequest('pembayaran.php'),
            optionalRequest('cicilan.php')
        ])
            .then(function (results) {
                render(results[0], results[1].data, results[2].data, {
                    payments: results[1].error,
                    installments: results[2].error
                });
            })
            .catch(function (error) {
                summary.totalDetail.textContent = 'Ringkasan tidak dapat dimuat.';
                summary.paidDetail.textContent = 'Ringkasan tidak dapat dimuat.';
                summary.balanceDetail.textContent = 'Ringkasan tidak dapat dimuat.';
                if (message) message.textContent = error.message || 'Riwayat gagal dimuat. Silakan coba lagi.';
                list.textContent = '';
                list.appendChild(element('div', 'history-empty history-empty--error',
                    error.message || 'Riwayat gagal dimuat. Periksa koneksi lalu coba lagi.'));
            })
            .finally(function () {
                historyLoadPending = false;
                if (refresh) refresh.disabled = false;
            });
    }
    statusButtons.forEach(function (button) {
        button.addEventListener('click', function () {
            activeStatus = button.getAttribute('data-history-status');
            statusButtons.forEach(function (item) {
                var active = item === button;
                item.classList.toggle('is-active', active);
                item.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            applyFilters();
        });
    });
    search.addEventListener('input', applyFilters);
    period.addEventListener('change', applyFilters);
    if (refresh) refresh.addEventListener('click', load);
    function showAuthError(event) {
        var errorMessage = event.detail && event.detail.message || 'Sesi gagal diperiksa. Silakan muat ulang.';
        summary.totalDetail.textContent = 'Ringkasan tidak dapat dimuat.';
        summary.paidDetail.textContent = 'Ringkasan tidak dapat dimuat.';
        summary.balanceDetail.textContent = 'Ringkasan tidak dapat dimuat.';
        message.textContent = errorMessage;
        list.textContent = '';
        list.appendChild(element('div', 'history-empty history-empty--error', errorMessage));
    }
    document.addEventListener('cariez:authenticated', load, { once: true });
    document.addEventListener('cariez:auth-error', showAuthError, { once: true });
    function refreshWhenVisible() {
        if (document.visibilityState === 'visible' && document.documentElement.classList.contains('auth-ready')) load();
    }
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.setInterval(refreshWhenVisible, 30000);
    if (document.documentElement.classList.contains('auth-ready')) load();
    else if (document.documentElement.classList.contains('auth-error')) showAuthError({ detail: {} });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializePurchaseHistoryPage, { once: true });
    } else {
        initializePurchaseHistoryPage();
    }
}());
