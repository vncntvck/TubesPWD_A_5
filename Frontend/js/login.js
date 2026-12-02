document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('loginForm');
    if (!form) return;

    var usernameInput = document.getElementById('username');
    var passwordInput = document.getElementById('password');
    var message = document.getElementById('formMessage');
    var submitButton = form.querySelector('button[type="submit"]');
    var loginEndpoint = new URL('../backend/api/login.php', window.location.href).href;
    var authMessage = document.getElementById('authMessage');
    if (authMessage) {
        try {
            authMessage.textContent = sessionStorage.getItem('cariez_auth_message') || '';
            sessionStorage.removeItem('cariez_auth_message');
        } catch (ignore) {}
    }

    function showMessage(text, isError) {
        if (!message) return;

        message.textContent = text;
        message.classList.toggle('is-error', isError);
        message.classList.toggle('is-success', !isError);
        message.setAttribute('role', 'status');
        message.setAttribute('aria-live', 'polite');
    }

    [usernameInput, passwordInput].forEach(function (input) {
        if (!input) return;
        input.addEventListener('input', function () {
            if (message && message.textContent) showMessage('', false);
        });
    });

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        var username = usernameInput.value.trim();
        var password = passwordInput.value;

        if (!username || !password) {
            showMessage('Username dan password wajib diisi.', true);
            return;
        }

        if (submitButton) submitButton.disabled = true;
        showMessage('Sedang masuk...', false);

        try {
            var response = await fetch(loginEndpoint, {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    username: username,
                    password: password
                })
            });
            var responseText = await response.text();
            var result;

            try {
                result = JSON.parse(responseText);
            } catch (parseError) {
                throw new Error('Server mengembalikan respons yang tidak valid.');
            }

            if (!response.ok) {
                throw new Error(result.pesan || 'Login gagal. Silakan coba lagi.');
            }

            if (result.status !== true) {
                showMessage(result.pesan || 'Username atau password salah.', true);
                return;
            }

            showMessage(result.pesan || 'Login berhasil.', false);
            var role = String(result.role || 'user').toLowerCase();
            /* Simpan ke sessionStorage untuk alur pembayaran */
            ['id_transaksi', 'id_mobil', 'nama_mobil', 'harga_mobil', 'total_harga', 'uang_muka', 'metode_pembayaran'].forEach(function (key) {
                try { sessionStorage.removeItem(key); } catch (ignore) {}
            });
            try {
                if (result.id_pengguna) {
                    sessionStorage.setItem('id_pengguna', result.id_pengguna);
                    sessionStorage.setItem('username', result.username || '');
                }
            } catch (ignore) {}
            var target = role === 'admin' ? 'admin.xhtml' : 'index.xhtml';
            try {
                var requestedTarget = sessionStorage.getItem('cariez_return_to') || '';
                sessionStorage.removeItem('cariez_return_to');
                if (role !== 'admin' && requestedTarget.charAt(0) === '/' && requestedTarget.indexOf('//') !== 0 && !/login\.xhtml|admin\.xhtml/i.test(requestedTarget)) {
                    var targetUrl = new URL(requestedTarget, window.location.origin);
                    if (targetUrl.origin === window.location.origin && targetUrl.pathname.toLowerCase().indexOf('/frontend/') !== -1) {
                        target = targetUrl.pathname + targetUrl.search + targetUrl.hash;
                    }
                }
            } catch (ignore) {}
            window.location.assign(target);
        } catch (error) {
            console.error('Gagal mengirim login:', error);
            showMessage(error.message || 'Tidak dapat terhubung ke server.', true);
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
});
