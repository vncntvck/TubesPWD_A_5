-- Jalankan setelah migration.sql dan setelah akun "cariezadmin" terdaftar.
-- Pendaftaran tetap membuat akun dengan role "user"; skrip ini mempromosikan
-- hanya akun dengan username tersebut.
USE `cariez`;

UPDATE `pengguna`
SET `role` = 'admin'
WHERE `username` = 'cariezadmin';

SELECT `username`, `role`
FROM `pengguna`
WHERE `username` = 'cariezadmin';
