<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/koneksi.php';

$data = json_decode(file_get_contents('php://input'), true);
if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !is_array($data)) {
    http_response_code(400);
    echo json_encode(['status' => false, 'pesan' => 'Permintaan pendaftaran tidak valid.']);
    exit;
}

$username = is_string($data['username'] ?? null) ? trim($data['username']) : '';
$password = is_string($data['password'] ?? null) ? $data['password'] : '';
$no_tlp   = is_string($data['no_tlp'] ?? null) ? trim($data['no_tlp']) : '';
$email    = is_string($data['email'] ?? null) ? trim($data['email']) : '';

// semua kolom wajib diisi
if ($username == '' || $password == '' || $no_tlp == '' || $email == '') {
    http_response_code(400);
    echo json_encode(['status' => false, 'pesan' => 'Semua data harus diisi']);
    exit;
}
if (strlen($username) < 4 || strlen($username) > 50 || !preg_match('/^[\pL\pN._-]+$/u', $username)) {
    http_response_code(400); echo json_encode(['status' => false, 'pesan' => 'Username 4–50 karakter; gunakan huruf, angka, titik, garis bawah, atau strip.']); exit;
}
if (strlen($password) < 8 || strlen($password) > 72) {
    http_response_code(400); echo json_encode(['status' => false, 'pesan' => 'Password harus terdiri dari 8–72 karakter.']); exit;
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) {
    http_response_code(400); echo json_encode(['status' => false, 'pesan' => 'Format email tidak valid.']); exit;
}
if (!preg_match('/^[0-9+() .-]{8,20}$/', $no_tlp)) {
    http_response_code(400); echo json_encode(['status' => false, 'pesan' => 'Format nomor telepon tidak valid.']); exit;
}

// cek username / email udah kepake belum
$cek = $koneksi->prepare("SELECT id_pengguna FROM pengguna WHERE username = ? OR email = ?");
if (!$cek) { http_response_code(500); echo json_encode(['status' => false, 'pesan' => 'Pendaftaran gagal diproses.']); exit; }
$cek->bind_param("ss", $username, $email);
$cek->execute();
$cek->store_result();

if ($cek->num_rows > 0) {
    echo json_encode(['status' => false, 'pesan' => 'Username atau email sudah terdaftar']);
    exit;
}

$password_hash = password_hash($password, PASSWORD_DEFAULT);

$simpan = $koneksi->prepare("INSERT INTO pengguna (username, password, no_tlp, email) VALUES (?, ?, ?, ?)");
if (!$simpan) { http_response_code(500); echo json_encode(['status' => false, 'pesan' => 'Pendaftaran gagal diproses.']); exit; }
$simpan->bind_param("ssss", $username, $password_hash, $no_tlp, $email);

if ($simpan->execute()) {
    echo json_encode(['status' => true, 'pesan' => 'Sign up berhasil']);
} else {
    http_response_code($koneksi->errno === 1062 ? 409 : 500);
    echo json_encode(['status' => false, 'pesan' => 'Sign up gagal']);
}
