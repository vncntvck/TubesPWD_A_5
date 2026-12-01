<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';
require_once __DIR__ . '/../config/mobil_foto.php';
require_once __DIR__ . '/../config/mobil_promo.php';

function brosurRespons($ok, $pesan, $data = null, $kode = 200)
{
    http_response_code($kode);
    $hasil = ['status' => $ok, 'pesan' => $pesan];
    if ($data !== null) $hasil['data'] = $data;
    echo json_encode($hasil, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function brosurHargaPromo(array $mobil)
{
    $harga = max(0, (float) ($mobil['harga'] ?? 0));
    $persenDb = max(0, min(100, (float) ($mobil['discount_percent'] ?? 0)));
    $nominalDb = max(0, (float) ($mobil['discount_amount'] ?? 0));
    $diskon = $nominalDb > 0 ? $nominalDb : ($harga * $persenDb / 100);
    $diskon = min($harga, round($diskon, 2));
    $net = max(0, round($harga - $diskon, 2));
    $persenEfektif = $harga > 0 ? round($diskon / $harga * 100, 1) : 0;
    $pokokKredit = $net * 0.70;
    $angsuran = $pokokKredit * (1 + (0.035 * 4)) / 48;
    $mobil['foto_utama'] = cariezFotoMobil($mobil);
    $mobil['discount_percent'] = $persenDb;
    $mobil['discount_amount'] = $nominalDb;
    $mobil['effective_discount_amount'] = $diskon;
    $mobil['effective_discount_percent'] = $persenEfektif;
    $mobil['discounted_price'] = $net;
    $mobil['promo_active'] = $diskon > 0;
    $mobil['estimated_monthly_payment'] = round($angsuran, 2);
    $mobil['monthly_payment_dp_percent'] = 30;
    $mobil['monthly_payment_term_months'] = 48;
    return $mobil;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if (($_GET['summary'] ?? '') === '1') {
        cariezWajibAdmin();
        $sql = "SELECT m.id_mobil AS car_id, m.merek, m.model, m.varian, m.harga, " . cariezKolomPromoMobil($koneksi, 'm') . ",
                       COUNT(br.id_request) AS request_count,
                       MAX(br.created_at) AS latest_request
                FROM brochure_requests br
                INNER JOIN mobil m ON m.id_mobil = br.car_id
                GROUP BY m.id_mobil, m.merek, m.model, m.varian, m.harga,
                         discount_percent, discount_amount, promo_label
                ORDER BY request_count DESC, latest_request DESC";
        $summaryQuery = $koneksi->prepare($sql);
        if (!$summaryQuery || !$summaryQuery->execute()) brosurRespons(false, 'Ringkasan permintaan brosur gagal dimuat.', null, 500);
        $rows = [];
        $result = $summaryQuery->get_result();
        while ($row = $result->fetch_assoc()) {
            $wrapped = brosurHargaPromo($row);
            $rows[] = [
                'car_id' => $wrapped['car_id'], 'merek' => $wrapped['merek'],
                'model' => $wrapped['model'], 'varian' => $wrapped['varian'],
                'harga' => $wrapped['harga'], 'discounted_price' => $wrapped['discounted_price'],
                'effective_discount_amount' => $wrapped['effective_discount_amount'],
                'promo_label' => $wrapped['promo_label'], 'request_count' => $wrapped['request_count'],
                'latest_request' => $wrapped['latest_request']
            ];
        }
        brosurRespons(true, 'Ringkasan brosur berhasil dimuat.', $rows);
    }

    $rawId = $_GET['car_id'] ?? $_GET['id'] ?? '';
    $id = filter_var($rawId, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if (!$id) brosurRespons(false, 'ID mobil tidak valid.', null, 400);
    $promoColumns = cariezKolomPromoMobil($koneksi);
    $query = $koneksi->prepare(
        "SELECT id_mobil, merek, model, varian, tahun_produksi, warna, kapasitas_kursi,
                jenis_transmisi, kapasitas_cc, tenaga_hp, torsi_nm, harga, harga_kredit,
                kondisi, kategori, kilometer, pajak_hingga, plat, deskripsi, foto_utama,
                status, {$promoColumns}
         FROM mobil WHERE id_mobil = ?"
    );
    if (!$query) brosurRespons(false, 'Data mobil gagal disiapkan.', null, 500);
    $query->bind_param('i', $id);
    if (!$query->execute()) brosurRespons(false, 'Data mobil gagal dimuat.', null, 500);
    $mobil = $query->get_result()->fetch_assoc();
    if (!$mobil) brosurRespons(false, 'Mobil tidak ditemukan.', null, 404);
    brosurRespons(true, 'Data brosur berhasil dimuat.', brosurHargaPromo($mobil));
}

if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) brosurRespons(false, 'Format data permintaan tidak valid.', null, 400);
    $carId = filter_var($input['car_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if (!$carId) brosurRespons(false, 'ID mobil tidak valid.', null, 400);

    $name = is_string($input['nama'] ?? null) ? trim($input['nama']) : '';
    $email = is_string($input['email'] ?? null) ? trim($input['email']) : '';
    $phone = is_string($input['no_hp'] ?? null) ? trim($input['no_hp']) : '';
    if (($name !== '' && strlen($name) > 150) || ($email !== '' && (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254)) ||
        ($phone !== '' && !preg_match('/^[0-9+() .-]{8,30}$/', $phone))) {
        brosurRespons(false, 'Data kontak tidak valid.', null, 400);
    }

    $userId = cariezPenggunaLogin();
    if ($userId > 0 && ($name === '' || $email === '' || $phone === '')) {
        $profile = $koneksi->prepare("SELECT username, email, no_tlp AS no_hp, COALESCE(NULLIF(nama_lengkap, ''), username) AS nama_lengkap FROM pengguna WHERE id_pengguna = ? LIMIT 1");
        if (!$profile) brosurRespons(false, 'Data profil gagal diperiksa.', null, 500);
        $profile->bind_param('i', $userId);
        if (!$profile->execute()) brosurRespons(false, 'Data profil gagal diperiksa.', null, 500);
        $profileData = $profile->get_result()->fetch_assoc();
        if ($profileData) {
            if ($name === '') $name = (string) $profileData['nama_lengkap'];
            if ($email === '') $email = (string) $profileData['email'];
            if ($phone === '') $phone = (string) ($profileData['no_hp'] ?? '');
        }
    }
    $userIdDb = $userId > 0 ? $userId : null;

    $car = $koneksi->prepare('SELECT id_mobil FROM mobil WHERE id_mobil = ?');
    if (!$car) brosurRespons(false, 'Mobil gagal diperiksa.', null, 500);
    $car->bind_param('i', $carId);
    if (!$car->execute()) brosurRespons(false, 'Mobil gagal diperiksa.', null, 500);
    if (!$car->get_result()->fetch_assoc()) brosurRespons(false, 'Mobil tidak ditemukan.', null, 404);

    $nameDb = $name !== '' ? $name : null;
    $emailDb = $email !== '' ? $email : null;
    $phoneDb = $phone !== '' ? $phone : null;
    $insert = $koneksi->prepare('INSERT INTO brochure_requests (user_id, car_id, nama, email, no_hp, created_at) VALUES (?, ?, ?, ?, ?, NOW())');
    if (!$insert) brosurRespons(false, 'Riwayat permintaan brosur gagal disiapkan.', null, 500);
    $insert->bind_param('iisss', $userIdDb, $carId, $nameDb, $emailDb, $phoneDb);
    if (!$insert->execute()) brosurRespons(false, 'Riwayat permintaan brosur gagal disimpan.', null, 500);
    brosurRespons(true, 'Permintaan brosur berhasil dicatat.', ['id_request' => $koneksi->insert_id], 201);
}

brosurRespons(false, 'Metode request tidak diizinkan.', null, 405);
?>
