(function () {
    'use strict';

    var path = window.location.pathname.toLowerCase();
    var protectedPages = {
        '/profile.xhtml': 'user',
        '/edit_profile.xhtml': 'user',
        '/kelola_keamanan.xhtml': 'user',
        '/riwayat_pembelian.xhtml': 'user',
        '/data_pembayaran.xhtml': 'user',
        '/pembayaran.xhtml': 'user',
        '/ringkasanpembayaran.xhtml': 'user',
        '/admin.xhtml': 'admin'
    };
    var requiredRole = Object.keys(protectedPages).some(function (page) {
        return path.endsWith(page);
    }) ? protectedPages[Object.keys(protectedPages).find(function (page) { return path.endsWith(page); })] : null;
    if (!requiredRole) return;

    var apiProfile = new URL('../backend/api/profile.php', window.location.href).href;
    var redirecting = false;
    var nativeFetch = window.fetch.bind(window);
    window.__cariezAuthGuardActive = true;

    function simpanPesan(message) {
        try { sessionStorage.setItem('cariez_auth_message', message); } catch (ignore) {}
    }

    function simpanTujuan()
    {
        try {
            var target = window.location.pathname + window.location.search + window.location.hash;
            if (target && !/login\.xhtml/i.test(target)) sessionStorage.setItem('cariez_return_to', target);
        } catch (ignore) {}
    }

    function arahkanKeLogin(message, preserveTarget) {
        if (redirecting) return;
        redirecting = true;
        if (preserveTarget) simpanTujuan();
        else { try { sessionStorage.removeItem('cariez_return_to'); } catch (ignore) {} }
        simpanPesan(message);
        window.location.replace('login.xhtml');
    }

    function fetchDenganAuth(input, options) {
        return nativeFetch(input, options).then(function (response) {
            if ((response.status === 401 || response.status === 403) && !redirecting) {
                var message = response.status === 401
                    ? 'Sesi Anda berakhir. Silakan masuk kembali.'
                    : 'Akses tidak diizinkan untuk akun ini.';
                arahkanKeLogin(message, response.status === 401);
            }
            return response;
        });
    }

    function tampilkanKesalahanLogout(message) {
        var notice = document.getElementById('logoutMessage');
        if (!notice) {
            notice = document.createElement('p');
            notice.id = 'logoutMessage';
            notice.setAttribute('role', 'alert');
            notice.setAttribute('aria-live', 'assertive');
            notice.className = 'form-message is-error';
            var host = document.querySelector('.settings-sidebar, #sidebar .sidebar__footer') || document.body;
            host.appendChild(notice);
        }
        notice.textContent = message;
    }

    window.fetch = fetchDenganAuth;

    var logoutRequest = null;
    window.AuthGuard = {
        fetch: fetchDenganAuth,
        logout: function () {
            if (logoutRequest) return logoutRequest;
            var logoutController = new AbortController();
            var logoutTimeout = window.setTimeout(function () { logoutController.abort(); }, 15000);
            logoutRequest = nativeFetch(new URL('../backend/api/logout.php', window.location.href).href, {
                method: 'POST', credentials: 'same-origin', signal: logoutController.signal
            }).then(function (response) {
                return response.json().then(function (result) {
                    if (!response.ok || !result.status) {
                        throw new Error(result.pesan || 'Logout gagal. Silakan coba lagi.');
                    }
                    return result;
                });
            }).then(function (result) {
                ['id_pengguna', 'username', 'id_transaksi', 'id_mobil', 'nama_mobil', 'harga_mobil', 'total_harga', 'uang_muka', 'metode_pembayaran', 'cariez_return_to', 'cariez_auth_message'].forEach(function (key) {
                    try { sessionStorage.removeItem(key); } catch (ignore) {}
                });
                window.location.replace('login.xhtml');
                return result;
            }).catch(function (error) {
                var message = error.name === 'AbortError'
                    ? 'Server logout tidak merespons. Silakan coba lagi.'
                    : (error.message || 'Logout gagal karena koneksi bermasalah.');
                tampilkanKesalahanLogout(message);
                return false;
            }).finally(function () {
                window.clearTimeout(logoutTimeout);
                logoutRequest = null;
            });
            return logoutRequest;
        }
    };

    document.addEventListener('click', function (event) {
        var target = event.target && event.target.nodeType === 3
            ? event.target.parentElement
            : event.target;
        var logoutControl = target && target.closest
            ? target.closest('#userLogoutLink, #userLogoutButton, #btnLogout, [data-cariez-logout]')
            : null;
        if (!logoutControl) return;
        event.preventDefault();
        if (logoutControl.getAttribute('aria-busy') === 'true') return;
        var label = logoutControl.querySelector('span');
        var originalLabel = label ? label.textContent : '';
        logoutControl.setAttribute('aria-busy', 'true');
        if (logoutControl.tagName === 'BUTTON') logoutControl.disabled = true;
        else logoutControl.setAttribute('aria-disabled', 'true');
        if (label) label.textContent = 'Sedang keluar…';
        window.AuthGuard.logout().then(function (result) {
            if (result !== false) return;
            logoutControl.removeAttribute('aria-busy');
            logoutControl.removeAttribute('aria-disabled');
            if (logoutControl.tagName === 'BUTTON') logoutControl.disabled = false;
            if (label) label.textContent = originalLabel;
        });
    });

    var sessionController = new AbortController();
    var sessionTimeout = window.setTimeout(function () { sessionController.abort(); }, 15000);
    nativeFetch(apiProfile, { credentials: 'same-origin', cache: 'no-store', signal: sessionController.signal })
        .then(function (response) {
            if (response.status === 401) {
                arahkanKeLogin('Sesi Anda berakhir. Silakan masuk kembali.', true);
                return null;
            }
            if (!response.ok) {
                return response.json().then(function (result) {
                    throw new Error(result && result.pesan || 'Status sesi gagal diperiksa (' + response.status + ').');
                }, function () {
                    throw new Error('Status sesi gagal diperiksa (' + response.status + ').');
                });
            }
            return response.json();
        })
        .then(function (result) {
            if (!result || redirecting) return;
            if (!result.status || !result.data) throw new Error(result.pesan || 'Sesi tidak valid.');
            if ((path.endsWith('/profile.xhtml') || path.endsWith('/edit_profile.xhtml')) && result.data.role === 'admin') {
                window.location.replace('admin.xhtml');
                return;
            }
            if (requiredRole === 'admin' && result.data.role !== 'admin') {
                arahkanKeLogin('Halaman ini hanya dapat dibuka oleh admin.', false);
                return;
            }
            window.cariezAuthenticatedUser = result.data;
            document.documentElement.classList.remove('auth-pending');
            document.documentElement.classList.add('auth-ready');
            document.dispatchEvent(new CustomEvent('cariez:authenticated', { detail: result.data }));
        })
        .catch(function (error) {
            if (redirecting) return;
            document.documentElement.classList.remove('auth-pending');
            document.documentElement.classList.add('auth-error');
            var message = error.name === 'AbortError'
                ? 'Pemeriksaan sesi melewati batas waktu. Periksa koneksi lalu muat ulang.'
                : (error.message || 'Sesi gagal diperiksa. Silakan muat ulang.');
            var notice = document.getElementById('authGuardMessage');
            if (notice) notice.textContent = message;
            else {
                var banner = document.createElement('p');
                banner.id = 'authGuardMessage';
                banner.setAttribute('role', 'alert');
                banner.textContent = message;
                document.body.insertBefore(banner, document.body.firstChild);
            }
            document.dispatchEvent(new CustomEvent('cariez:auth-error', { detail: { message: message } }));
        })
        .finally(function () { window.clearTimeout(sessionTimeout); });
}());
