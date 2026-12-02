<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';

$data = json_decode(file_get_contents('php://input'), true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !is_array($data)) {
    http_response_code(400);
    echo json_encode(['status' => false, 'pesan' => 'Permintaan login tidak valid.']);
    exit;
}

$username = $data['username'] ?? '';
$password = $data['password'] ?? '';

$query = $koneksi->prepare("SELECT * FROM pengguna WHERE username = ?");
if (!$query) { http_response_code(500); echo json_encode(['status' => false, 'pesan' => 'Login gagal diproses.']); exit; }
$query->bind_param("s", $username);
$query->execute();
$hasil = $query->get_result()->fetch_assoc();

if ($hasil && password_verify($password, $hasil['password'])) {
    if (!session_regenerate_id(true)) {
        http_response_code(500);
        echo json_encode(['status' => false, 'pesan' => 'Sesi login gagal dibuat.']);
        exit;
    }
    $_SESSION = [];
    $role = $hasil['role'] ?? 'user';
    $_SESSION['id_pengguna'] = $hasil['id_pengguna'];
    $_SESSION['username']    = $hasil['username'];
    $_SESSION['role']        = $role;

    echo json_encode([
        'status'      => true,
        'pesan'       => 'Login berhasil',
        'username'    => $hasil['username'],
        'id_pengguna' => $hasil['id_pengguna'],
        'role'        => $role
    ]);
} else {
    http_response_code(401);
    echo json_encode(['status' => false, 'pesan' => 'Username atau password salah']);
}
