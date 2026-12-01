<?php
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';

function responsMobilEdit($ok, $pesan, $data = null, $kode = 200)
{
    http_response_code($kode);
    $result = ['status' => $ok, 'pesan' => $pesan];
    if ($data !== null) $result['data'] = $data;
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
    exit;
}

cariezWajibAdmin();
if ($_SERVER['REQUEST_METHOD'] !== 'PUT') responsMobilEdit(false, 'Metode request tidak diizinkan.', null, 405);
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) responsMobilEdit(false, 'Format data tidak valid.', null, 400);

$id = filter_var($input['id_mobil'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
$harga = $input['harga'] ?? null;
$hargaKreditInput = $input['harga_kredit'] ?? '';
$tahunInput = $input['tahun_produksi'] ?? '';
$kilometerInput = $input['kilometer'] ?? '';
$ccInput = $input['kapasitas_cc'] ?? '';
$tenagaInput = $input['tenaga_hp'] ?? '';
$torsiInput = $input['torsi_nm'] ?? '';
$kursiInput = $input['kapasitas_kursi'] ?? '';
$diskonPersenInput = $input['discount_percent'] ?? 0;
$diskonNominalInput = $input['discount_amount'] ?? 0;
$labelPromo = is_string($input['promo_label'] ?? null) ? trim($input['promo_label']) : '';
$warna = is_string($input['warna'] ?? null) ? trim($input['warna']) : '';
$transmisi = is_string($input['jenis_transmisi'] ?? null) ? trim($input['jenis_transmisi']) : '';
$kondisi = is_string($input['kondisi'] ?? null) ? trim($input['kondisi']) : '';
$kategori = is_string($input['kategori'] ?? null) ? trim($input['kategori']) : '';
$status = is_string($input['status'] ?? null) ? trim($input['status']) : '';

function angkaNullable($value, $integer = false)
{
    if ($value === null || $value === '') return null;
    if (!is_scalar($value) || !is_numeric($value)) return false;
    $number = (float) $value;
    if (!is_finite($number) || $number < 0 || ($integer && floor($number) !== $number)) return false;
    return $integer ? (int) $number : $number;
}

$hargaKredit = angkaNullable($hargaKreditInput);
$tahun = angkaNullable($tahunInput, true);
$kilometer = angkaNullable($kilometerInput, true);
$cc = angkaNullable($ccInput, true);
$tenaga = angkaNullable($tenagaInput);
$torsi = angkaNullable($torsiInput);
$kursi = angkaNullable($kursiInput, true);
$diskonPersen = angkaNullable($diskonPersenInput);
$diskonNominal = angkaNullable($diskonNominalInput);
if (!$id || !is_numeric($harga) || !is_finite((float) $harga) || (float) $harga <= 0 ||
    $hargaKredit === false || $tahun === false || $kilometer === false || $cc === false ||
    $tenaga === false || $torsi === false || $kursi === false || $diskonPersen === false || $diskonNominal === false ||
    $diskonPersen > 100 || $diskonNominal > (float) $harga || strlen($labelPromo) > 120) {
    responsMobilEdit(false, 'Harga dan spesifikasi numerik harus diisi dengan format yang valid.', null, 400);
}
if (strlen($warna) > 60 || strlen($transmisi) > 60 || strlen($kondisi) > 40 || strlen($kategori) > 80 ||
    !in_array($status, ['Tersedia', 'Dipesan', 'Terjual'], true)) {
    responsMobilEdit(false, 'Status atau panjang data spesifikasi tidak valid.', null, 400);
}

if (!$koneksi->begin_transaction()) responsMobilEdit(false, 'Pembaruan unit gagal dimulai.', null, 500);
$unitLock = $koneksi->prepare('SELECT id_mobil FROM mobil WHERE id_mobil = ? FOR UPDATE');
if (!$unitLock) { $koneksi->rollback(); responsMobilEdit(false, 'Unit gagal diperiksa.', null, 500); }
$unitLock->bind_param('i', $id);
if (!$unitLock->execute()) { $koneksi->rollback(); responsMobilEdit(false, 'Unit gagal diperiksa.', null, 500); }
if (!$unitLock->get_result()->fetch_assoc()) { $koneksi->rollback(); responsMobilEdit(false, 'Unit tidak ditemukan.', null, 404); }

if ($status !== 'Dipesan') {
    $aktif = $koneksi->prepare("SELECT id_transaksi FROM transaksi WHERE id_mobil = ? AND status IN ('Menunggu', 'Diproses') LIMIT 1 FOR UPDATE");
    if (!$aktif) { $koneksi->rollback(); responsMobilEdit(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
    $aktif->bind_param('i', $id);
    if (!$aktif->execute()) { $koneksi->rollback(); responsMobilEdit(false, 'Pesanan aktif unit gagal diperiksa.', null, 500); }
    if ($aktif->get_result()->fetch_assoc()) {
        $koneksi->rollback();
        responsMobilEdit(false, 'Status Tersedia/Terjual tidak dapat diterapkan karena unit masih memiliki transaksi aktif.', null, 409);
    }
}

$sql = 'UPDATE mobil SET harga = ?, harga_kredit = ?, tahun_produksi = ?, warna = ?, jenis_transmisi = ?, kilometer = ?, kondisi = ?, kategori = ?, kapasitas_cc = ?, tenaga_hp = ?, torsi_nm = ?, kapasitas_kursi = ?, status = ?, discount_percent = ?, discount_amount = ?, promo_label = ? WHERE id_mobil = ?';
$update = $koneksi->prepare($sql);
if (!$update) { $koneksi->rollback(); responsMobilEdit(false, 'Query pembaruan unit gagal disiapkan.', null, 500); }
$harga = (float) $harga;
$update->bind_param('ddississiddisddsi', $harga, $hargaKredit, $tahun, $warna, $transmisi, $kilometer, $kondisi, $kategori, $cc, $tenaga, $torsi, $kursi, $status, $diskonPersen, $diskonNominal, $labelPromo, $id);
if (!$update->execute()) { $koneksi->rollback(); responsMobilEdit(false, 'Data unit gagal diperbarui.', null, 500); }
if (!$koneksi->commit()) { $koneksi->rollback(); responsMobilEdit(false, 'Pembaruan unit gagal disimpan.', null, 500); }
responsMobilEdit(true, 'Data unit berhasil diperbarui.', ['id_mobil' => $id, 'status' => $status]);
