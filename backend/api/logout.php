<?php
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['status' => false, 'pesan' => 'Metode request tidak diizinkan.']);
    exit;
}
$_SESSION = [];
if (ini_get("session.use_cookies")) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000,
        $params["path"], $params["domain"],
        $params["secure"], $params["httponly"]
    );
}
session_destroy();
echo json_encode(['status' => true, 'pesan' => 'Logout berhasil']);
