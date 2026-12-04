<?php
/*
================================================================================
LOKASI FILE : backend/api/admin/kelas/keluarkan_anggota.php
GUNA FILE   : Mengeluarkan satu anggota (pengajar atau siswa) dari satu kelas.
              Hanya role admin.
              Method : POST
              Body   : { "id_kelas": 1, "peran": "siswa", "id_anggota": 5 }
                       - peran      : 'pengajar' (hapus baris kelas_pengajar)
                                      atau 'siswa' (hapus baris kelas_siswa)
                       - id_anggota : id_pengajar atau id_siswa sesuai peran
              Response sukses : { success, message, data: { id_kelas, peran, id_anggota } }
              Yang dihapus HANYA keanggotaannya di kelas (tabel penghubung). Akun pengajar atau
              siswa, serta data yang pernah dibuat atau dikerjakan (kehadiran, nilai kuis,
              pengumpulan tugas, materi, tugas, kuis, dan sesi absensi), tidak dihapus. Bila
              anggota dimasukkan lagi ke kelas yang sama, datanya muncul kembali.
              Pengajar yang dikeluarkan tidak lagi bisa membuka kelas itu.
              Dipakai oleh: frontend/assets/js/admin-anggota-kelas.js
================================================================================
*/

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../functions/response.php';
require_once __DIR__ . '/../../../functions/auth.php';

// Nama tabel dan kolom diambil dari daftar ini (tidak pernah dari input pengguna).
const ANGGOTA_PERAN = [
    'pengajar' => [
        'penghubung' => 'kelas_pengajar',
        'tabel'      => 'pengajar',
        'kolom_id'   => 'id_pengajar',
        'kolom_kode' => 'kode_pengajar',
    ],
    'siswa' => [
        'penghubung' => 'kelas_siswa',
        'tabel'      => 'siswa',
        'kolom_id'   => 'id_siswa',
        'kolom_kode' => 'kode_siswa',
    ],
];

initApi('POST');

$session = requireRole('admin');

$data = readJsonBody();

$idKelas = isset($data['id_kelas']) ? (int) $data['id_kelas'] : 0;
$idAnggota = isset($data['id_anggota']) ? (int) $data['id_anggota'] : 0;
$peran = isset($data['peran']) && is_string($data['peran']) ? $data['peran'] : '';

if ($idKelas < 1 || $idAnggota < 1) {
    sendError('id_kelas dan id_anggota wajib diisi dengan angka valid.', 400);
}

if (!isset(ANGGOTA_PERAN[$peran])) {
    sendError('Peran tidak valid. Gunakan "pengajar" atau "siswa".', 400);
}

$config = ANGGOTA_PERAN[$peran];

$database = new Database();
$db = $database->getConnection();

try {
    // Pastikan anggota memang terdaftar di kelas ini; sekaligus ambil nama dan kode untuk pesan.
    $lookupStatement = $db->prepare(
        'SELECT a.nama, a.' . $config['kolom_kode'] . ' AS kode
         FROM ' . $config['penghubung'] . ' j
         INNER JOIN ' . $config['tabel'] . ' a ON a.' . $config['kolom_id'] . ' = j.' . $config['kolom_id'] . '
         WHERE j.id_kelas = :id_kelas AND j.' . $config['kolom_id'] . ' = :id_anggota
         LIMIT 1'
    );
    $lookupStatement->execute([
        ':id_kelas'   => $idKelas,
        ':id_anggota' => $idAnggota,
    ]);
    $anggota = $lookupStatement->fetch(PDO::FETCH_ASSOC);

    if (!$anggota) {
        sendError('Anggota tidak ditemukan di kelas ini.', 404);
    }

    $deleteStatement = $db->prepare(
        'DELETE FROM ' . $config['penghubung'] . '
         WHERE id_kelas = :id_kelas AND ' . $config['kolom_id'] . ' = :id_anggota'
    );
    $deleteStatement->execute([
        ':id_kelas'   => $idKelas,
        ':id_anggota' => $idAnggota,
    ]);

    sendSuccess(
        $anggota['nama'] . ' (' . $anggota['kode'] . ') berhasil dikeluarkan dari kelas.',
        [
            'id_kelas'   => $idKelas,
            'peran'      => $peran,
            'id_anggota' => $idAnggota,
        ]
    );
} catch (Throwable $error) {
    sendServerError($error, 'admin/kelas/keluarkan_anggota');
}