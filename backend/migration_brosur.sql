-- Jalankan setelah migration.sql pada database cariez.
-- Aman dijalankan ulang di MariaDB yang mendukung ADD COLUMN IF NOT EXISTS.
USE `cariez`;

ALTER TABLE `mobil`
    ADD COLUMN IF NOT EXISTS `discount_percent` DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS `discount_amount` DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS `promo_label` VARCHAR(120) NULL;

CREATE TABLE IF NOT EXISTS `brochure_requests` (
    `id_request` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    `user_id` INT UNSIGNED NULL,
    `car_id` INT UNSIGNED NOT NULL,
    `nama` VARCHAR(150) NULL,
    `email` VARCHAR(254) NULL,
    `no_hp` VARCHAR(30) NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (`id_request`),
    KEY `idx_brochure_user` (`user_id`),
    KEY `idx_brochure_car` (`car_id`),
    KEY `idx_brochure_created` (`created_at`),
    CONSTRAINT `fk_brochure_user` FOREIGN KEY (`user_id`) REFERENCES `pengguna` (`id_pengguna`)
        ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_brochure_car` FOREIGN KEY (`car_id`) REFERENCES `mobil` (`id_mobil`)
        ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
