<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';

function inquiryRespons($ok, $pesan, $data = null, $kode = 200)
{
    http_response_code($kode);
    $result = ['status' => $ok, 'pesan' => $pesan];
    if ($data !== null) $result['data'] = $data;
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

function inquiryJson()
{
    $input = json_decode(file_get_contents('php://input'), true);
    return is_array($input) ? $input : [];
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'GET') {
    cariezWajibAdmin();
    $query = $koneksi->prepare(
        'SELECT i.id_inquiry, i.user_id, i.car_id, i.jenis, i.nama, i.email, i.no_hp,
                i.jadwal, i.catatan, i.status, i.dibuat_pada,
                m.merek, m.model, m.varian
         FROM permintaan_inquiry i
         INNER JOIN mobil m ON m.id_mobil = i.car_id
         ORDER BY i.dibuat_pada DESC, i.id_inquiry DESC'
    );
    if (!$query) inquiryRespons(false, 'Daftar inquiry gagal disiapkan.', null, 500);
    if (!$query->execute()) inquiryRespons(false, 'Daftar inquiry gagal dimuat.', null, 500);
    $rows = [];
    $result = $query->get_result();
    while ($row = $result->fetch_assoc()) $rows[] = $row;
    inquiryRespons(true, 'Daftar inquiry berhasil dimuat.', $rows);
}

if ($method === 'POST') {
    $input = inquiryJson();
    $carId = filter_var($input['car_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $jenis = is_string($input['jenis'] ?? null) ? trim($input['jenis']) : '';
    $nama = is_string($input['nama'] ?? null) ? trim($input['nama']) : '';
    $email = is_string($input['email'] ?? null) ? trim($input['email']) : '';
    $noHp = is_string($input['no_hp'] ?? null) ? trim($input['no_hp']) : '';
    $catatan = is_string($input['catatan'] ?? null) ? trim($input['catatan']) : '';
    $jadwalInput = is_string($input['jadwal'] ?? null) ? trim($input['jadwal']) : '';

    if (!$carId || !in_array($jenis, ['Test Drive', 'Konsultasi', 'Brosur'], true)) {
        inquiryRespons(false, 'Mobil dan jenis permintaan wajib valid.', null, 400);
    }
    if ($nama === '' || strlen($nama) > 150 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254 || !preg_match('/^[0-9+() .-]{8,30}$/', $noHp)) {
        inquiryRespons(false, 'Nama, email, atau nomor telepon tidak valid.', null, 400);
    }
    if (strlen($catatan) > 3000) inquiryRespons(false, 'Catatan maksimal 3000 karakter.', null, 400);

    $jadwal = null;
    if ($jadwalInput !== '') {
        $tanggal = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i', $jadwalInput);
        $errors = DateTimeImmutable::getLastErrors();
        if (!$tanggal || ($errors && ($errors['warning_count'] || $errors['error_count'])) || $tanggal->format('Y-m-d\TH:i') !== $jadwalInput) {
            inquiryRespons(false, 'Format jadwal tidak valid.', null, 400);
        }
        if ($tanggal <= new DateTimeImmutable('now')) inquiryRespons(false, 'Jadwal harus berada di waktu mendatang.', null, 400);
        $jadwal = $tanggal->format('Y-m-d H:i:s');
    }
    if ($jenis === 'Test Drive' && $jadwal === null) inquiryRespons(false, 'Jadwal test drive wajib dipilih.', null, 400);

    $userId = cariezPenggunaLogin();
    if ($userId <= 0) $userId = null;
    $carQuery = $koneksi->prepare('SELECT status FROM mobil WHERE id_mobil = ?');
    if (!$carQuery) inquiryRespons(false, 'Data mobil gagal diperiksa.', null, 500);
    $carQuery->bind_param('i', $carId);
    if (!$carQuery->execute()) inquiryRespons(false, 'Data mobil gagal diperiksa.', null, 500);
    $car = $carQuery->get_result()->fetch_assoc();
    if (!$car) inquiryRespons(false, 'Mobil tidak ditemukan.', null, 404);
    if ($jenis === 'Test Drive' && $car['status'] !== 'Tersedia') inquiryRespons(false, 'Test drive hanya dapat diajukan untuk unit yang tersedia.', null, 409);

    $insert = $koneksi->prepare("INSERT INTO permintaan_inquiry (user_id, car_id, jenis, nama, email, no_hp, jadwal, catatan, status, dibuat_pada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Menunggu', NOW())");
    if (!$insert) inquiryRespons(false, 'Inquiry gagal disiapkan.', null, 500);
    $insert->bind_param('iissssss', $userId, $carId, $jenis, $nama, $email, $noHp, $jadwal, $catatan);
    if (!$insert->execute()) inquiryRespons(false, 'Inquiry gagal disimpan.', null, 500);
    inquiryRespons(true, 'Permintaan Anda berhasil dikirim.', ['id_inquiry' => $koneksi->insert_id, 'status' => 'Menunggu'], 201);
}

if ($method === 'PUT') {
    cariezWajibAdmin();
    $input = inquiryJson();
    $id = filter_var($input['id_inquiry'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $status = is_string($input['status'] ?? null) ? trim($input['status']) : '';
    if (!$id || !in_array($status, ['Menunggu', 'Dijadwalkan', 'Selesai', 'Ditolak'], true)) {
        inquiryRespons(false, 'ID atau status inquiry tidak valid.', null, 400);
    }
    $check = $koneksi->prepare('SELECT id_inquiry FROM permintaan_inquiry WHERE id_inquiry = ?');
    if (!$check) inquiryRespons(false, 'Inquiry gagal diperiksa.', null, 500);
    $check->bind_param('i', $id);
    if (!$check->execute()) inquiryRespons(false, 'Inquiry gagal diperiksa.', null, 500);
    if (!$check->get_result()->fetch_assoc()) inquiryRespons(false, 'Inquiry tidak ditemukan.', null, 404);
    $update = $koneksi->prepare('UPDATE permintaan_inquiry SET status = ? WHERE id_inquiry = ?');
    if (!$update) inquiryRespons(false, 'Pembaruan status gagal disiapkan.', null, 500);
    $update->bind_param('si', $status, $id);
    if (!$update->execute()) inquiryRespons(false, 'Status inquiry gagal diperbarui.', null, 500);
    inquiryRespons(true, 'Status inquiry berhasil diperbarui.');
}

inquiryRespons(false, 'Metode request tidak diizinkan.', null, 405);
?>
