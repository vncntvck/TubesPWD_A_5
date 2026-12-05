<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';

function profileRespons($ok, $pesan, $data = null, $kode = 200)
{
    http_response_code($kode);
    $result = ['status' => $ok, 'pesan' => $pesan];
    if ($data !== null) $result['data'] = $data;
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

function profileInput()
{
    $input = json_decode(file_get_contents('php://input'), true);
    return is_array($input) ? $input : null;
}

$idPengguna = cariezPenggunaLogin();
if ($idPengguna <= 0) profileRespons(false, 'Sesi login tidak ditemukan. Silakan masuk kembali.', null, 401);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'GET') {
    $query = $koneksi->prepare(
        "SELECT u.id_pengguna, u.username, u.email, u.no_tlp AS no_hp,
                COALESCE(NULLIF(u.nama_lengkap, ''), NULLIF(p.nama_lengkap, ''), u.username) AS nama_lengkap,
                COALESCE(NULLIF(u.alamat, ''), p.alamat, '') AS alamat,
                u.role
         FROM pengguna u
         LEFT JOIN pembeli p ON p.id_pengguna = u.id_pengguna
         WHERE u.id_pengguna = ? LIMIT 1"
    );
    if (!$query) profileRespons(false, 'Struktur profil belum siap. Jalankan backend/migration_profile.sql pada database cariez.', null, 500);
    $query->bind_param('i', $idPengguna);
    if (!$query->execute()) profileRespons(false, 'Profil gagal dimuat. Periksa tabel pengguna dan pembeli pada database cariez.', null, 500);
    $profile = $query->get_result()->fetch_assoc();
    if (!$profile) profileRespons(false, 'Akun tidak ditemukan.', null, 404);
    $_SESSION['username'] = (string) $profile['username'];
    $_SESSION['nama_lengkap'] = (string) $profile['nama_lengkap'];
    $_SESSION['email'] = (string) $profile['email'];
    $_SESSION['no_tlp'] = (string) ($profile['no_hp'] ?? '');
    $_SESSION['alamat'] = (string) $profile['alamat'];
    $_SESSION['role'] = (string) $profile['role'];
    profileRespons(true, 'Profil berhasil dimuat.', $profile);
}

if ($method !== 'POST' && $method !== 'PUT') {
    profileRespons(false, 'Metode request tidak diizinkan.', null, 405);
}

$input = profileInput();
if ($input === null) profileRespons(false, 'Format data tidak valid.', null, 400);
$nama = trim(is_string($input['nama_lengkap'] ?? null) ? $input['nama_lengkap'] : '');
$email = trim(is_string($input['email'] ?? null) ? $input['email'] : '');
$noHp = trim(is_string($input['no_hp'] ?? null) ? $input['no_hp'] : '');
$alamat = trim(is_string($input['alamat'] ?? null) ? $input['alamat'] : '');

if ($nama === '' || strlen($nama) > 150) profileRespons(false, 'Nama wajib diisi dan maksimal 150 karakter.', null, 400);
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) profileRespons(false, 'Format email tidak valid.', null, 400);
if (!preg_match('/^[0-9+() .-]{8,20}$/', $noHp)) profileRespons(false, 'Format nomor telepon tidak valid.', null, 400);
if (strlen($alamat) > 2000) profileRespons(false, 'Alamat maksimal 2000 karakter.', null, 400);

$passwordLama = $input['password_lama'] ?? '';
$passwordBaru = $input['password_baru'] ?? '';
$gantiPassword = $passwordLama !== '' || $passwordBaru !== '';
if ($gantiPassword && (
    !is_string($passwordLama) ||
    !is_string($passwordBaru) ||
    strlen($passwordBaru) < 8 ||
    strlen($passwordBaru) > 72 ||
    preg_match('/[A-Za-z]/', $passwordBaru) !== 1 ||
    preg_match('/[0-9]/', $passwordBaru) !== 1
)) {
    profileRespons(false, 'Password baru harus 8–72 karakter, mengandung huruf dan angka, serta password lama wajib diisi.', null, 400);
}

if (!$koneksi->begin_transaction()) profileRespons(false, 'Pembaruan profil gagal dimulai.', null, 500);
$akunQuery = $koneksi->prepare('SELECT password FROM pengguna WHERE id_pengguna = ? FOR UPDATE');
if (!$akunQuery) { $koneksi->rollback(); profileRespons(false, 'Akun gagal diperiksa.', null, 500); }
$akunQuery->bind_param('i', $idPengguna);
if (!$akunQuery->execute()) { $koneksi->rollback(); profileRespons(false, 'Akun gagal diperiksa.', null, 500); }
$akun = $akunQuery->get_result()->fetch_assoc();
if (!$akun) { $koneksi->rollback(); profileRespons(false, 'Akun tidak ditemukan.', null, 404); }
if ($gantiPassword && !password_verify($passwordLama, $akun['password'])) {
    $koneksi->rollback(); profileRespons(false, 'Password lama tidak cocok.', null, 400);
}

$cekEmail = $koneksi->prepare('SELECT id_pengguna FROM pengguna WHERE email = ? AND id_pengguna <> ? LIMIT 1');
if (!$cekEmail) { $koneksi->rollback(); profileRespons(false, 'Email gagal diperiksa.', null, 500); }
$cekEmail->bind_param('si', $email, $idPengguna);
if (!$cekEmail->execute()) { $koneksi->rollback(); profileRespons(false, 'Email gagal diperiksa.', null, 500); }
if ($cekEmail->get_result()->fetch_assoc()) { $koneksi->rollback(); profileRespons(false, 'Email sudah digunakan akun lain.', null, 409); }

if ($gantiPassword) {
    $hash = password_hash($passwordBaru, PASSWORD_DEFAULT);
    $update = $koneksi->prepare('UPDATE pengguna SET nama_lengkap = ?, email = ?, no_tlp = ?, alamat = ?, password = ? WHERE id_pengguna = ?');
    if (!$update) { $koneksi->rollback(); profileRespons(false, 'Pembaruan profil gagal disiapkan. Pastikan backend/migration_profile.sql sudah diterapkan.', null, 500); }
    $update->bind_param('sssssi', $nama, $email, $noHp, $alamat, $hash, $idPengguna);
} else {
    $update = $koneksi->prepare('UPDATE pengguna SET nama_lengkap = ?, email = ?, no_tlp = ?, alamat = ? WHERE id_pengguna = ?');
    if (!$update) { $koneksi->rollback(); profileRespons(false, 'Pembaruan profil gagal disiapkan. Pastikan backend/migration_profile.sql sudah diterapkan.', null, 500); }
    $update->bind_param('ssssi', $nama, $email, $noHp, $alamat, $idPengguna);
}
if (!$update->execute()) {
    $koneksi->rollback();
    profileRespons(false, $koneksi->errno === 1062 ? 'Email sudah digunakan akun lain.' : 'Profil gagal disimpan.', null, $koneksi->errno === 1062 ? 409 : 500);
}
if (!$koneksi->commit()) { $koneksi->rollback(); profileRespons(false, 'Pembaruan profil gagal disimpan.', null, 500); }
$_SESSION['nama_lengkap'] = $nama;
$_SESSION['email'] = $email;
$_SESSION['no_tlp'] = $noHp;
$_SESSION['alamat'] = $alamat;
profileRespons(true, $gantiPassword ? 'Profil dan password berhasil diperbarui.' : 'Profil berhasil diperbarui.', [
    'id_pengguna' => $idPengguna, 'nama_lengkap' => $nama, 'email' => $email,
    'no_hp' => $noHp, 'alamat' => $alamat, 'role' => $_SESSION['role'] ?? 'user'
]);
