(function () {
    'use strict';
    var api = new URL('../backend/api/profile.php', window.location.href).href;
    var form = document.getElementById('profileForm');
    var fields = document.getElementById('profileFields');
    var message = document.getElementById('profileMessage');
    var submit = form && form.querySelector('[type="submit"]');
    var backButton = document.getElementById('backToProfile');
    var cancelButton = document.getElementById('cancelProfileEdit');
    var profileReady = false;
    var saving = false;

    function setMessage(text, isError, isSuccess) {
        if (!message) return;
        message.textContent = text;
        message.classList.toggle('is-error', !!isError);
        message.classList.toggle('is-success', !!isSuccess);
    }

    function setSaving(value) {
        saving = value;
        if (fields) fields.disabled = value || !profileReady;
        if (submit) submit.disabled = value || !profileReady;
        if (backButton) backButton.disabled = value;
        if (cancelButton) cancelButton.disabled = value;
    }

    function fillProfile(profile) {
        if (!form || !profile) return;
        ['nama_lengkap', 'email', 'no_hp', 'alamat'].forEach(function (key) {
            form.elements[key].value = profile[key] || '';
        });
        profileReady = true;
        setSaving(false);
        setMessage('', false, false);
        form.elements.nama_lengkap.focus();
    }

    function backToProfile() {
        if (!saving) window.location.href = 'profile.xhtml';
    }

    if (form) {
        form.addEventListener('submit', function (event) {
            event.preventDefault();
            if (saving || !profileReady || !form.reportValidity()) return;

            var payload = {
                nama_lengkap: form.elements.nama_lengkap.value.trim(),
                email: form.elements.email.value.trim(),
                no_hp: form.elements.no_hp.value.trim(),
                alamat: form.elements.alamat.value.trim()
            };

            setSaving(true);
            setMessage('Menyimpan perubahan...', false, false);
            window.AuthGuard.fetch(api, {
                method: 'PUT',
                credentials: 'same-origin',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }).then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status) {
                        throw new Error(result.pesan || 'Profil gagal disimpan.');
                    }
                    return result;
                });
            }).then(function () {
                window.location.replace('profile.xhtml?updated=1');
            }).catch(function (error) {
                setMessage(error.message || 'Koneksi gagal. Perubahan belum disimpan.', true, false);
                setSaving(false);
            });
        });
    }

    if (backButton) backButton.addEventListener('click', backToProfile);
    if (cancelButton) cancelButton.addEventListener('click', backToProfile);

    document.addEventListener('cariez:authenticated', function (event) {
        fillProfile(event.detail);
    });
    document.addEventListener('cariez:auth-error', function (event) {
        setSaving(false);
        setMessage(event.detail && event.detail.message || 'Profil gagal dimuat.', true, false);
    });

    if (window.cariezAuthenticatedUser) {
        fillProfile(window.cariezAuthenticatedUser);
    } else if (document.documentElement.classList.contains('auth-error')) {
        setSaving(false);
        setMessage('Profil gagal dimuat. Silakan muat ulang halaman.', true, false);
    }
}());
