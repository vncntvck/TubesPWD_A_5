(function () {
    'use strict';

    var path = window.location.pathname.toLowerCase();
    var protectedPages = {
        '/profile.xhtml': 'user',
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
    window.fetch = fetchDenganAuth;

    window.AuthGuard = {
        fetch: fetchDenganAuth,
        logout: function () {
            return nativeFetch(new URL('../backend/api/logout.php', window.location.href).href, {
                method: 'POST', credentials: 'same-origin'
            }).finally(function () {
                ['id_pengguna', 'username', 'id_transaksi', 'id_mobil', 'nama_mobil', 'harga_mobil', 'total_harga', 'uang_muka', 'metode_pembayaran', 'cariez_return_to'].forEach(function (key) {
                    try { sessionStorage.removeItem(key); } catch (ignore) {}
                });
                window.location.replace('login.xhtml');
            });
        }
    };

    nativeFetch(apiProfile, { credentials: 'same-origin', cache: 'no-store' })
        .then(function (response) {
            if (response.status === 401) {
                arahkanKeLogin('Sesi Anda berakhir. Silakan masuk kembali.', true);
                return null;
            }
            if (!response.ok) throw new Error('Status sesi gagal diperiksa (' + response.status + ').');
            return response.json();
        })
        .then(function (result) {
            if (!result || redirecting) return;
            if (!result.status || !result.data) throw new Error(result.pesan || 'Sesi tidak valid.');
            if (path.endsWith('/profile.xhtml') && result.data.role === 'admin') {
                window.location.replace('admin.xhtml');
                return;
            }
            if (requiredRole === 'admin' && result.data.role !== 'admin') {
                arahkanKeLogin('Halaman ini hanya dapat dibuka oleh admin.', false);
                return;
            }
            document.documentElement.classList.remove('auth-pending');
            document.documentElement.classList.add('auth-ready');
            document.dispatchEvent(new CustomEvent('cariez:authenticated', { detail: result.data }));
        })
        .catch(function (error) {
            if (redirecting) return;
            document.documentElement.classList.remove('auth-pending');
            document.documentElement.classList.add('auth-error');
            var notice = document.getElementById('authGuardMessage');
            if (notice) notice.textContent = error.message || 'Sesi gagal diperiksa. Silakan muat ulang.';
            else {
                var banner = document.createElement('p');
                banner.id = 'authGuardMessage';
                banner.setAttribute('role', 'alert');
                banner.textContent = error.message || 'Sesi gagal diperiksa. Silakan muat ulang.';
                document.body.insertBefore(banner, document.body.firstChild);
            }
        });
}());
