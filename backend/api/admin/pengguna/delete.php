<?php
/*
================================================================================
LOKASI FILE : backend/api/admin/pengguna/delete.php
GUNA FILE   : Menghapus satu akun siswa atau pengajar. Hanya role admin.
              Method : POST
              Body   : { "peran": "siswa" | "pengajar", "id_pengguna": 5 }
              Response sukses : { success, message, data: { peran, id_pengguna, nama, kode } }
              Aturan (penolakan dikirim sebagai HTTP 409 dengan pesan yang menjelaskan alasannya):
                SISWA   : ditolak bila pernah mengerjakan kuis (percobaan_kuis dilindungi foreign
                          key agar nilai tidak hilang). Selain itu boleh dihapus; keanggotaan
                          kelas, kehadiran, dan pengumpulan tugas milik siswa itu ikut terhapus,
                          termasuk file pengumpulannya di backend/uploads/.
                PENGAJAR: ditolak bila masih terdaftar di kelas mana pun (keluarkan dulu lewat
                          halaman Anggota Kelas), atau masih memiliki kuis. Bila
                          PENGAJAR_TOLAK_JIKA_PUNYA_DATA bernilai true (bawaan), juga ditolak
                          selama masih memiliki materi, tugas, atau sesi absensi, karena
                          menghapus pengajar akan ikut menghapus semuanya, termasuk pengumpulan
                          tugas dan kehadiran siswa di dalamnya.
              Dipakai oleh: frontend/assets/js/admin-pengguna.js
================================================================================
*/

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../functions/response.php';
require_once __DIR__ . '/../../../functions/auth.php';
require_once __DIR__ . '/../../../functions/upload.php';

// true  : pengajar yang masih memiliki materi, tugas, atau sesi absensi tidak bisa dihapus
//         (melindungi data kelas dan pengumpulan siswa dari cascade).
// false : hanya syarat "tidak terdaftar di kelas" dan "tidak memiliki kuis" yang berlaku;
//         materi, tugas, dan sesi absensi milik pengajar ikut terhapus bersamanya.
const PENGAJAR_TOLAK_JIKA_PUNYA_DATA = true;

// Nama tabel dan kolom diambil dari daftar ini (tidak pernah dari input pengguna).
const PENGGUNA_PERAN = [
    'siswa' => [
        'tabel'      => 'siswa',
        'kolom_id'   => 'id_siswa',
        'kolom_kode' => 'kode_siswa',
        'label'      => 'Siswa',
    ],
    'pengajar' => [
        'tabel'      => 'pengajar',
        'kolom_id'   => 'id_pengajar',
        'kolom_kode' => 'kode_pengajar',
        'label'      => 'Pengajar',
    ],
];

// Menghapus satu file upload dengan aman. $relativePath adalah nilai kolom file di database
// (contoh: "pengumpulan_tugas/abc.pdf"). File hanya dihapus bila benar-benar berada di folder
// $subfolder di dalam backend/uploads/. Kegagalan hanya dicatat; data pengguna sudah terhapus.
function deleteUploadedFile($relativePath, string $subfolder): void
{
    if (!is_string($relativePath) || $relativePath === '') {
        return;
    }

    $prefix = $subfolder . '/';
    if (strpos($relativePath, $prefix) !== 0) {
        return;
    }

    $fileName = substr($relativePath, strlen($prefix));
    if ($fileName === '' || basename($fileName) !== $fileName) {
        return;
    }

    $uploadRoot = realpath(UPLOAD_BASE_PATH);
    if ($uploadRoot === false) {
        return;
    }

    $folder = realpath($uploadRoot . DIRECTORY_SEPARATOR . $subfolder);
    if ($folder === false || strpos($folder, $uploadRoot . DIRECTORY_SEPARATOR) !== 0) {
        return;
    }

    $realPath = realpath($folder . DIRECTORY_SEPARATOR . $fileName);
    if (
        $realPath === false
        || strpos($realPath, $folder . DIRECTORY_SEPARATOR) !== 0
        || !is_file($realPath)
    ) {
        return;
    }

    if (!@unlink($realPath)) {
        error_log('[LMS][admin/pengguna/delete] Gagal menghapus file: ' . $realPath);
    }
}

initApi('POST');

$session = requireRole('admin');

$data = readJsonBody();

$peran = isset($data['peran']) && is_string($data['peran']) ? $data['peran'] : '';

if (!isset(PENGGUNA_PERAN[$peran])) {
    sendError('Peran tidak valid. Gunakan "siswa" atau "pengajar".', 400);
}

$idPengguna = filter_var(
    $data['id_pengguna'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($idPengguna === false) {
    sendError('ID pengguna tidak valid.', 400);
}

$config = PENGGUNA_PERAN[$peran];

$database = new Database();
$db = $database->getConnection();

try {
    $lookupStatement = $db->prepare(
        'SELECT nama, ' . $config['kolom_kode'] . ' AS kode FROM ' . $config['tabel']
        . ' WHERE ' . $config['kolom_id'] . ' = :id_pengguna LIMIT 1'
    );
    $lookupStatement->execute([':id_pengguna' => $idPengguna]);
    $pengguna = $lookupStatement->fetch(PDO::FETCH_ASSOC);

    if (!$pengguna) {
        sendError('Pengguna tidak ditemukan.', 404);
    }

    $label = $config['label'] . ' "' . $pengguna['nama'] . '" (' . $pengguna['kode'] . ')';

    // File upload yang menjadi yatim setelah baris database terhapus: [ [path, subfolder], ... ]
    $filesToDelete = [];

    if ($peran === 'siswa') {
        $percobaanStatement = $db->prepare('SELECT COUNT(*) FROM percobaan_kuis WHERE id_siswa = :id_siswa');
        $percobaanStatement->execute([':id_siswa' => $idPengguna]);
        $jumlahPercobaan = (int) $percobaanStatement->fetchColumn();

        if ($jumlahPercobaan > 0) {
            sendError(
                $label . ' tidak dapat dihapus karena sudah pernah mengerjakan kuis (' . $jumlahPercobaan
                . ' percobaan) dan nilainya harus tetap tersimpan.',
                409,
                ['jumlah_percobaan_kuis' => $jumlahPercobaan]
            );
        }

        $pengumpulanStatement = $db->prepare("SELECT file FROM pengumpulan_tugas WHERE id_siswa = :id_siswa AND file IS NOT NULL AND file <> ''");
        $pengumpulanStatement->execute([':id_siswa' => $idPengguna]);
        foreach ($pengumpulanStatement->fetchAll(PDO::FETCH_COLUMN) as $file) {
            $filesToDelete[] = [$file, 'pengumpulan_tugas'];
        }
    } else {
        $countStatement = $db->prepare('SELECT (SELECT COUNT(*) FROM kelas_pengajar WHERE id_pengajar = ?) AS jumlah_kelas, (SELECT COUNT(*) FROM materi WHERE id_pengajar = ?) AS jumlah_materi, (SELECT COUNT(*) FROM tugas WHERE id_pengajar = ?) AS jumlah_tugas, (SELECT COUNT(*) FROM absensi WHERE id_pengajar = ?) AS jumlah_absensi, (SELECT COUNT(*) FROM kuis WHERE id_pengajar = ?) AS jumlah_kuis');
        $countStatement->execute(array_fill(0, 5, $idPengguna));
        $counts = array_map('intval', $countStatement->fetch(PDO::FETCH_ASSOC));

        // Syarat utama: pengajar harus sudah dikeluarkan dari semua kelas.
        if ($counts['jumlah_kelas'] > 0) {
            sendError(
                $label . ' tidak dapat dihapus karena masih terdaftar di ' . $counts['jumlah_kelas']
                . ' kelas. Keluarkan pengajar dari semua kelas terlebih dahulu di halaman Anggota Kelas.',
                409,
                ['jumlah_kelas' => $counts['jumlah_kelas']]
            );
        }

        // Data milik pengajar yang akan ikut terhapus (atau, untuk kuis, menahan penghapusan).
        $punya = [];
        if (PENGAJAR_TOLAK_JIKA_PUNYA_DATA) {
            if ($counts['jumlah_materi'] > 0) {
                $punya[] = $counts['jumlah_materi'] . ' materi';
            }
            if ($counts['jumlah_tugas'] > 0) {
                $punya[] = $counts['jumlah_tugas'] . ' tugas';
            }
            if ($counts['jumlah_absensi'] > 0) {
                $punya[] = $counts['jumlah_absensi'] . ' sesi absensi';
            }
        }
        if ($counts['jumlah_kuis'] > 0) {
            $punya[] = $counts['jumlah_kuis'] . ' kuis';
        }

        if (count($punya) > 0) {
            sendError(
                $label . ' tidak dapat dihapus karena masih memiliki data: ' . implode(', ', $punya)
                . '. Menghapus pengajar akan ikut menghapus data tersebut atau ditolak oleh database.',
                409,
                $counts
            );
        }

        // Hanya tercapai bila PENGAJAR_TOLAK_JIKA_PUNYA_DATA = false: catat file yang ikut terhapus.
        $materiStatement = $db->prepare("SELECT file FROM materi WHERE id_pengajar = :id_pengajar AND file IS NOT NULL AND file <> ''");
        $materiStatement->execute([':id_pengajar' => $idPengguna]);
        foreach ($materiStatement->fetchAll(PDO::FETCH_COLUMN) as $file) {
            $filesToDelete[] = [$file, 'materi'];
        }

        $tugasStatement = $db->prepare("SELECT file FROM tugas WHERE id_pengajar = :id_pengajar AND file IS NOT NULL AND file <> ''");
        $tugasStatement->execute([':id_pengajar' => $idPengguna]);
        foreach ($tugasStatement->fetchAll(PDO::FETCH_COLUMN) as $file) {
            $filesToDelete[] = [$file, 'tugas'];
        }

        $kumpulStatement = $db->prepare("SELECT pt.file FROM pengumpulan_tugas pt INNER JOIN tugas t ON t.id_tugas = pt.id_tugas WHERE t.id_pengajar = :id_pengajar AND pt.file IS NOT NULL AND pt.file <> ''");
        $kumpulStatement->execute([':id_pengajar' => $idPengguna]);
        foreach ($kumpulStatement->fetchAll(PDO::FETCH_COLUMN) as $file) {
            $filesToDelete[] = [$file, 'pengumpulan_tugas'];
        }
    }

    $db->beginTransaction();

    $deleteStatement = $db->prepare(
        'DELETE FROM ' . $config['tabel'] . ' WHERE ' . $config['kolom_id'] . ' = :id_pengguna'
    );
    $deleteStatement->execute([':id_pengguna' => $idPengguna]);

    $db->commit();

    // Data sudah terhapus; bersihkan file di disk (kegagalan tidak membatalkan penghapusan).
    foreach ($filesToDelete as $item) {
        deleteUploadedFile($item[0], $item[1]);
    }

    sendSuccess($label . ' berhasil dihapus.', [
        'peran'       => $peran,
        'id_pengguna' => $idPengguna,
        'nama'        => $pengguna['nama'],
        'kode'        => $pengguna['kode'],
    ]);
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    // Data baru muncul tepat saat penghapusan berjalan (foreign key menolak).
    if ($error->getCode() === '23000') {
        sendError('Pengguna tidak dapat dihapus karena masih memiliki data yang dilindungi, misalnya hasil kuis.', 409);
    }

    sendServerError($error, 'admin/pengguna/delete');
} catch (Throwable $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    sendServerError($error, 'admin/pengguna/delete');
}