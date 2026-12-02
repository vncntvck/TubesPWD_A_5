<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';

function kirimRespons($status, $pesan, $data = null, $kodeHttp = 200)
{
    http_response_code($kodeHttp);
    $respons = ['status' => $status, 'pesan' => $pesan];
    if ($data !== null) {
        $respons['data'] = $data;
    }
    echo json_encode($respons, JSON_UNESCAPED_UNICODE);
    exit;
}

function ambilInputJson()
{
    $input = json_decode(file_get_contents('php://input'), true);
    return is_array($input) ? $input : [];
}

$method = $_SERVER['REQUEST_METHOD'];

// GET — ambil semua atau satu pembayaran
if ($method === 'GET') {
    $idPenggunaSesi = cariezPenggunaLogin();
    if ($idPenggunaSesi <= 0) kirimRespons(false, 'Silakan login untuk melihat pembayaran.', null, 401);
    if (isset($_GET['id'])) {
        $id = (int) $_GET['id'];
        if ($id <= 0) kirimRespons(false, 'ID pembayaran tidak valid.', null, 400);

        $query = $koneksi->prepare(
            'SELECT pb.*, t.id_pengguna, t.id_mobil, t.total_harga, m.merek, m.model, m.varian, p.username
             FROM pembayaran pb
             LEFT JOIN transaksi t ON pb.id_transaksi = t.id_transaksi
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             LEFT JOIN pengguna p ON t.id_pengguna = p.id_pengguna
             WHERE pb.id_pembayaran = ?'
        );
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
        $query->bind_param('i', $id);
    } elseif (($_GET['me'] ?? '') === '1') {
        $query = $koneksi->prepare(
            'SELECT pb.*
             FROM pembayaran pb
             INNER JOIN transaksi t ON pb.id_transaksi = t.id_transaksi
             WHERE t.id_pengguna = ?
             ORDER BY pb.tanggal_pembayaran DESC'
        );
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
        $query->bind_param('i', $idPenggunaSesi);
    } elseif (!cariezAdalahAdmin()) {
        $query = $koneksi->prepare('SELECT pb.* FROM pembayaran pb INNER JOIN transaksi t ON pb.id_transaksi = t.id_transaksi WHERE t.id_pengguna = ? ORDER BY pb.tanggal_pembayaran DESC');
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
        $query->bind_param('i', $idPenggunaSesi);
    } elseif (isset($_GET['id_transaksi'])) {
        $idTransaksi = (int) $_GET['id_transaksi'];
        $query = $koneksi->prepare(
            'SELECT * FROM pembayaran WHERE id_transaksi = ? ORDER BY tanggal_pembayaran DESC'
        );
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
        $query->bind_param('i', $idTransaksi);
    } else {
        // Semua pembayaran (admin)
        $query = $koneksi->prepare(
            'SELECT pb.*, t.id_pengguna, t.id_mobil, t.total_harga, m.merek, m.model, p.username
             FROM pembayaran pb
             LEFT JOIN transaksi t ON pb.id_transaksi = t.id_transaksi
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             LEFT JOIN pengguna p ON t.id_pengguna = p.id_pengguna
             ORDER BY pb.tanggal_pembayaran DESC'
        );
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
    }

    if (!$query->execute()) kirimRespons(false, 'Data gagal diambil.', null, 500);
    $hasil = $query->get_result();
    if (!$hasil) kirimRespons(false, 'Data gagal dibaca.', null, 500);

    $data = [];
    while ($baris = $hasil->fetch_assoc()) {
        $data[] = $baris;
    }

    if (isset($_GET['id'])) {
        if (!$data) kirimRespons(false, 'Pembayaran tidak ditemukan.', null, 404);
        if (!cariezAdalahAdmin() && (int) ($data[0]['id_pengguna'] ?? 0) !== $idPenggunaSesi) {
            kirimRespons(false, 'Pembayaran tidak ditemukan.', null, 404);
        }
        kirimRespons(true, 'Detail pembayaran berhasil diambil.', $data[0] ?? null);
    }
    kirimRespons(true, 'Data pembayaran berhasil diambil.', $data);
}

// POST — catat pembayaran baru
if ($method === 'POST') {
    cariezWajibLogin();
    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') !== 0) {
        kirimRespons(false, 'Pembayaran harus menyertakan file bukti.', null, 400);
    }
    $idTransaksi = filter_var($_POST['id_transaksi'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $jumlahInput = $_POST['jumlah_pembayaran'] ?? null;
    $metodeBayar = is_string($_POST['metode_pembayaran'] ?? null) ? trim($_POST['metode_pembayaran']) : '';
    $file = $_FILES['file_bukti'] ?? null;
    if (!$idTransaksi || !is_scalar($jumlahInput) || !is_numeric($jumlahInput) || $metodeBayar === '') {
        kirimRespons(false, 'Transaksi, nominal, dan metode pembayaran wajib valid.', null, 400);
    }
    $jumlahCents = (int) round((float) $jumlahInput * 100);
    if ($jumlahCents <= 0 || abs((float) $jumlahInput * 100 - $jumlahCents) > 0.00001) {
        kirimRespons(false, 'Nominal pembayaran harus lebih besar dari nol dengan maksimal dua desimal.', null, 400);
    }
    if (!in_array($metodeBayar, ['Virtual Account', 'Transfer Bank', 'QRIS Instan'], true)) {
        kirimRespons(false, 'Metode pembayaran tidak valid.', null, 400);
    }
    if (!is_array($file) || ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK ||
        !isset($file['tmp_name'], $file['size']) || !is_uploaded_file($file['tmp_name']) ||
        $file['size'] <= 0 || $file['size'] > 10 * 1024 * 1024) {
        kirimRespons(false, 'Bukti pembayaran wajib dipilih dan maksimal 10 MB.', null, 400);
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);
    if (!in_array($mime, ['application/pdf', 'image/jpeg', 'image/png'], true)) {
        kirimRespons(false, 'Bukti harus berformat PDF, JPG, atau PNG.', null, 400);
    }
    $fileData = file_get_contents($file['tmp_name']);
    if (!is_string($fileData) || strlen($fileData) !== $file['size']) kirimRespons(false, 'File bukti gagal dibaca.', null, 500);

    if (!$koneksi->begin_transaction()) kirimRespons(false, 'Pembayaran gagal dimulai.', null, 500);
    $orderQuery = $koneksi->prepare('SELECT id_pengguna, total_harga, status FROM transaksi WHERE id_transaksi = ? FOR UPDATE');
    if (!$orderQuery) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500); }
    $orderQuery->bind_param('i', $idTransaksi);
    if (!$orderQuery->execute()) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500); }
    $order = $orderQuery->get_result()->fetch_assoc();
    if (!$order || (int) $order['id_pengguna'] !== cariezPenggunaLogin()) {
        $koneksi->rollback(); kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404);
    }
    if ($order['status'] === 'Dibatalkan') { $koneksi->rollback(); kirimRespons(false, 'Transaksi yang dibatalkan tidak dapat dibayar.', null, 409); }

    $sumQuery = $koneksi->prepare("SELECT COALESCE(SUM(jumlah_pembayaran), 0) AS jumlah FROM pembayaran WHERE id_transaksi = ? AND status IN ('Menunggu', 'Dikonfirmasi')");
    if (!$sumQuery) { $koneksi->rollback(); kirimRespons(false, 'Riwayat pembayaran gagal diperiksa.', null, 500); }
    $sumQuery->bind_param('i', $idTransaksi);
    if (!$sumQuery->execute()) { $koneksi->rollback(); kirimRespons(false, 'Riwayat pembayaran gagal diperiksa.', null, 500); }
    $dibayarCents = (int) round((float) $sumQuery->get_result()->fetch_assoc()['jumlah'] * 100);
    $totalCents = (int) round((float) $order['total_harga'] * 100);
    $sisaCents = max(0, $totalCents - $dibayarCents);
    if ($jumlahCents > $sisaCents) {
        $koneksi->rollback(); kirimRespons(false, 'Nominal melebihi sisa tagihan sebesar Rp ' . number_format($sisaCents / 100, 0, ',', '.'), null, 409);
    }
    $pendingQuery = $koneksi->prepare("SELECT id_pembayaran FROM pembayaran WHERE id_transaksi = ? AND status = 'Menunggu' LIMIT 1");
    if (!$pendingQuery) { $koneksi->rollback(); kirimRespons(false, 'Status pembayaran gagal diperiksa.', null, 500); }
    $pendingQuery->bind_param('i', $idTransaksi);
    if (!$pendingQuery->execute()) { $koneksi->rollback(); kirimRespons(false, 'Status pembayaran gagal diperiksa.', null, 500); }
    if ($pendingQuery->get_result()->fetch_assoc()) {
        $koneksi->rollback(); kirimRespons(false, 'Pembayaran sebelumnya masih menunggu verifikasi.', null, 409);
    }

    $jumlah = $jumlahCents / 100;
    $status = 'Menunggu';
    $insert = $koneksi->prepare('INSERT INTO pembayaran (id_transaksi, jumlah_pembayaran, metode_pembayaran, bukti_pembayaran, status, tanggal_pembayaran) VALUES (?, ?, ?, NULL, ?, NOW())');
    if (!$insert) { $koneksi->rollback(); kirimRespons(false, 'Record pembayaran gagal disiapkan.', null, 500); }
    $insert->bind_param('idss', $idTransaksi, $jumlah, $metodeBayar, $status);
    if (!$insert->execute()) { $koneksi->rollback(); kirimRespons(false, 'Record pembayaran gagal disimpan.', null, 500); }
    $idPembayaran = $koneksi->insert_id;

    $proof = $koneksi->prepare('INSERT INTO bukti_pembayaran (id_pembayaran, nomor_bukti, file_bukti_data, file_bukti_mime, tanggal_terbit, keterangan) VALUES (?, NULL, ?, ?, NOW(), NULL)');
    if (!$proof) { $koneksi->rollback(); kirimRespons(false, 'Penyimpanan file bukti gagal disiapkan. Pastikan migration_file_blobs.sql sudah diterapkan.', null, 500); }
    $proof->bind_param('ibs', $idPembayaran, $fileData, $mime);
    if (!$proof->send_long_data(1, $fileData) || !$proof->execute()) {
        $koneksi->rollback(); kirimRespons(false, 'File bukti gagal disimpan; record pembayaran dibatalkan.', null, 500);
    }
    $idBukti = $koneksi->insert_id;
    $urlBukti = 'lihat_berkas.php?jenis=bukti&id=' . $idBukti;
    $link = $koneksi->prepare('UPDATE pembayaran SET bukti_pembayaran = ? WHERE id_pembayaran = ?');
    if (!$link) { $koneksi->rollback(); kirimRespons(false, 'Tautan bukti gagal disiapkan.', null, 500); }
    $link->bind_param('si', $urlBukti, $idPembayaran);
    if (!$link->execute() || !$koneksi->commit()) { $koneksi->rollback(); kirimRespons(false, 'Pembayaran dan bukti gagal disimpan.', null, 500); }

    kirimRespons(true, 'Pembayaran dan bukti berhasil dikirim untuk verifikasi.', [
        'id_pembayaran' => $idPembayaran, 'status' => $status,
        'jumlah_pembayaran' => $jumlah, 'sisa_tagihan' => ($sisaCents - $jumlahCents) / 100
    ], 201);
}

// PUT — update status pembayaran
if ($method === 'PUT') {
    cariezWajibAdmin();
    $data = ambilInputJson();
    $id   = (int) ($data['id_pembayaran'] ?? 0);
    if ($id <= 0) kirimRespons(false, 'ID pembayaran wajib diisi.', null, 400);

    $status = trim($data['status'] ?? '');
    if ($status === '') kirimRespons(false, 'Status wajib diisi.', null, 400);

    $allowed = ['Menunggu', 'Dikonfirmasi', 'Ditolak'];
    if (!in_array($status, $allowed)) {
        kirimRespons(false, 'Status tidak valid.', null, 400);
    }

    if (!$koneksi->begin_transaction()) kirimRespons(false, 'Pembaruan pembayaran gagal dimulai.', null, 500);
    $cek = $koneksi->prepare('SELECT id_pembayaran FROM pembayaran WHERE id_pembayaran = ? FOR UPDATE');
    if (!$cek) { $koneksi->rollback(); kirimRespons(false, 'Pembayaran gagal diperiksa.', null, 500); }
    $cek->bind_param('i', $id);
    if (!$cek->execute()) { $koneksi->rollback(); kirimRespons(false, 'Pembayaran gagal diperiksa.', null, 500); }
    if (!$cek->get_result()->fetch_assoc()) { $koneksi->rollback(); kirimRespons(false, 'Pembayaran tidak ditemukan.', null, 404); }

    $query = $koneksi->prepare('UPDATE pembayaran SET status = ? WHERE id_pembayaran = ?');
    if (!$query) { $koneksi->rollback(); kirimRespons(false, 'Query gagal disiapkan.', null, 500); }
    $query->bind_param('si', $status, $id);
    if (!$query->execute()) { $koneksi->rollback(); kirimRespons(false, 'Status pembayaran gagal diperbarui.', null, 500); }
    if (!$koneksi->commit()) { $koneksi->rollback(); kirimRespons(false, 'Status pembayaran gagal disimpan.', null, 500); }
    kirimRespons(true, 'Status pembayaran berhasil diperbarui.');
}

kirimRespons(false, 'Metode request tidak diizinkan.', null, 405);
?>
