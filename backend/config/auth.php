<?php
// Session defaults shared by JSON endpoints. SameSite=Lax blocks cross-site form posts.
function cariezMulaiSesi()
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $https = !empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off';
    session_set_cookie_params([
        'httponly' => true,
        'secure' => $https,
        'samesite' => 'Lax',
        'path' => '/'
    ]);
    session_start();
}

function cariezPenggunaLogin()
{
    cariezMulaiSesi();
    return (int) ($_SESSION['id_pengguna'] ?? 0);
}

function cariezAdalahAdmin()
{
    cariezMulaiSesi();
    return ($_SESSION['role'] ?? '') === 'admin';
}

function cariezWajibLogin()
{
    if (cariezPenggunaLogin() <= 0) {
        http_response_code(401);
        echo json_encode(['status' => false, 'pesan' => 'Silakan login terlebih dahulu.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}

function cariezWajibAdmin()
{
    cariezWajibLogin();
    if (!cariezAdalahAdmin()) {
        http_response_code(403);
        echo json_encode(['status' => false, 'pesan' => 'Akses hanya untuk admin.'], JSON_UNESCAPED_UNICODE);
        exit;
    }
}
