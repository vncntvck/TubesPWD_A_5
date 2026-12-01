/* ================================================================
   CARIEZ — pembayaran.js
   Menyambungkan halaman pembayaran ke session storage dan flow.
   ================================================================ */
function initializePaymentPage() {
    var menuToggle = document.getElementById('menuToggle');
    var navMenu    = document.getElementById('navMenu');

    if (menuToggle && navMenu) {
        menuToggle.setAttribute('aria-expanded', 'false');
        menuToggle.setAttribute('aria-controls', 'navMenu');

        menuToggle.addEventListener('click', function () {
            var isOpen = navMenu.classList.toggle('buka');
            menuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        });

        var menuLinks = navMenu.querySelectorAll('a');
        for (var i = 0; i < menuLinks.length; i++) {
            menuLinks[i].addEventListener('click', function () {
                navMenu.classList.remove('buka');
                menuToggle.setAttribute('aria-expanded', 'false');
            });
        }
    }

    /* ---- Metode Pembayaran ---- */
    var paymentOptions = document.querySelectorAll('input[name="method"]');
    var summaryMethod  = document.getElementById('sumMethod');
    var paymentMethodLabels = {
        va:       'Virtual Account',
        transfer: 'Transfer Bank',
        qris:     'QRIS Instan'
    };

    function updateSelectedMethod(option) {
        var methodLabel = paymentMethodLabels[option.value];
        if (!summaryMethod || !methodLabel) return;
        summaryMethod.textContent = methodLabel;

        for (var j = 0; j < paymentOptions.length; j++) {
            paymentOptions[j].parentNode.classList.toggle('is-active', paymentOptions[j].checked);
        }

        /* Simpan metode ke session */
        sessionStorage.setItem('metode_pembayaran', methodLabel);
    }

    for (var k = 0; k < paymentOptions.length; k++) {
        paymentOptions[k].addEventListener('change', function () {
            updateSelectedMethod(this);
        });
    }

    var initialOption = document.querySelector('input[name="method"]:checked');
    if (initialOption) updateSelectedMethod(initialOption);

    var params = new URLSearchParams(window.location.search);
    var idOrder = params.get('order') || '';
    var idCar = params.get('car') || '';
    var paymentForm = document.getElementById('paymentSubmitForm');
    var paymentMessage = document.getElementById('paymentSubmitMessage');
    var paymentDue = document.getElementById('paymentDueMessage');
    var amountField = document.getElementById('paymentAmount');
    var proofField = document.getElementById('paymentProof');
    var submitPayment = document.getElementById('submitPayment');
    var paymentRecords = document.getElementById('paymentRecords');
    var api = new URL('../backend/api/', window.location.href).href;
    var remaining = 0;
    var paymentPending = false;

    function rupiah(value) {
        var number = Number(value);
        return Number.isFinite(number) ? 'Rp ' + number.toLocaleString('id-ID') : '—';
    }
    function jsonRequest(url) {
        return window.AuthGuard.fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then(function (response) {
            return response.json().then(function (result) {
                if (!response.ok || !result.status) throw new Error(result.pesan || 'Data pembayaran gagal dimuat.');
                return result.data;
            });
        });
    }
    function showPayments(rows) {
        if (!paymentRecords) return;
        paymentRecords.textContent = '';
        rows.filter(function (row) { return String(row.id_transaksi) === idOrder; }).forEach(function (row) {
            var item = document.createElement('p');
            item.textContent = rupiah(row.jumlah_pembayaran) + ' · ' + row.metode_pembayaran + ' · Status: ' + row.status;
            paymentRecords.appendChild(item);
            var proof = typeof row.bukti_pembayaran === 'string' ? row.bukti_pembayaran : '';
            if (/^lihat_berkas\.php\?jenis=bukti&id=\d+$/.test(proof)) {
                var link = document.createElement('a');
                link.href = api + proof;
                link.textContent = 'Lihat bukti pembayaran';
                link.rel = 'noopener';
                paymentRecords.appendChild(link);
            }
        });
    }
    function loadPaymentContext() {
        if (!/^\d+$/.test(idOrder) || !/^\d+$/.test(idCar) || Number(idOrder) < 1 || Number(idCar) < 1) return;
        if (paymentForm) paymentForm.hidden = false;
        Promise.all([jsonRequest(api + 'transaksi.php?id=' + encodeURIComponent(idOrder)), jsonRequest(api + 'pembayaran.php')])
            .then(function (result) {
                var transaction = result[0];
                var rows = Array.isArray(result[1]) ? result[1] : [];
                if (!transaction || String(transaction.id_mobil) !== idCar) throw new Error('Transaksi tidak cocok dengan unit yang dipilih.');
                var related = rows.filter(function (row) { return String(row.id_transaksi) === idOrder; });
                var counted = related.filter(function (row) { return row.status === 'Menunggu' || row.status === 'Dikonfirmasi'; })
                    .reduce(function (sum, row) { return sum + Number(row.jumlah_pembayaran || 0); }, 0);
                remaining = Math.max(0, Number(transaction.total_harga) - counted);
                paymentPending = related.some(function (row) { return row.status === 'Menunggu'; });
                if (paymentDue) paymentDue.textContent = 'Sisa tagihan: ' + rupiah(remaining) + ' · Total pesanan: ' + rupiah(transaction.total_harga);
                if (amountField) {
                    amountField.max = String(remaining);
                    amountField.value = String(Math.min(remaining, related.length ? remaining : Number(transaction.uang_muka || remaining)));
                    amountField.disabled = paymentPending || remaining <= 0;
                }
                if (proofField) proofField.disabled = paymentPending || remaining <= 0;
                if (submitPayment) submitPayment.disabled = paymentPending || remaining <= 0;
                if (paymentMessage) paymentMessage.textContent = paymentPending ? 'Pembayaran sebelumnya sedang menunggu verifikasi.' : (remaining <= 0 ? 'Tagihan telah lunas dan terkonfirmasi.' : 'Pilih metode, masukkan nominal, lalu lampirkan bukti transfer.');
                showPayments(related);
                var bookingFee = document.getElementById('orderBookingFee');
                if (bookingFee) bookingFee.textContent = rupiah(remaining);
            })
            .catch(function (error) {
                if (paymentMessage) paymentMessage.textContent = error.message || 'Data pembayaran gagal dimuat.';
                if (submitPayment) submitPayment.disabled = true;
            });
    }
    loadPaymentContext();

    if (paymentForm) paymentForm.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!paymentForm.reportValidity() || paymentPending || !remaining) return;
        var amount = Number(amountField.value);
        if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
            if (paymentMessage) paymentMessage.textContent = 'Nominal harus lebih besar dari nol dan tidak melebihi sisa tagihan.';
            amountField.focus();
            return;
        }
        var selected = document.querySelector('input[name="method"]:checked');
        var labels = { va: 'Virtual Account', transfer: 'Transfer Bank', qris: 'QRIS Instan' };
        var data = new FormData();
        data.append('id_transaksi', idOrder);
        data.append('jumlah_pembayaran', String(amount));
        data.append('metode_pembayaran', labels[selected ? selected.value : 'va'] || 'Virtual Account');
        data.append('file_bukti', proofField.files[0]);
        submitPayment.disabled = true;
        paymentMessage.textContent = 'Menyimpan pembayaran dan bukti…';
        window.AuthGuard.fetch(api + 'pembayaran.php', { method: 'POST', credentials: 'same-origin', body: data })
            .then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status) throw new Error(result.pesan || 'Pembayaran gagal disimpan.');
                    paymentMessage.textContent = result.pesan || 'Pembayaran terkirim untuk verifikasi.';
                    return loadPaymentContext();
                });
            })
            .catch(function (error) {
                paymentMessage.textContent = error.message || 'Pembayaran gagal disimpan.';
                submitPayment.disabled = false;
            });
    });

}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePaymentPage);
} else {
    initializePaymentPage();
}
