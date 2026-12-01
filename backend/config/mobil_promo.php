<?php
/**
 * Select expression for optional promo columns. This lets catalog/detail API
 * continue working on databases where migration_brosur.sql has not run yet.
 */
function cariezKolomPromoMobil(mysqli $koneksi, $alias = '')
{
    $prefix = '';
    if ($alias !== '') {
        if (!preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*$/', $alias)) {
            throw new InvalidArgumentException('Alias SQL tidak valid.');
        }
        $prefix = $alias . '.';
    }

    $tersedia = [];
    $kolom = $koneksi->query("SHOW COLUMNS FROM `mobil`");
    if ($kolom) {
        while ($baris = $kolom->fetch_assoc()) {
            $tersedia[$baris['Field']] = true;
        }
        $kolom->free();
    }

    $pilih = [];
    foreach (['discount_percent', 'discount_amount'] as $nama) {
        $pilih[] = isset($tersedia[$nama])
            ? "COALESCE({$prefix}`{$nama}`, 0) AS `{$nama}`"
            : "0 AS `{$nama}`";
    }
    $pilih[] = isset($tersedia['promo_label'])
        ? "COALESCE({$prefix}`promo_label`, '') AS `promo_label`"
        : "'' AS `promo_label`";

    return implode(",\n               ", $pilih);
}
