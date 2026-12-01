(function () {
    'use strict';
    var form = document.getElementById('passwordForm');
    var message = document.getElementById('passwordMessage');
    var api = new URL('../backend/api/profile.php', window.location.href).href;
    if (!form) return;
    form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (!form.reportValidity()) return;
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
        if (!event.detail) return;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) { if (form.elements[key]) form.elements[key].value = event.detail[key] || ''; });
    });
    window.AuthGuard.fetch(api, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (response) { return response.json(); })
        .then(function (result) {
            if (!result.status || !result.data) return;
            ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) { if (form.elements[key]) form.elements[key].value = result.data[key] || ''; });
        })
        .catch(function () {});
    var logout = document.getElementById('userLogoutButton');
    if (logout) logout.addEventListener('click', function (event) { event.preventDefault(); window.AuthGuard.logout(); });
}());
