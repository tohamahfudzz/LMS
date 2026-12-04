<?php
/*
================================================================================
LOKASI FILE : backend/api/admin/kelas/anggota.php
GUNA FILE   : Daftar seluruh anggota satu kelas (pengajar dan siswa) untuk tabel di
              halaman admin/anggota-kelas.html. Hanya role admin.
              Method : GET
              Query  : ?id_kelas=1 (wajib)
              Response : { success, message, data: {
                  kelas   : { id_kelas, nama_kelas },
                  anggota : [ { peran, id_anggota, kode, nama } ]
              } }
              - peran      : 'pengajar' atau 'siswa'
              - id_anggota : id_pengajar atau id_siswa sesuai peran
              - kode       : kode_pengajar atau kode_siswa
              Urutan: pengajar lebih dulu, lalu siswa; masing-masing menurut nama.
              Mengeluarkan anggota: admin/kelas/keluarkan_anggota.php
              Dipakai oleh: frontend/assets/js/admin-anggota-kelas.js
================================================================================
*/

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../functions/response.php';
require_once __DIR__ . '/../../../functions/auth.php';

initApi('GET');

$session = requireRole('admin');

$idKelas = filter_var(
    $_GET['id_kelas'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($idKelas === false) {
    sendError('ID kelas tidak valid.', 400);
}

$database = new Database();
$db = $database->getConnection();

try {
    $kelasStatement = $db->prepare('SELECT id_kelas, nama_kelas FROM kelas WHERE id_kelas = :id_kelas LIMIT 1');
    $kelasStatement->execute([':id_kelas' => $idKelas]);
    $kelas = $kelasStatement->fetch(PDO::FETCH_ASSOC);

    if (!$kelas) {
        sendError('Kelas tidak ditemukan.', 404);
    }

    $pengajarStatement = $db->prepare('SELECT p.id_pengajar AS id_anggota, p.kode_pengajar AS kode, p.nama FROM kelas_pengajar kp INNER JOIN pengajar p ON p.id_pengajar = kp.id_pengajar WHERE kp.id_kelas = :id_kelas ORDER BY p.nama ASC, p.id_pengajar ASC');
    $pengajarStatement->execute([':id_kelas' => $idKelas]);

    $siswaStatement = $db->prepare('SELECT s.id_siswa AS id_anggota, s.kode_siswa AS kode, s.nama FROM kelas_siswa ks INNER JOIN siswa s ON s.id_siswa = ks.id_siswa WHERE ks.id_kelas = :id_kelas ORDER BY s.nama ASC, s.id_siswa ASC');
    $siswaStatement->execute([':id_kelas' => $idKelas]);

    $anggota = [];

    foreach ($pengajarStatement->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $anggota[] = [
            'peran'      => 'pengajar',
            'id_anggota' => (int) $row['id_anggota'],
            'kode'       => $row['kode'],
            'nama'       => $row['nama'],
        ];
    }

    foreach ($siswaStatement->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $anggota[] = [
            'peran'      => 'siswa',
            'id_anggota' => (int) $row['id_anggota'],
            'kode'       => $row['kode'],
            'nama'       => $row['nama'],
        ];
    }

    sendSuccess('Daftar anggota kelas berhasil diambil.', [
        'kelas'   => [
            'id_kelas'   => (int) $kelas['id_kelas'],
            'nama_kelas' => $kelas['nama_kelas'],
        ],
        'anggota' => $anggota,
    ]);
} catch (Throwable $error) {
    sendServerError($error, 'admin/kelas/anggota');
}