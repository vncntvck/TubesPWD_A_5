<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
require_once __DIR__ . '/../config/koneksi.php';

$kategori = $koneksi->query("SELECT DISTINCT kategori FROM mobil WHERE kategori IS NOT NULL AND kategori <> '' ORDER BY kategori");
$merek    = $koneksi->query("SELECT DISTINCT merek FROM mobil WHERE merek IS NOT NULL AND merek <> '' ORDER BY merek");
$status   = $koneksi->query("SELECT DISTINCT status FROM mobil WHERE status IS NOT NULL AND status <> '' ORDER BY status");

if (!$kategori || !$merek || !$status) {
    http_response_code(500);
    echo json_encode(['status' => false, 'pesan' => 'Gagal mengambil pilihan filter katalog.']);
    exit;
}

echo json_encode([
    'status'   => true,
    'kategori' => array_column($kategori->fetch_all(MYSQLI_ASSOC), 'kategori'),
    'merek'    => array_column($merek->fetch_all(MYSQLI_ASSOC), 'merek'),
    'status'   => array_column($status->fetch_all(MYSQLI_ASSOC), 'status')
]);
