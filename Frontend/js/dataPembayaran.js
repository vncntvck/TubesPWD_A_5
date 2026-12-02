/* ================================================================
   CARIEZ — dataPembayaran.js
   Menyambungkan form data pemesan ke backend transaksi API.
   ================================================================ */
function initializeOrdererDataPage() {
    var saveButton    = document.getElementById('saveDataButton');
    var formStatus    = document.getElementById('formStatus');
    var requiredFields = document.querySelectorAll('.data-card [required]');

    if (!saveButton || !formStatus) return;

    var apiBase = new URL('../backend/api/', window.location.href).href;
    var params = new URLSearchParams(window.location.search);
    var carParam = params.get('car') || '';
    var carId = /^\d+$/.test(carParam) ? parseInt(carParam, 10) : 0;
    var orderUnit = window.orderUnit;

    if (!carId || !orderUnit || orderUnit.id !== carId) {
        window.location.replace('catalog.xhtml');
        return;
    }

    window.AuthGuard.fetch(apiBase + 'profile.php', { credentials: 'same-origin', cache: 'no-store' })
        .then(function (response) {
            if (!response.ok) throw new Error('Profil gagal dimuat otomatis.');
            return response.json();
        })
        .then(function (result) {
            if (!result || !result.status || !result.data) {
                throw new Error(result && result.pesan ? result.pesan : 'Profil gagal dimuat otomatis.');
            }
            var defaults = {
                fullName: result.data.nama_lengkap,
                email: result.data.email,
                whatsapp: result.data.no_hp,
                streetAddress: result.data.alamat
            };
            Object.keys(defaults).forEach(function (id) {
                var field = document.getElementById(id);
                if (field && !field.value.trim() && defaults[id]) field.value = defaults[id];
            });
        })
        .catch(function () {
            formStatus.textContent = 'Profil tidak dapat dimuat otomatis. Silakan lengkapi data secara manual.';
            formStatus.style.color = '#8b4b12';
        });

    saveButton.addEventListener('click', function () {
        /* 1. Validasi semua field wajib */
        for (var i = 0; i < requiredFields.length; i++) {
            if (!requiredFields[i].checkValidity()) {
                requiredFields[i].reportValidity();
                return;
            }
        }

        /* 2. Kumpulkan data form */
        var fullName    = (document.getElementById('fullName')    || {}).value || '';
        var nik         = (document.getElementById('nik')         || {}).value || '';
        var ktpFile     = document.getElementById('ktpFile');
        var whatsapp    = (document.getElementById('whatsapp')    || {}).value || '';
        var email       = (document.getElementById('email')       || {}).value || '';
        var birthDate   = (document.getElementById('birthDate')   || {}).value || '';
        var marital     = (document.getElementById('maritalStatus')|| {}).value || '';
        var street      = (document.getElementById('streetAddress')|| {}).value || '';
        var province    = (document.getElementById('province')    || {}).value || '';
        var city        = (document.getElementById('city')        || {}).value || '';
        var district    = (document.getElementById('district')    || {}).value || '';
        var postal      = (document.getElementById('postalCode')  || {}).value || '';
        var occupation  = (document.getElementById('occupation')  || {}).value || '';
        var company     = (document.getElementById('company')     || {}).value || '';
        var income      = (document.getElementById('monthlyIncome')|| {}).value || '';
        var duration    = (document.getElementById('employmentDuration')|| {}).value || '';

        /* Gunakan hanya unit yang sudah dimuat dari ID pada URL. */
        var unit = orderUnit.data;
        if (!unit || String(unit.id_mobil) !== String(carId) ||
            !Number.isFinite(orderUnit.totalHarga) || !Number.isFinite(orderUnit.uangMuka)) {
            formStatus.textContent = 'Data unit belum berhasil diverifikasi. Muat ulang halaman.';
            formStatus.style.color = '#ef4444';
            return;
        }

        var idMobil     = carId;
        var metodeBayar = sessionStorage.getItem('metode_pembayaran') || 'Virtual Account';
        var totalHarga  = orderUnit.totalHarga;
        var uangMuka    = orderUnit.uangMuka;

        if (idMobil <= 0 || !ktpFile || !ktpFile.files || !ktpFile.files[0]) {
            formStatus.textContent = 'Data kendaraan atau file KTP belum tersedia.';
            formStatus.style.color = '#ef4444';
            return;
        }

        saveButton.disabled = true;
        formStatus.textContent = 'Mengunggah KTP dan menyimpan data...';
        formStatus.style.color = '';

        var alamat = street + ', ' + district + ', ' + city + ', ' + province + ' ' + postal;
        var payload = {
            id_mobil:          idMobil,
            nama_mobil:        [unit.merek, unit.model, unit.varian].filter(Boolean).join(' '),
            harga_unit:        Number(unit.harga),
            metode_pembayaran: metodeBayar,
            total_harga:       totalHarga,
            uang_muka:         uangMuka,
            status:            'Menunggu',
            catatan_pemesan:   JSON.stringify({
                whatsapp: whatsapp, email: email,
                birthDate: birthDate, marital: marital,
                alamat: alamat,
                occupation: occupation, company: company, income: income, duration: duration
            })
        };

        var dataPesanan = new FormData();
        dataPesanan.append('data', JSON.stringify(payload));
        dataPesanan.append('nama_lengkap', fullName);
        dataPesanan.append('nomor_ktp', nik);
        dataPesanan.append('alamat', alamat);
        dataPesanan.append('bukti_ktp', ktpFile.files[0]);

        fetch(apiBase + 'transaksi.php', {
            method: 'POST',
            credentials: 'same-origin',
            body: dataPesanan
        })
            .then(function (response) {
                return response.json().then(function (res) {
                    if (!response.ok || !res.status) {
                        throw new Error(res.pesan || 'Pesanan dan dokumen gagal disimpan.');
                    }
                    sessionStorage.setItem('id_transaksi', res.data.id_transaksi);
                    sessionStorage.setItem('id_mobil', String(idMobil));
                    formStatus.textContent = 'KTP dan data berhasil disimpan. Mengalihkan ke ringkasan pesanan...';
                    formStatus.style.color = '#22c55e';
                    setTimeout(function () {
                        var query = new URLSearchParams({
                            order: String(res.data.id_transaksi),
                            car: String(idMobil)
                        });
                        window.location.assign('ringkasanPembayaran.xhtml?' + query.toString());
                    }, 1200);
                });
            })
            .catch(function (error) {
                formStatus.textContent = error.message || 'Pesanan gagal disimpan.';
                formStatus.style.color = '#ef4444';
                saveButton.disabled = false;
            });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeOrdererDataPage);
} else {
    initializeOrdererDataPage();
}
