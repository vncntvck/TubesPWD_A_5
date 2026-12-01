-- Jalankan setelah migration.sql pada database cariez.
-- CREATE IF NOT EXISTS aman dijalankan ulang.
USE `cariez`;

CREATE TABLE IF NOT EXISTS `permintaan_inquiry` (
    `id_inquiry` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INT UNSIGNED NULL,
    `car_id` INT UNSIGNED NOT NULL,
    `jenis` ENUM('Test Drive', 'Konsultasi', 'Brosur') NOT NULL,
    `nama` VARCHAR(150) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `no_hp` VARCHAR(30) NOT NULL,
    `jadwal` DATETIME NULL,
    `catatan` TEXT NULL,
    `status` ENUM('Menunggu', 'Dijadwalkan', 'Selesai', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
    `dibuat_pada` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id_inquiry`),
    KEY `idx_inquiry_user` (`user_id`),
    KEY `idx_inquiry_car` (`car_id`),
    KEY `idx_inquiry_status` (`status`),
    CONSTRAINT `fk_inquiry_user` FOREIGN KEY (`user_id`) REFERENCES `pengguna` (`id_pengguna`)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_inquiry_car` FOREIGN KEY (`car_id`) REFERENCES `mobil` (`id_mobil`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
