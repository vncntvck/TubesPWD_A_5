(function () {
    'use strict';
    var message = document.getElementById('profileMessage');
    var profileUpdated = new URLSearchParams(window.location.search).get('updated') === '1';

    function setMessage(text, isError) {
        if (!message) return;
        message.textContent = text;
        message.classList.toggle('is-error', !!isError);
        message.classList.toggle('is-success', !isError);
    }

    function fill(profile) {
<<<<<<< HEAD
=======
        loadedProfile = profile;
        window.cariezAuthenticatedUser = Object.assign({}, window.cariezAuthenticatedUser || {}, profile);
        if (editButton) editButton.disabled = false;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) {
            var field = form && form.elements[key];
            if (field) field.value = profile[key] || '';
        });
>>>>>>> 9987611197fff5dd601471db3c4ad1ca4fa138ee
        var displayName = document.getElementById('profileDisplayName');
        var displayEmail = document.getElementById('profileDisplayEmail');
        var displayPhone = document.getElementById('profileDisplayPhone');
        var displayAddress = document.getElementById('profileDisplayAddress');
        var avatar = document.getElementById('profileAvatar');
        var detailName = document.getElementById('profileDetailName');
        var detailEmail = document.getElementById('profileDetailEmail');
        var detailPhone = document.getElementById('profileDetailPhone');
        var detailAddress = document.getElementById('profileDetailAddress');
        if (displayName) displayName.textContent = profile.nama_lengkap || profile.username || 'Pengguna';
        if (displayEmail) displayEmail.textContent = profile.email || 'Email belum diisi';
        if (displayPhone) displayPhone.textContent = profile.no_hp || 'Nomor telepon belum diisi';
        if (displayAddress) displayAddress.textContent = profile.alamat || 'Alamat belum diisi';
<<<<<<< HEAD
        if (avatar) avatar.textContent = (profile.nama_lengkap || profile.username || 'U').trim().split(/\s+/).slice(0, 2).map(function (part) {
            return part.charAt(0).toUpperCase();
        }).join('');
        if (profileUpdated) {
            setMessage('Profil berhasil diperbarui.', false);
            window.history.replaceState(null, '', window.location.pathname);
            profileUpdated = false;
=======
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
>>>>>>> 9987611197fff5dd601471db3c4ad1ca4fa138ee
        }
    }

    function showProfileUnavailable(error) {
        var displayName = document.getElementById('profileDisplayName');
        var displayEmail = document.getElementById('profileDisplayEmail');
        var displayPhone = document.getElementById('profileDisplayPhone');
        var displayAddress = document.getElementById('profileDisplayAddress');
        var avatar = document.getElementById('profileAvatar');
        if (displayName) displayName.textContent = 'Profil tidak tersedia';
        if (displayEmail) displayEmail.textContent = '—';
        if (displayPhone) displayPhone.textContent = '—';
        if (displayAddress) displayAddress.textContent = 'Data profil tidak dapat dimuat';
        if (avatar) avatar.textContent = '—';
        setMessage(error.message || 'Tidak dapat memuat profil.', true);
    }

    document.addEventListener('cariez:authenticated', function (event) {
        if (event.detail) fill(event.detail);
    });
    document.addEventListener('cariez:auth-error', function (event) {
        showProfileUnavailable(new Error(event.detail && event.detail.message || 'Profil gagal dimuat.'));
    });

    if (window.cariezAuthenticatedUser) {
        fill(window.cariezAuthenticatedUser);
    } else if (document.documentElement.classList.contains('auth-error')) {
        showProfileUnavailable(new Error('Profil gagal dimuat. Silakan muat ulang halaman.'));
    }
}());
