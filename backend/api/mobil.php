<?php
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
require_once __DIR__ . '/../config/auth.php';
cariezMulaiSesi();
require_once __DIR__ . '/../config/koneksi.php';
require_once __DIR__ . '/../config/mobil_foto.php';
require_once __DIR__ . '/../config/mobil_promo.php';

function gagal($pesan, $kode = 500)
{
    http_response_code($kode);
    echo json_encode(['status' => false, 'pesan' => $pesan]);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function inputMobil()
{
    $input = json_decode(file_get_contents('php://input'), true);
    return is_array($input) ? $input : [];
}

function teksMobil($input, $kolom, $maksimum, $wajib = false)
{
    $nilai = $input[$kolom] ?? '';
    if (!is_string($nilai)) {
        gagal('Data ' . $kolom . ' tidak valid.', 400);
    }

    $nilai = trim($nilai);
    if (($wajib && $nilai === '') || strlen($nilai) > $maksimum) {
        gagal('Data ' . $kolom . ($wajib ? ' wajib diisi' : '') . ' dan panjangnya tidak valid.', 400);
    }

    return $nilai === '' ? null : $nilai;
}

function angkaMobil($input, $kolom, $integer = false)
{
    $nilai = $input[$kolom] ?? null;
    if ($nilai === null || $nilai === '') {
        return null;
    }
    if (!is_scalar($nilai) || !is_numeric($nilai)) {
        gagal('Data ' . $kolom . ' harus berupa angka.', 400);
    }

    $angka = (float) $nilai;
    if (!is_finite($angka) || $angka < 0 || ($integer && floor($angka) !== $angka)) {
        gagal('Data ' . $kolom . ' tidak valid.', 400);
    }

    return $integer ? (int) $angka : $angka;
}

if ($method === 'POST') {
    cariezWajibAdmin();
    $input = inputMobil();

    $merek = teksMobil($input, 'merek', 100, true);
    $model = teksMobil($input, 'model', 100, true);
    $varian = teksMobil($input, 'varian', 100, true);
    $tahun = angkaMobil($input, 'tahun_produksi', true);
    $warna = teksMobil($input, 'warna', 60);
    $transmisi = teksMobil($input, 'jenis_transmisi', 60);
    $harga = angkaMobil($input, 'harga');
    $hargaKredit = angkaMobil($input, 'harga_kredit');
    $kondisi = teksMobil($input, 'kondisi', 40, true);
    $kategori = teksMobil($input, 'kategori', 80);
    $kilometer = angkaMobil($input, 'kilometer', true);
    $foto = teksMobil($input, 'foto_utama', 255);
    $kapasitasCc = angkaMobil($input, 'kapasitas_cc', true);
    $tenaga = angkaMobil($input, 'tenaga_hp');
    $torsi = angkaMobil($input, 'torsi_nm');
    $kapasitasKursi = angkaMobil($input, 'kapasitas_kursi', true);
    $deskripsi = teksMobil($input, 'deskripsi', 10000);
    $discountPercent = angkaMobil($input, 'discount_percent');
    $discountAmount = angkaMobil($input, 'discount_amount');
    $promoLabel = teksMobil($input, 'promo_label', 120);

    if ($harga === null || $harga <= 0 ||
        ($discountPercent !== null && $discountPercent > 100) ||
        ($discountAmount !== null && $discountAmount > $harga)) {
        gagal('Harga wajib lebih besar dari nol dan promo harus valid.', 400);
    }
    if ($tahun !== null && ($tahun < 1886 || $tahun > 2100)) {
        gagal('Tahun produksi harus berada di antara 1886 dan 2100.', 400);
    }
    if (!in_array($kondisi, ['Baru', 'Bekas'], true)) {
        gagal('Kondisi mobil harus Baru atau Bekas.', 400);
    }

    $kolom = [
        'merek', 'model', 'varian', 'tahun_produksi', 'warna', 'jenis_transmisi',
        'harga', 'harga_kredit', 'kondisi', 'kategori', 'kilometer', 'foto_utama',
        'status', 'kapasitas_cc', 'tenaga_hp', 'torsi_nm', 'kapasitas_kursi', 'deskripsi'
    ];
    $tipe = 'sssissddssissiddis';
    $nilai = [
        $merek, $model, $varian, $tahun, $warna, $transmisi, $harga, $hargaKredit,
        $kondisi, $kategori, $kilometer, $foto, 'Tersedia', $kapasitasCc, $tenaga,
        $torsi, $kapasitasKursi, $deskripsi
    ];

    $kolomTersedia = $koneksi->query('SHOW COLUMNS FROM `mobil`');
    if (!$kolomTersedia) {
        gagal('Struktur data mobil gagal diperiksa.');
    }
    $tersedia = [];
    while ($barisKolom = $kolomTersedia->fetch_assoc()) {
        $tersedia[$barisKolom['Field']] = true;
    }
    foreach ([
        'discount_percent' => [$discountPercent ?? 0, 'd'],
        'discount_amount' => [$discountAmount ?? 0, 'd'],
        'promo_label' => [$promoLabel, 's']
    ] as $namaKolom => $field) {
        if (isset($tersedia[$namaKolom])) {
            $kolom[] = $namaKolom;
            $nilai[] = $field[0];
            $tipe .= $field[1];
        }
    }

    $placeholder = implode(', ', array_fill(0, count($kolom), '?'));
    $sqlInsert = 'INSERT INTO mobil (' . implode(', ', $kolom) . ') VALUES (' . $placeholder . ')';
    $insert = $koneksi->prepare($sqlInsert);
    if (!$insert) {
        gagal('Query penambahan mobil gagal disiapkan.');
    }

    $parameter = [$tipe];
    foreach ($nilai as $indeks => &$nilaiTerikat) {
        $parameter[] = &$nilaiTerikat;
    }
    unset($nilaiTerikat);
    if (!call_user_func_array([$insert, 'bind_param'], $parameter) || !$insert->execute()) {
        gagal('Mobil gagal ditambahkan.', 500);
    }

    http_response_code(201);
    echo json_encode([
        'status' => true,
        'pesan' => 'Mobil berhasil ditambahkan.',
        'data' => ['id_mobil' => $koneksi->insert_id]
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method === 'DELETE') {
    cariezWajibAdmin();
    $id = filter_var($_GET['id'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if (!$id) {
        $input = inputMobil();
        $id = filter_var($input['id_mobil'] ?? 0, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    }
    if (!$id) {
        gagal('ID mobil wajib diisi.', 400);
    }

    if (!$koneksi->begin_transaction()) {
        gagal('Penghapusan mobil gagal dimulai.');
    }
    $kunci = $koneksi->prepare('SELECT id_mobil FROM mobil WHERE id_mobil = ? FOR UPDATE');
    if (!$kunci) {
        $koneksi->rollback();
        gagal('Unit gagal diperiksa.');
    }
    $kunci->bind_param('i', $id);
    if (!$kunci->execute()) {
        $koneksi->rollback();
        gagal('Unit gagal diperiksa.');
    }
    if (!$kunci->get_result()->fetch_assoc()) {
        $koneksi->rollback();
        gagal('Mobil tidak ditemukan.', 404);
    }

    $relasiMobil = [
        'transaksi' => ['id_mobil', 'transaksi'],
        'riwayat_servis' => ['id_mobil', 'riwayat servis'],
        'permintaan_inquiry' => ['car_id', 'inquiry'],
        'brochure_requests' => ['car_id', 'permintaan brosur'],
        'dokumen_kendaraan' => ['id_mobil', 'dokumen kendaraan'],
        'pemeriksaan_mobil' => ['id_mobil', 'pemeriksaan kendaraan']
    ];
    $daftarTabel = $koneksi->query('SHOW TABLES');
    if (!$daftarTabel) {
        $koneksi->rollback();
        gagal('Relasi mobil gagal diperiksa.');
    }
    $tabelTersedia = [];
    while ($barisTabel = $daftarTabel->fetch_row()) {
        $tabelTersedia[$barisTabel[0]] = true;
    }

    foreach ($relasiMobil as $tabel => $relasi) {
        if (!isset($tabelTersedia[$tabel])) {
            continue;
        }
        $cekRelasi = $koneksi->prepare(
            'SELECT 1 FROM `' . $tabel . '` WHERE `' . $relasi[0] . '` = ? LIMIT 1'
        );
        if (!$cekRelasi) {
            $koneksi->rollback();
            gagal('Relasi ' . $relasi[1] . ' gagal diperiksa.');
        }
        $cekRelasi->bind_param('i', $id);
        if (!$cekRelasi->execute()) {
            $koneksi->rollback();
            gagal('Relasi ' . $relasi[1] . ' gagal diperiksa.');
        }
        if ($cekRelasi->get_result()->fetch_row()) {
            $koneksi->rollback();
            gagal('Mobil tidak dapat dihapus karena masih memiliki ' . $relasi[1] . '.', 409);
        }
    }

    $hapus = $koneksi->prepare('DELETE FROM mobil WHERE id_mobil = ?');
    if (!$hapus) {
        $koneksi->rollback();
        gagal('Query penghapusan mobil gagal disiapkan.');
    }
    $hapus->bind_param('i', $id);
    if (!$hapus->execute()) {
        $kode = $hapus->errno === 1451 ? 409 : 500;
        $koneksi->rollback();
        gagal($kode === 409
            ? 'Mobil tidak dapat dihapus karena masih memiliki data terkait.'
            : 'Mobil gagal dihapus.', $kode);
    }
    if ($hapus->affected_rows !== 1 || !$koneksi->commit()) {
        $koneksi->rollback();
        gagal('Mobil gagal dihapus.');
    }

    echo json_encode(['status' => true, 'pesan' => 'Mobil berhasil dihapus.'], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($method !== 'GET') {
    gagal('Metode request tidak diizinkan.', 405);
}

$sql = "SELECT id_mobil, merek, model, varian, tahun_produksi, warna, jenis_transmisi,
               harga, harga_kredit, " . cariezKolomPromoMobil($koneksi) . ",
               kondisi, kategori, kilometer, foto_utama, status,
               kapasitas_cc, tenaga_hp, torsi_nm, kapasitas_kursi
        FROM mobil WHERE 1 = 1";
$tipe = '';
$nilai = [];

$filterKolom = [
    'status' => 'status',
    'kondisi' => 'kondisi',
    'merek' => 'merek',
    'model' => 'model',
    'tahun' => 'tahun_produksi',
    'warna' => 'warna',
    'kategori' => 'kategori',
    'transmisi' => 'jenis_transmisi'
];

foreach ($filterKolom as $parameter => $kolom) {
    $nilaiFilter = isset($_GET[$parameter]) ? trim((string) $_GET[$parameter]) : '';
    if ($nilaiFilter === '') {
        continue;
    }

    if ($parameter === 'tahun') {
        if (!ctype_digit($nilaiFilter)) {
            gagal('Filter tahun harus berupa angka.', 400);
        }
        $nilaiFilter = (int) $nilaiFilter;
        $tipe .= 'i';
    } else {
        $tipe .= 's';
    }

    $sql .= " AND $kolom = ?";
    $nilai[] = $nilaiFilter;
}

$cari = isset($_GET['cari']) ? trim((string) $_GET['cari']) : '';
if ($cari !== '') {
    $sql .= " AND (merek LIKE ? OR model LIKE ? OR varian LIKE ?)";
    $tipe .= 'sss';
    $kataKunci = '%' . $cari . '%';
    $nilai[] = $kataKunci;
    $nilai[] = $kataKunci;
    $nilai[] = $kataKunci;
}

$hargaMin = isset($_GET['harga_min']) ? trim((string) $_GET['harga_min']) : '';
$hargaMax = isset($_GET['harga_max']) ? trim((string) $_GET['harga_max']) : '';

foreach (['harga_min' => $hargaMin, 'harga_max' => $hargaMax] as $parameter => $harga) {
    if ($harga !== '' && !is_numeric($harga)) {
        gagal('Filter harga harus berupa angka.', 400);
    }
}

if ($hargaMin !== '' && $hargaMax !== '') {
    $sql .= ' AND harga BETWEEN ? AND ?';
    $tipe .= 'dd';
    $nilai[] = (float) $hargaMin;
    $nilai[] = (float) $hargaMax;
} elseif ($hargaMin !== '') {
    $sql .= ' AND harga >= ?';
    $tipe .= 'd';
    $nilai[] = (float) $hargaMin;
} elseif ($hargaMax !== '') {
    $sql .= ' AND harga <= ?';
    $tipe .= 'd';
    $nilai[] = (float) $hargaMax;
}

/* Semua unit ditampilkan secara default. Status hanya membatasi hasil bila
   pengguna memilih filter status secara eksplisit. NULL harga diletakkan di akhir. */
$sql .= ' ORDER BY (harga IS NULL) ASC, harga DESC, id_mobil ASC';
$stmt = $koneksi->prepare($sql);
if (!$stmt) {
    gagal('Gagal menyiapkan query katalog.');
}

if ($nilai) {
    $stmt->bind_param($tipe, ...$nilai);
}
if (!$stmt->execute()) {
    gagal('Gagal mengambil data katalog.');
}

$hasil = $stmt->get_result();
if (!$hasil) {
    gagal('Gagal membaca data katalog.');
}

$data = [];
while ($baris = $hasil->fetch_assoc()) {
    $baris['foto_utama'] = cariezFotoMobil($baris);
    $data[] = $baris;
}

echo json_encode([
    'status' => true,
    'jumlah' => count($data),
    'data' => $data
]);
?>
