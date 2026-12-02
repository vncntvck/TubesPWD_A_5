<?php
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
header('Content-Type: application/json');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => false, 'pesan' => 'Metode request tidak diizinkan.']);
    exit;
}
$_SESSION = [];
if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', [
        'expires' => time() - 42000,
        'path' => $params['path'],
        'domain' => $params['domain'],
        'secure' => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => $params['samesite'] ?? 'Lax'
    ]);
}
if (!session_destroy()) {
    http_response_code(500);
    echo json_encode(['status' => false, 'pesan' => 'Sesi gagal diakhiri.']);
    exit;
}
echo json_encode(['status' => true, 'pesan' => 'Logout berhasil']);
