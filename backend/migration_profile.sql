-- Jalankan satu kali pada database cariez setelah tabel pengguna tersedia.
-- Kolom ini melengkapi data profil akun yang sebelumnya hanya ada di tabel pembeli.
USE `cariez`;

ALTER TABLE `pengguna`
    ADD COLUMN IF NOT EXISTS `nama_lengkap` VARCHAR(150) NULL AFTER `username`,
    ADD COLUMN IF NOT EXISTS `alamat` TEXT NULL AFTER `no_tlp`;

UPDATE `pengguna` u
LEFT JOIN `pembeli` p ON p.`id_pengguna` = u.`id_pengguna`
SET u.`nama_lengkap` = COALESCE(NULLIF(u.`nama_lengkap`, ''), p.`nama_lengkap`),
    u.`alamat` = COALESCE(NULLIF(u.`alamat`, ''), p.`alamat`)
WHERE u.`nama_lengkap` IS NULL OR u.`nama_lengkap` = ''
   OR u.`alamat` IS NULL OR u.`alamat` = '';
