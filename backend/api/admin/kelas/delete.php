<?php
/*
================================================================================
LOKASI FILE : backend/api/admin/kelas/delete.php
GUNA FILE   : Menghapus satu kelas beserta isinya. Hanya role admin.
              Method : POST
              Body   : { "id_kelas": 1 }
              Response sukses : { success, message, data: { id_kelas, nama_kelas } }
              Ikut terhapus otomatis (ON DELETE CASCADE di database): keanggotaan pengajar dan
              siswa di kelas, materi, tugas beserta pengumpulan siswa, serta sesi absensi
              beserta kehadirannya. File materi, lampiran tugas, dan file pengumpulan tugas di
              folder backend/uploads/ ikut dihapus setelah data berhasil dihapus dari database.
              Akun pengajar dan siswa TIDAK dihapus.
              Kelas yang masih memiliki kuis TIDAK bisa dihapus (409): tabel kuis dan
              percobaan_kuis dilindungi foreign key tanpa cascade agar nilai siswa tidak hilang.
              Kuis yang belum pernah dikerjakan bisa dihapus pengajar lewat kuis/delete.php;
              kuis yang sudah dikerjakan siswa tidak bisa dihapus, sehingga kelasnya juga tidak.
              Dipakai oleh: frontend/assets/js/admin-kelas-hapus.js
================================================================================
*/

require_once __DIR__ . '/../../../config/database.php';
require_once __DIR__ . '/../../../functions/response.php';
require_once __DIR__ . '/../../../functions/auth.php';
require_once __DIR__ . '/../../../functions/upload.php';

// Menghapus satu file upload dengan aman. $relativePath adalah nilai kolom file di database
// (contoh: "materi/abc.pdf"). File hanya dihapus bila benar-benar berada di folder
// $subfolder di dalam backend/uploads/. Kegagalan hanya dicatat; data kelas sudah terhapus.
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
        error_log('[LMS][admin/kelas/delete] Gagal menghapus file: ' . $realPath);
    }
}

initApi('POST');

$session = requireRole('admin');

$data = readJsonBody();

$idKelas = filter_var(
    $data['id_kelas'] ?? null,
    FILTER_VALIDATE_INT,
    ['options' => ['min_range' => 1]]
);

if ($idKelas === false) {
    sendError('ID kelas tidak valid.', 400);
}

$database = new Database();
$db = $database->getConnection();

try {
    $kelasStatement = $db->prepare('SELECT nama_kelas FROM kelas WHERE id_kelas = :id_kelas LIMIT 1');
    $kelasStatement->execute([':id_kelas' => $idKelas]);
    $kelas = $kelasStatement->fetch(PDO::FETCH_ASSOC);

    if (!$kelas) {
        sendError('Kelas tidak ditemukan.', 404);
    }

    // Kuis dan hasil kuis siswa dilindungi: kelas yang masih punya kuis tidak boleh dihapus.
    $kuisStatement = $db->prepare('SELECT COUNT(*) FROM kuis WHERE id_kelas = :id_kelas');
    $kuisStatement->execute([':id_kelas' => $idKelas]);
    $jumlahKuis = (int) $kuisStatement->fetchColumn();

    if ($jumlahKuis > 0) {
        sendError(
            'Kelas "' . $kelas['nama_kelas'] . '" tidak bisa dihapus karena masih memiliki ' . $jumlahKuis
            . ' kuis. Kuis yang belum dikerjakan siswa bisa dihapus pengajar terlebih dahulu; kuis yang sudah dikerjakan menyimpan nilai siswa dan tidak dapat dihapus.',
            409,
            ['jumlah_kuis' => $jumlahKuis]
        );
    }

    // Catat file yang akan menjadi yatim setelah baris database terhapus (dihapus dari disk sesudahnya).
    $materiFiles = $db->prepare("SELECT file FROM materi WHERE id_kelas = :id_kelas AND file IS NOT NULL AND file <> ''");
    $materiFiles->execute([':id_kelas' => $idKelas]);
    $filesMateri = $materiFiles->fetchAll(PDO::FETCH_COLUMN);

    $tugasFiles = $db->prepare("SELECT file FROM tugas WHERE id_kelas = :id_kelas AND file IS NOT NULL AND file <> ''");
    $tugasFiles->execute([':id_kelas' => $idKelas]);
    $filesTugas = $tugasFiles->fetchAll(PDO::FETCH_COLUMN);

    $pengumpulanFiles = $db->prepare("SELECT pt.file FROM pengumpulan_tugas pt INNER JOIN tugas t ON t.id_tugas = pt.id_tugas WHERE t.id_kelas = :id_kelas AND pt.file IS NOT NULL AND pt.file <> ''");
    $pengumpulanFiles->execute([':id_kelas' => $idKelas]);
    $filesPengumpulan = $pengumpulanFiles->fetchAll(PDO::FETCH_COLUMN);

    $db->beginTransaction();

    $deleteStatement = $db->prepare('DELETE FROM kelas WHERE id_kelas = :id_kelas');
    $deleteStatement->execute([':id_kelas' => $idKelas]);

    $db->commit();

    // Data sudah terhapus; bersihkan file di disk (kegagalan tidak membatalkan penghapusan).
    foreach ($filesMateri as $file) {
        deleteUploadedFile($file, 'materi');
    }
    foreach ($filesTugas as $file) {
        deleteUploadedFile($file, 'tugas');
    }
    foreach ($filesPengumpulan as $file) {
        deleteUploadedFile($file, 'pengumpulan_tugas');
    }

    sendSuccess('Kelas "' . $kelas['nama_kelas'] . '" berhasil dihapus.', [
        'id_kelas'   => $idKelas,
        'nama_kelas' => $kelas['nama_kelas'],
    ]);
} catch (PDOException $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    // Kuis baru ditambahkan pengajar tepat saat penghapusan berjalan (foreign key menolak).
    if ($error->getCode() === '23000') {
        sendError('Kelas tidak dapat dihapus karena masih memiliki data yang dilindungi, misalnya kuis.', 409);
    }

    sendServerError($error, 'admin/kelas/delete');
} catch (Throwable $error) {
    if ($db->inTransaction()) {
        $db->rollBack();
    }

    sendServerError($error, 'admin/kelas/delete');
}