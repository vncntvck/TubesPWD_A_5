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

// GET — ambil semua atau satu transaksi
if ($method === 'GET') {
    $idPenggunaSesi = cariezPenggunaLogin();
    if ($idPenggunaSesi <= 0) kirimRespons(false, 'Silakan login untuk melihat transaksi.', null, 401);
    if (isset($_GET['id'])) {
        $id = (int) $_GET['id'];
        if ($id <= 0) {
            kirimRespons(false, 'ID transaksi tidak valid.', null, 400);
        }
        $query = $koneksi->prepare(
            'SELECT t.*, m.merek, m.model, m.varian, m.foto_utama, p.username, p.email
             FROM transaksi t
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             LEFT JOIN pengguna p ON t.id_pengguna = p.id_pengguna
             WHERE t.id_transaksi = ?'
        );
        if (!$query) kirimRespons(false, 'Riwayat transaksi gagal disiapkan. Pastikan backend/migration.sql sudah diterapkan pada database cariez.', null, 500);
        $query->bind_param('i', $id);
    } elseif (($_GET['me'] ?? '') === '1') {
        $query = $koneksi->prepare(
            'SELECT t.*, m.merek, m.model, m.varian, m.foto_utama
             FROM transaksi t
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             WHERE t.id_pengguna = ?
             ORDER BY t.tanggal_transaksi DESC'
        );
        if (!$query) kirimRespons(false, 'Riwayat transaksi gagal disiapkan. Pastikan backend/migration.sql sudah diterapkan pada database cariez.', null, 500);
        $query->bind_param('i', $idPenggunaSesi);
    } elseif (!cariezAdalahAdmin()) {
        $idPengguna = $idPenggunaSesi;
        $query = $koneksi->prepare(
            'SELECT t.*, m.merek, m.model, m.varian, m.foto_utama
             FROM transaksi t
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             WHERE t.id_pengguna = ?
             ORDER BY t.tanggal_transaksi DESC'
        );
        if (!$query) kirimRespons(false, 'Riwayat transaksi gagal disiapkan. Pastikan backend/migration.sql sudah diterapkan pada database cariez.', null, 500);
        $query->bind_param('i', $idPengguna);
    } elseif (isset($_GET['id_pengguna'])) {
        $idPengguna = (int) $_GET['id_pengguna'];
        $query = $koneksi->prepare(
            'SELECT t.*, m.merek, m.model, m.varian, m.foto_utama FROM transaksi t LEFT JOIN mobil m ON t.id_mobil = m.id_mobil WHERE t.id_pengguna = ? ORDER BY t.tanggal_transaksi DESC'
        );
        if (!$query) kirimRespons(false, 'Riwayat transaksi gagal disiapkan. Pastikan backend/migration.sql sudah diterapkan pada database cariez.', null, 500);
        $query->bind_param('i', $idPengguna);
    } else {
        // Semua transaksi (admin)
        $query = $koneksi->prepare(
            'SELECT t.*, m.merek, m.model, m.varian, m.foto_utama, p.username, p.email
             FROM transaksi t
             LEFT JOIN mobil m ON t.id_mobil = m.id_mobil
             LEFT JOIN pengguna p ON t.id_pengguna = p.id_pengguna
             ORDER BY t.tanggal_transaksi DESC'
        );
        if (!$query) kirimRespons(false, 'Query gagal disiapkan.', null, 500);
    }

    if (!$query->execute()) kirimRespons(false, 'Riwayat transaksi gagal dibaca. Pastikan backend/migration.sql sudah diterapkan pada database cariez.', null, 500);
    $hasil = $query->get_result();
    if (!$hasil) kirimRespons(false, 'Data gagal dibaca.', null, 500);

    $data = [];
    while ($baris = $hasil->fetch_assoc()) {
        if (isset($baris['foto_utama'])) {
            $baris['foto_utama'] = str_replace('\\', '/', $baris['foto_utama']);
        }
        $data[] = $baris;
    }

    if (isset($_GET['id'])) {
        if (!$data) kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404);
        if (!cariezAdalahAdmin() && (int) ($data[0]['id_pengguna'] ?? 0) !== $idPenggunaSesi) {
            kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404);
        }
        kirimRespons(true, 'Detail transaksi berhasil diambil.', $data[0] ?? null);
    }
    kirimRespons(true, 'Data transaksi berhasil diambil.', $data);
}

// POST — buat transaksi baru
if ($method === 'POST') {
    $multipart = stripos($_SERVER['CONTENT_TYPE'] ?? '', 'multipart/form-data') === 0;
    if ($multipart) {
        $data = json_decode($_POST['data'] ?? '', true);
        if (!is_array($data)) kirimRespons(false, 'Data pesanan tidak valid.', null, 400);
    } else {
        $data = ambilInputJson();
    }

    $idPenggunaSesi = cariezPenggunaLogin();
    if ($idPenggunaSesi <= 0) {
        kirimRespons(false, 'Silakan login untuk membuat transaksi.', null, 401);
    }

    $idPengguna  = $idPenggunaSesi;
    $idMobilInput = $data['id_mobil'] ?? '';
    $idMobil = is_scalar($idMobilInput) && ctype_digit((string) $idMobilInput)
        ? (int) $idMobilInput
        : 0;
    $namaMobilInput = $data['nama_mobil'] ?? '';
    $namaMobil = is_string($namaMobilInput) ? trim($namaMobilInput) : '';
    $hargaUnitInput = $data['harga_unit'] ?? null;
    $metodeInput = $data['metode_pembayaran'] ?? '';
    $metodeBayar = is_string($metodeInput) ? trim($metodeInput) : '';
    $catatanPemesan = $data['catatan_pemesan'] ?? null;

    if ($idPengguna <= 0 || $idMobil <= 0 || $namaMobil === '' ||
        !is_numeric($hargaUnitInput) || $metodeBayar === '') {
        kirimRespons(false, 'Identitas unit dan metode pembayaran wajib diisi dengan benar.', null, 400);
    }

    if (!in_array($metodeBayar, ['Virtual Account', 'Transfer Bank', 'QRIS Instan'], true)) {
        kirimRespons(false, 'Metode pembayaran tidak valid.', null, 400);
    }

    if ($catatanPemesan !== null && !is_string($catatanPemesan)) {
        kirimRespons(false, 'Catatan pemesan tidak valid.', null, 400);
    }

    $ktp = null;
    if ($multipart) {
        $namaKtp = trim(is_string($_POST['nama_lengkap'] ?? null) ? $_POST['nama_lengkap'] : '');
        $nik = trim(is_string($_POST['nomor_ktp'] ?? null) ? $_POST['nomor_ktp'] : '');
        $alamatKtp = trim(is_string($_POST['alamat'] ?? null) ? $_POST['alamat'] : '');
        $fileKtp = $_FILES['bukti_ktp'] ?? null;
        if ($namaKtp === '' || strlen($namaKtp) > 150 || $alamatKtp === '' || strlen($alamatKtp) > 2000 || !preg_match('/^\d{16}$/', $nik)) {
            kirimRespons(false, 'Nama, alamat, dan NIK 16 digit wajib valid.', null, 400);
        }
        if (!is_array($fileKtp) || ($fileKtp['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK ||
            !isset($fileKtp['tmp_name'], $fileKtp['size']) || !is_uploaded_file($fileKtp['tmp_name']) ||
            $fileKtp['size'] <= 0 || $fileKtp['size'] > 5 * 1024 * 1024) {
            kirimRespons(false, 'KTP wajib dipilih dan ukurannya maksimal 5 MB.', null, 400);
        }
        $mimeKtp = (new finfo(FILEINFO_MIME_TYPE))->file($fileKtp['tmp_name']);
        if (!in_array($mimeKtp, ['image/jpeg', 'image/png'], true)) kirimRespons(false, 'KTP harus berformat JPG atau PNG.', null, 400);
        $dataKtp = file_get_contents($fileKtp['tmp_name']);
        if (!is_string($dataKtp) || strlen($dataKtp) !== $fileKtp['size']) kirimRespons(false, 'File KTP gagal dibaca.', null, 500);
        $ktp = ['nama' => $namaKtp, 'nik' => $nik, 'alamat' => $alamatKtp, 'data' => $dataKtp, 'mime' => $mimeKtp];
    }

    if (!$koneksi->begin_transaction()) {
        kirimRespons(false, 'Transaksi database gagal dimulai.', null, 500);
    }

    $mobilQuery = $koneksi->prepare(
        "SELECT merek, model, varian, harga
         FROM mobil
         WHERE id_mobil = ? AND status = 'Tersedia'
         FOR UPDATE"
    );
    if (!$mobilQuery) {
        $koneksi->rollback();
        kirimRespons(false, 'Data unit gagal diperiksa.', null, 500);
    }
    $mobilQuery->bind_param('i', $idMobil);
    if (!$mobilQuery->execute()) {
        $koneksi->rollback();
        kirimRespons(false, 'Data unit gagal diperiksa.', null, 500);
    }
    $mobil = $mobilQuery->get_result()->fetch_assoc();
    if (!$mobil) {
        $koneksi->rollback();
        kirimRespons(false, 'Unit tidak tersedia atau sudah dipesan.', null, 409);
    }

    // A unit row lock serializes concurrent orders. Keep the active-order check
    // in the same transaction so its status is not dependent on the browser.
    $pesananAktifQuery = $koneksi->prepare(
        "SELECT id_transaksi FROM transaksi
         WHERE id_mobil = ? AND status IN ('Menunggu', 'Diproses')
         LIMIT 1 FOR UPDATE"
    );
    if (!$pesananAktifQuery) {
        $koneksi->rollback();
        kirimRespons(false, 'Status pemesanan unit gagal diperiksa.', null, 500);
    }
    $pesananAktifQuery->bind_param('i', $idMobil);
    if (!$pesananAktifQuery->execute()) {
        $koneksi->rollback();
        kirimRespons(false, 'Status pemesanan unit gagal diperiksa.', null, 500);
    }
    if ($pesananAktifQuery->get_result()->fetch_assoc()) {
        $koneksi->rollback();
        kirimRespons(false, 'Unit sudah memiliki pesanan aktif.', null, 409);
    }

    $namaUnitDatabase = implode(' ', array_filter([
        $mobil['merek'],
        $mobil['model'],
        $mobil['varian']
    ], function ($bagian) {
        return $bagian !== null && trim((string) $bagian) !== '';
    }));
    if ($namaMobil !== $namaUnitDatabase ||
        (int) round((float) $hargaUnitInput * 100) !== (int) round((float) $mobil['harga'] * 100)) {
        $koneksi->rollback();
        kirimRespons(false, 'Data unit berubah. Muat ulang halaman dan pilih unit kembali.', null, 409);
    }

    $biayaAdmin = 2500000.00;
    $totalHarga = (float) $mobil['harga'] + $biayaAdmin;
    $uangMuka = round($totalHarga * 0.20, 2);
    $status = 'Menunggu';

    $query = $koneksi->prepare(
        'INSERT INTO transaksi (id_pengguna, id_mobil, metode_pembayaran, total_harga, uang_muka, status, catatan_pemesan, tanggal_transaksi)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())'
    );
    if (!$query) {
        $koneksi->rollback();
        kirimRespons(false, 'Query gagal disiapkan.', null, 500);
    }

    $query->bind_param('iisddss', $idPengguna, $idMobil, $metodeBayar, $totalHarga, $uangMuka, $status, $catatanPemesan);
    if (!$query->execute()) {
        $koneksi->rollback();
        kirimRespons(false, 'Transaksi gagal disimpan.', null, 500);
    }
    $idTransaksi = $koneksi->insert_id;

    // Persist identity data and transaction in the same DB transaction.
    // If any write fails, neither the order nor the uploaded KTP is committed.
    if ($ktp !== null) {
        $ktpNama = $ktp['nama'];
        $ktpNik = $ktp['nik'];
        $ktpAlamat = $ktp['alamat'];
        $ktpBlob = $ktp['data'];
        $ktpMime = $ktp['mime'];
        $pembeliQuery = $koneksi->prepare('SELECT id_pembeli FROM pembeli WHERE id_pengguna = ? LIMIT 1 FOR UPDATE');
        if (!$pembeliQuery) { $koneksi->rollback(); kirimRespons(false, 'Profil pembeli gagal disiapkan.', null, 500); }
        $pembeliQuery->bind_param('i', $idPengguna);
        if (!$pembeliQuery->execute()) { $koneksi->rollback(); kirimRespons(false, 'Profil pembeli gagal diperiksa.', null, 500); }
        $pembeliLama = $pembeliQuery->get_result()->fetch_assoc();
        if ($pembeliLama) {
            $idPembeli = (int) $pembeliLama['id_pembeli'];
            $simpanKtp = $koneksi->prepare("UPDATE pembeli SET nama_lengkap = ?, nik = ?, alamat = ?, foto_ktp = NULL, foto_ktp_data = ?, foto_ktp_mime = ?, status_verifikasi = 'Menunggu' WHERE id_pembeli = ?");
            if ($simpanKtp) $simpanKtp->bind_param('sssbsi', $ktpNama, $ktpNik, $ktpAlamat, $ktpBlob, $ktpMime, $idPembeli);
            $blobIndex = 3;
        } else {
            $simpanKtp = $koneksi->prepare("INSERT INTO pembeli (id_pengguna, nama_lengkap, nik, alamat, foto_ktp_data, foto_ktp_mime, status_verifikasi) VALUES (?, ?, ?, ?, ?, ?, 'Menunggu')");
            if ($simpanKtp) $simpanKtp->bind_param('isssbs', $idPengguna, $ktpNama, $ktpNik, $ktpAlamat, $ktpBlob, $ktpMime);
            $blobIndex = 4;
        }
        if (!$simpanKtp || !$simpanKtp->send_long_data($blobIndex, $ktp['data']) || !$simpanKtp->execute()) {
            $kodeError = $simpanKtp ? $simpanKtp->errno : $koneksi->errno;
            $koneksi->rollback();
            kirimRespons(false, $kodeError === 1062 ? 'Nomor KTP sudah digunakan akun lain.' : 'Data KTP gagal disimpan; pesanan tidak dibuat.', null, $kodeError === 1062 ? 409 : 500);
        }
    }
    $kunciUnit = $koneksi->prepare("UPDATE mobil SET status = 'Dipesan' WHERE id_mobil = ? AND status = 'Tersedia'");
    if (!$kunciUnit) {
        $koneksi->rollback();
        kirimRespons(false, 'Status unit gagal diperbarui.', null, 500);
    }
    $kunciUnit->bind_param('i', $idMobil);
    if (!$kunciUnit->execute() || $kunciUnit->affected_rows !== 1) {
        $koneksi->rollback();
        kirimRespons(false, 'Unit sudah berubah status. Muat ulang katalog.', null, 409);
    }
    if (!$koneksi->commit()) {
        $koneksi->rollback();
        kirimRespons(false, 'Transaksi gagal disimpan.', null, 500);
    }

    kirimRespons(true, 'Transaksi berhasil dibuat.', [
        'id_transaksi' => $idTransaksi,
        'id_mobil' => $idMobil,
        'total_harga' => $totalHarga,
        'uang_muka' => $uangMuka
    ], 201);
}

// PUT — update status transaksi
if ($method === 'PUT') {
    cariezWajibLogin();
    $data = ambilInputJson();
    $id   = (int) ($data['id_transaksi'] ?? 0);
    if ($id <= 0) kirimRespons(false, 'ID transaksi wajib diisi.', null, 400);

    $status = trim($data['status'] ?? '');
    if ($status === '') kirimRespons(false, 'Status wajib diisi.', null, 400);

    $allowed = ['Menunggu', 'Diproses', 'Selesai', 'Dibatalkan'];
    if (!in_array($status, $allowed)) {
        kirimRespons(false, 'Status tidak valid.', null, 400);
    }

    $pemilikTransaksi = $koneksi->prepare('SELECT id_mobil FROM transaksi WHERE id_transaksi = ?');
    if (!$pemilikTransaksi) kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500);
    $pemilikTransaksi->bind_param('i', $id);
    if (!$pemilikTransaksi->execute()) kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500);
    $transaksiAwal = $pemilikTransaksi->get_result()->fetch_assoc();
    if (!$transaksiAwal) kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404);
    $idMobil = (int) $transaksiAwal['id_mobil'];

    if (!$koneksi->begin_transaction()) kirimRespons(false, 'Pembaruan status gagal dimulai.', null, 500);
    $unitLock = $koneksi->prepare('SELECT status FROM mobil WHERE id_mobil = ? FOR UPDATE');
    if (!$unitLock) { $koneksi->rollback(); kirimRespons(false, 'Status unit gagal diperiksa.', null, 500); }
    $unitLock->bind_param('i', $idMobil);
    if (!$unitLock->execute()) { $koneksi->rollback(); kirimRespons(false, 'Status unit gagal diperiksa.', null, 500); }
    $unit = $unitLock->get_result()->fetch_assoc();
    if (!$unit) { $koneksi->rollback(); kirimRespons(false, 'Unit transaksi tidak ditemukan.', null, 404); }

    $transaksiLock = $koneksi->prepare('SELECT id_mobil, id_pengguna, status FROM transaksi WHERE id_transaksi = ? FOR UPDATE');
    if (!$transaksiLock) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal dikunci.', null, 500); }
    $transaksiLock->bind_param('i', $id);
    if (!$transaksiLock->execute()) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal dikunci.', null, 500); }
    $transaksi = $transaksiLock->get_result()->fetch_assoc();
    if (!$transaksi || (int) $transaksi['id_mobil'] !== $idMobil) { $koneksi->rollback(); kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404); }
    $admin = cariezAdalahAdmin();
    if (!$admin && ((int) $transaksi['id_pengguna'] !== cariezPenggunaLogin() || $transaksi['status'] !== 'Diproses' || $status !== 'Selesai')) {
        $koneksi->rollback();
        kirimRespons(false, 'Status ini tidak dapat diubah oleh akun Anda.', null, 403);
    }

    if (in_array($status, ['Menunggu', 'Diproses'], true)) {
        if ($unit['status'] === 'Terjual') { $koneksi->rollback(); kirimRespons(false, 'Unit sudah berstatus terjual.', null, 409); }
        $aktifLain = $koneksi->prepare("SELECT id_transaksi FROM transaksi WHERE id_mobil = ? AND id_transaksi <> ? AND status IN ('Menunggu', 'Diproses') LIMIT 1 FOR UPDATE");
        if (!$aktifLain) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
        $aktifLain->bind_param('ii', $idMobil, $id);
        if (!$aktifLain->execute()) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
        if ($aktifLain->get_result()->fetch_assoc()) { $koneksi->rollback(); kirimRespons(false, 'Unit sudah memiliki pesanan aktif lain.', null, 409); }
        $setUnit = $koneksi->prepare("UPDATE mobil SET status = 'Dipesan' WHERE id_mobil = ?");
    } elseif ($status === 'Dibatalkan') {
        $aktifLain = $koneksi->prepare("SELECT id_transaksi FROM transaksi WHERE id_mobil = ? AND id_transaksi <> ? AND status IN ('Menunggu', 'Diproses') LIMIT 1 FOR UPDATE");
        if (!$aktifLain) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
        $aktifLain->bind_param('ii', $idMobil, $id);
        if (!$aktifLain->execute()) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
        if ($aktifLain->get_result()->fetch_assoc()) {
            $koneksi->rollback();
            kirimRespons(false, 'Unit tetap dipesan karena masih memiliki pesanan aktif lain.', null, 409);
        }
        $setUnit = $unit['status'] === 'Terjual'
            ? null
            : $koneksi->prepare("UPDATE mobil SET status = 'Tersedia' WHERE id_mobil = ? AND status <> 'Terjual'");
    } else {
        $setUnit = $koneksi->prepare("UPDATE mobil SET status = 'Terjual' WHERE id_mobil = ?");
    }
    if (!$setUnit && !($status === 'Dibatalkan' && $unit['status'] === 'Terjual')) {
        $koneksi->rollback();
        kirimRespons(false, 'Pembaruan status unit gagal disiapkan.', null, 500);
    }
    if ($setUnit) {
        $setUnit->bind_param('i', $idMobil);
        if (!$setUnit->execute()) { $koneksi->rollback(); kirimRespons(false, 'Status unit gagal diperbarui.', null, 500); }
    }

    $setTransaksi = $koneksi->prepare('UPDATE transaksi SET status = ? WHERE id_transaksi = ?');
    if (!$setTransaksi) { $koneksi->rollback(); kirimRespons(false, 'Pembaruan transaksi gagal disiapkan.', null, 500); }
    $setTransaksi->bind_param('si', $status, $id);
    if (!$setTransaksi->execute()) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal diperbarui.', null, 500); }
    if (!$koneksi->commit()) { $koneksi->rollback(); kirimRespons(false, 'Pembaruan status gagal disimpan.', null, 500); }
    kirimRespons(true, 'Status transaksi dan unit berhasil diperbarui.');
}

// DELETE
if ($method === 'DELETE') {
    cariezWajibAdmin();
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        $data = ambilInputJson();
        $id   = (int) ($data['id_transaksi'] ?? 0);
    }
    if ($id <= 0) kirimRespons(false, 'ID transaksi wajib diisi.', null, 400);

    $cek = $koneksi->prepare('SELECT id_mobil FROM transaksi WHERE id_transaksi = ?');
    if (!$cek) kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500);
    $cek->bind_param('i', $id);
    if (!$cek->execute()) kirimRespons(false, 'Transaksi gagal diperiksa.', null, 500);
    $awal = $cek->get_result()->fetch_assoc();
    if (!$awal) kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404);
    $idMobil = (int) $awal['id_mobil'];

    if (!$koneksi->begin_transaction()) kirimRespons(false, 'Penghapusan transaksi gagal dimulai.', null, 500);
    $unitLock = $koneksi->prepare('SELECT id_mobil, status FROM mobil WHERE id_mobil = ? FOR UPDATE');
    if (!$unitLock) { $koneksi->rollback(); kirimRespons(false, 'Unit gagal dikunci.', null, 500); }
    $unitLock->bind_param('i', $idMobil);
    if (!$unitLock->execute()) { $koneksi->rollback(); kirimRespons(false, 'Unit gagal dikunci.', null, 500); }
    $unit = $unitLock->get_result()->fetch_assoc();
    if (!$unit) { $koneksi->rollback(); kirimRespons(false, 'Unit transaksi tidak ditemukan.', null, 404); }
    $transaksiLock = $koneksi->prepare('SELECT id_mobil, status FROM transaksi WHERE id_transaksi = ? FOR UPDATE');
    if (!$transaksiLock) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal dikunci.', null, 500); }
    $transaksiLock->bind_param('i', $id);
    if (!$transaksiLock->execute()) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal dikunci.', null, 500); }
    $transaksi = $transaksiLock->get_result()->fetch_assoc();
    if (!$transaksi || (int) $transaksi['id_mobil'] !== $idMobil) { $koneksi->rollback(); kirimRespons(false, 'Transaksi tidak ditemukan.', null, 404); }

    $aktif = $koneksi->prepare("SELECT id_transaksi FROM transaksi WHERE id_mobil = ? AND id_transaksi <> ? AND status IN ('Menunggu', 'Diproses') LIMIT 1 FOR UPDATE");
    if (!$aktif) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif gagal diperiksa.', null, 500); }
    $aktif->bind_param('ii', $idMobil, $id);
    if (!$aktif->execute()) { $koneksi->rollback(); kirimRespons(false, 'Pesanan aktif gagal diperiksa.', null, 500); }
    if (!$aktif->get_result()->fetch_assoc() && $unit['status'] !== 'Terjual') {
        $tersedia = $koneksi->prepare("UPDATE mobil SET status = 'Tersedia' WHERE id_mobil = ? AND status <> 'Terjual'");
        if (!$tersedia) { $koneksi->rollback(); kirimRespons(false, 'Status unit gagal diperbarui.', null, 500); }
        $tersedia->bind_param('i', $idMobil);
        if (!$tersedia->execute()) { $koneksi->rollback(); kirimRespons(false, 'Status unit gagal diperbarui.', null, 500); }
    }
    $query = $koneksi->prepare('DELETE FROM transaksi WHERE id_transaksi = ?');
    if (!$query) { $koneksi->rollback(); kirimRespons(false, 'Query gagal disiapkan.', null, 500); }
    $query->bind_param('i', $id);
    if (!$query->execute() || $query->affected_rows !== 1) { $koneksi->rollback(); kirimRespons(false, 'Transaksi gagal dihapus.', null, 500); }
    if (!$koneksi->commit()) { $koneksi->rollback(); kirimRespons(false, 'Penghapusan transaksi gagal disimpan.', null, 500); }
    kirimRespons(true, 'Transaksi berhasil dihapus.');
}

kirimRespons(false, 'Metode request tidak diizinkan.', null, 405);
?>
