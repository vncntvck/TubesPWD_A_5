(function () {
    'use strict';
    function initializeProfilePage() {
    var api = new URL('../backend/api/profile.php', window.location.href).href;
    var form = document.getElementById('profileForm');
    var profileView = document.getElementById('profileView');
    var message = document.getElementById('profileMessage');
    var editButton = document.getElementById('editProfileButton');
    var cancelButton = document.getElementById('cancelProfileEdit');
    var backButton = document.getElementById('backToProfile');
    var loadedProfile = null;

    function setMessage(text, isError) {
        if (!message) return;
        message.textContent = text;
        message.classList.toggle('is-error', !!isError);
        message.classList.toggle('is-success', !isError);
    }
    function showProfile() {
        if (form) form.hidden = true;
        if (profileView) profileView.hidden = false;
        if (editButton) editButton.setAttribute('aria-expanded', 'false');
    }
    function showEditor() {
        if (!form) return;
        if (profileView) profileView.hidden = true;
        form.hidden = false;
        if (editButton) editButton.setAttribute('aria-expanded', 'true');
        setMessage('', false);
        if (loadedProfile) form.elements.nama_lengkap.focus();
    }
    function fill(profile) {
        loadedProfile = profile;
        window.cariezAuthenticatedUser = Object.assign({}, window.cariezAuthenticatedUser || {}, profile);
        if (editButton) editButton.disabled = false;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) {
            var field = form && form.elements[key];
            if (field) field.value = profile[key] || '';
        });
        var displayName = document.getElementById('profileDisplayName');
        var displayEmail = document.getElementById('profileDisplayEmail');
        var displayAddress = document.getElementById('profileDisplayAddress');
        var avatar = document.getElementById('profileAvatar');
        var detailName = document.getElementById('profileDetailName');
        var detailEmail = document.getElementById('profileDetailEmail');
        var detailPhone = document.getElementById('profileDetailPhone');
        var detailAddress = document.getElementById('profileDetailAddress');
        if (displayName) displayName.textContent = profile.nama_lengkap || profile.username || 'Pengguna';
        if (displayEmail) displayEmail.textContent = profile.email || '';
        if (displayAddress) displayAddress.textContent = profile.alamat || 'Alamat belum diisi';
        if (avatar) avatar.textContent = (profile.nama_lengkap || profile.username || 'U').trim().split(/\s+/).slice(0, 2).map(function (part) { return part.charAt(0).toUpperCase(); }).join('');
        if (detailName) detailName.textContent = profile.nama_lengkap || profile.username || '—';
        if (detailEmail) detailEmail.textContent = profile.email || '—';
        if (detailPhone) detailPhone.textContent = profile.no_hp || 'Nomor telepon belum diisi';
        if (detailAddress) detailAddress.textContent = profile.alamat || 'Alamat belum diisi';
    }
    function showProfileUnavailable(error) {
        if (!loadedProfile) {
            var displayName = document.getElementById('profileDisplayName');
            var displayEmail = document.getElementById('profileDisplayEmail');
            var displayAddress = document.getElementById('profileDisplayAddress');
            var avatar = document.getElementById('profileAvatar');
            var detailName = document.getElementById('profileDetailName');
            var detailEmail = document.getElementById('profileDetailEmail');
            var detailPhone = document.getElementById('profileDetailPhone');
            var detailAddress = document.getElementById('profileDetailAddress');
            if (displayName) displayName.textContent = 'Profil tidak tersedia';
            if (displayEmail) displayEmail.textContent = '—';
            if (displayAddress) displayAddress.textContent = 'Alamat tidak dapat dimuat';
            if (avatar) avatar.textContent = '—';
            if (detailName) detailName.textContent = '—';
            if (detailEmail) detailEmail.textContent = '—';
            if (detailPhone) detailPhone.textContent = '—';
            if (detailAddress) detailAddress.textContent = '—';
            if (editButton) editButton.disabled = true;
        }
        setMessage(error.message || 'Tidak dapat memuat profil.', true);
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
                .then(function (result) { fill(result.data); showProfile(); setMessage(result.pesan, false); })
                .catch(function (error) { setMessage(error.message || 'Koneksi gagal.', true); })
                .finally(function () { if (submit) submit.disabled = false; });
        });
    }
    if (editButton) editButton.addEventListener('click', showEditor);
    function cancelEdit() {
        if (loadedProfile) fill(loadedProfile);
        showProfile();
        setMessage('', false);
    }
    if (cancelButton) cancelButton.addEventListener('click', cancelEdit);
    if (backButton) backButton.addEventListener('click', cancelEdit);
    document.addEventListener('cariez:authenticated', function (event) {
        if (event.detail) {
            fill(event.detail);
            setMessage('', false);
        }
    });
    document.addEventListener('cariez:auth-error', function (event) {
        showProfileUnavailable(new Error(event.detail && event.detail.message || 'Profil gagal dimuat.'));
    });
    if (window.cariezAuthenticatedUser) {
        fill(window.cariezAuthenticatedUser);
        setMessage('', false);
    } else if (document.documentElement.classList.contains('auth-error')) {
        showProfileUnavailable(new Error('Profil gagal dimuat. Silakan muat ulang halaman.'));
    }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeProfilePage, { once: true });
    } else {
        initializeProfilePage();
    }
}());
