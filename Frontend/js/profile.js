(function () {
    'use strict';
    var api = new URL('../backend/api/profile.php', window.location.href).href;
    var form = document.getElementById('profileForm');
    var message = document.getElementById('profileMessage');
    var editButton = document.getElementById('editProfileButton');
    var logoutButton = document.getElementById('userLogoutButton');
    if (!logoutButton) logoutButton = document.getElementById('userLogoutLink');
    var cancelButton = document.getElementById('cancelProfileEdit');
    var loadedProfile = null;

    function setMessage(text, isError) {
        if (!message) return;
        message.textContent = text;
        message.classList.toggle('is-error', !!isError);
        message.classList.toggle('is-success', !isError);
    }
    function fill(profile) {
        loadedProfile = profile;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) {
            var field = form.elements[key];
            if (field) field.value = profile[key] || '';
        });
        var displayName = document.getElementById('profileDisplayName');
        var displayEmail = document.getElementById('profileDisplayEmail');
        var displayAddress = document.getElementById('profileDisplayAddress');
        var avatar = document.getElementById('profileAvatar');
        if (displayName) displayName.textContent = profile.nama_lengkap || profile.username || 'Pengguna';
        if (displayEmail) displayEmail.textContent = profile.email || '';
        if (displayAddress) displayAddress.textContent = profile.alamat || 'Alamat belum diisi';
        if (avatar) avatar.textContent = (profile.nama_lengkap || profile.username || 'U').trim().split(/\s+/).slice(0, 2).map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
    }
    function fetchProfile() {
        return window.AuthGuard.fetch(api, { credentials: 'same-origin', cache: 'no-store' })
            .then(function (response) { return response.json().then(function (result) { if (!response.ok || !result.status) throw new Error(result.pesan || 'Profil gagal dimuat.'); return result.data; }); })
            .then(fill)
            .catch(function (error) { setMessage(error.message || 'Tidak dapat memuat profil.', true); });
    }
    if (form) {
        form.addEventListener('submit', function (event) {
            event.preventDefault();
            if (!form.reportValidity()) return;
            var payload = {
                nama_lengkap: form.elements.nama_lengkap.value.trim(),
                email: form.elements.email.value.trim(),
                no_hp: form.elements.no_hp.value.trim(),
                alamat: form.elements.alamat.value.trim()
            };
            var submit = form.querySelector('[type="submit"]');
            if (submit) submit.disabled = true;
            setMessage('Menyimpan perubahan…', false);
            window.AuthGuard.fetch(api, { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
                .then(function (response) { return response.json().then(function (result) { if (!response.ok || !result.status) throw new Error(result.pesan || 'Profil gagal disimpan.'); return result; }); })
                .then(function (result) { fill(result.data); setMessage(result.pesan, false); form.hidden = true; editButton.setAttribute('aria-expanded', 'false'); })
                .catch(function (error) { setMessage(error.message || 'Koneksi gagal.', true); })
                .finally(function () { if (submit) submit.disabled = false; });
        });
    }
    if (editButton && form) editButton.addEventListener('click', function () {
        form.hidden = !form.hidden;
        editButton.setAttribute('aria-expanded', form.hidden ? 'false' : 'true');
        if (!form.hidden && loadedProfile) form.elements.nama_lengkap.focus();
    });
    if (cancelButton && form) cancelButton.addEventListener('click', function () { if (loadedProfile) fill(loadedProfile); form.hidden = true; editButton.setAttribute('aria-expanded', 'false'); setMessage('', false); });
    if (logoutButton) logoutButton.addEventListener('click', function (event) { event.preventDefault(); window.AuthGuard.logout(); });
    document.addEventListener('cariez:authenticated', function (event) { if (event.detail) fill(event.detail); });
    fetchProfile();
}());
