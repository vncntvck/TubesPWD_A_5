(function () {
    'use strict';
    var api = new URL('../backend/api/', window.location.href).href;
    var carSelect = document.getElementById('creditCar');
    var dpField = document.getElementById('creditDp');
    var termField = document.getElementById('creditTerm');
    var rateField = document.getElementById('creditRate');
    var priceLabel = document.getElementById('creditPrice');
    var monthlyLabel = document.getElementById('creditMonthly');
    var note = document.getElementById('creditResultNote');
    var message = document.getElementById('creditMessage');
    var carLink = document.getElementById('creditCarLink');
    var cars = [];

    function rupiah(value) { return 'Rp ' + Math.round(value).toLocaleString('id-ID'); }
    function recalculate() {
        var car = cars.find(function (item) { return String(item.id_mobil) === carSelect.value; });
        if (!car) {
            priceLabel.textContent = '—'; monthlyLabel.textContent = '—';
            note.textContent = 'Pilih unit untuk menghitung estimasi.'; carLink.href = 'catalog.xhtml'; return;
        }
        var price = Number(car.harga);
        var dpPercent = Number(dpField.value);
        var term = Number(termField.value);
        var rate = Number(rateField.value);
        if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(dpPercent) || dpPercent < 10 || dpPercent > 90 || !Number.isFinite(rate) || rate < 0 || rate > 40 || !Number.isFinite(term) || term <= 0) {
            monthlyLabel.textContent = '—'; note.textContent = 'Periksa kembali data simulasi.'; return;
        }
        var principal = price * (1 - dpPercent / 100);
        var monthly = principal * (1 + rate / 100 * term / 12) / term;
        priceLabel.textContent = rupiah(price);
        monthlyLabel.textContent = rupiah(monthly);
        note.textContent = 'DP ' + rupiah(price * dpPercent / 100) + ' · ' + term + ' bulan · estimasi total kredit ' + rupiah(monthly * term);
        carLink.href = 'detail.xhtml?id=' + encodeURIComponent(car.id_mobil);
    }

    fetch(api + 'mobil.php', { cache: 'no-store' })
        .then(function (response) { if (!response.ok) throw new Error('Daftar unit gagal dimuat.'); return response.json(); })
        .then(function (result) {
            if (!result.status || !Array.isArray(result.data)) throw new Error(result.pesan || 'Daftar unit gagal dimuat.');
            cars = result.data;
            cars.forEach(function (car) {
                var option = document.createElement('option');
                option.value = car.id_mobil;
                option.textContent = [car.merek, car.model, car.varian].filter(Boolean).join(' ') + ' · ' + rupiah(Number(car.harga));
                carSelect.appendChild(option);
            });
            var requested = new URLSearchParams(window.location.search).get('car');
            if (requested && cars.some(function (car) { return String(car.id_mobil) === requested; })) carSelect.value = requested;
            message.textContent = cars.length ? 'Estimasi untuk perencanaan awal.' : 'Belum ada unit tersedia untuk simulasi.';
            recalculate();
        })
        .catch(function (error) { message.textContent = error.message || 'Katalog gagal dimuat.'; });

    [carSelect, dpField, termField, rateField].forEach(function (field) { field.addEventListener('input', recalculate); field.addEventListener('change', recalculate); });
}());
