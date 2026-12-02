(function () {
    'use strict';
    var form = document.getElementById('passwordForm');
    var message = document.getElementById('passwordMessage');
    if (!form) return;
    var submitButton = form.querySelector('[type="submit"]');
    var profileReady = false;

    function fillProfile(profile) {
        if (!profile) return;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) {
            if (form.elements[key]) form.elements[key].value = profile[key] || '';
        });
        profileReady = true;
        if (submitButton) submitButton.disabled = false;
        if (message && message.classList.contains('is-load-error')) {
            message.textContent = '';
            message.className = 'security-status';
        }
    }

    if (submitButton) submitButton.disabled = true;
    form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!form.reportValidity()) return;
        if (!profileReady) {
            message.textContent = 'Data akun belum tersedia. Muat ulang halaman sebelum mengubah password.';
            message.className = 'form-message is-error';
            return;
        }
        var current = form.elements.password_lama.value;
        var next = form.elements.password_baru.value;
        var confirm = form.elements.password_konfirmasi.value;
        if (next !== confirm) { message.textContent = 'Konfirmasi password baru tidak cocok.'; message.className = 'form-message is-error'; form.elements.password_konfirmasi.focus(); return; }
        var button = form.querySelector('[type="submit"]');
        button.disabled = true;
        message.textContent = 'Menyimpan password…';
        message.className = 'form-message';
        window.AuthGuard.fetch(api, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nama_lengkap: form.elements.nama_lengkap.value, email: form.elements.email.value, no_hp: form.elements.no_hp.value, alamat: form.elements.alamat.value, password_lama: current, password_baru: next }) })
            .then(function (response) { return response.json().then(function (result) { if (!response.ok || !result.status) throw new Error(result.pesan || 'Password gagal diperbarui.'); return result; }); })
            .then(function (result) { form.elements.password_lama.value = ''; form.elements.password_baru.value = ''; form.elements.password_konfirmasi.value = ''; message.textContent = result.pesan; message.className = 'form-message is-success'; })
            .catch(function (error) { message.textContent = error.message || 'Koneksi gagal.'; message.className = 'form-message is-error'; })
            .finally(function () { button.disabled = false; });
    });
    document.addEventListener('cariez:authenticated', function (event) {
        fillProfile(event.detail);
    });
    document.addEventListener('cariez:auth-error', function (event) {
        if (!message) return;
        message.textContent = event.detail && event.detail.message || 'Data akun tidak dapat dimuat.';
        message.className = 'form-message is-error is-load-error';
    });
    if (window.cariezAuthenticatedUser) fillProfile(window.cariezAuthenticatedUser);
    else if (document.documentElement.classList.contains('auth-error')) {
        if (message) {
            message.textContent = 'Data akun tidak dapat dimuat.';
            message.className = 'form-message is-error is-load-error';
        }
    }
}());
