/*
================================================================================
LOKASI FILE : frontend/assets/js/admin-kelas-hapus.js
GUNA FILE   : Tombol "Hapus" pada kolom Aksi di daftar kelas (frontend/admin/kelas.html).
              Tombolnya dibuat oleh admin.js (class .btn-hapus-kelas, atribut data-id).
              Saat diklik: muncul konfirmasi (alert) yang menyebut nama kelas dan akibat
              penghapusan; bila disetujui, kelas dihapus lewat
              POST ../../backend/api/admin/kelas/delete.php   Body: { id_kelas }
              lalu daftar kelas dimuat ulang (window.adminRefreshKelasList dari admin.js).
              Hasilnya (berhasil atau ditolak, misalnya karena kelas masih punya kuis)
              ditampilkan di pesan halaman #kelasMessage.
              Mengikuti pola admin-kelas-tahun.js: pendelegasian klik di level document,
              sehingga tetap berfungsi setelah tabel dibuat ulang.
              Bergantung pada: api.js, auth.js, admin.js.
================================================================================
*/

(function () {
    "use strict";

    const API_DELETE = "../../backend/api/admin/kelas/delete.php";

    function showMessage(text, type) {
        const el = document.getElementById("kelasMessage");
        if (!el) return;

        el.hidden = false;
        el.textContent = text;
        el.dataset.type = type || "error";

        // Pesan ada di bagian atas halaman; pastikan terlihat walaupun daftar kelas panjang.
        if (typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }

    function hideMessage() {
        const el = document.getElementById("kelasMessage");
        if (!el) return;

        el.hidden = true;
        el.textContent = "";
    }

    // Nama kelas diambil dari sel tabel (kolom kedua) lewat textContent, jadi tanpa risiko HTML.
    function getNamaKelas(button) {
        const row = button.closest("tr");
        const cell = row && row.children[1];
        return cell ? cell.textContent.trim() : "";
    }

    function buildConfirmText(namaKelas) {
        return (
            "Anda yakin akan menghapus kelas \"" + namaKelas + "\"?\n\n" +
            "Keanggotaan, materi, tugas beserta pengumpulan siswa, dan sesi absensi di kelas ini " +
            "akan ikut terhapus. Tindakan ini tidak dapat dibatalkan."
        );
    }

    // Bila panel "Atur Tahun Ajaran" sedang terbuka untuk kelas yang baru dihapus, tutup panelnya.
    function closeTahunPanelFor(idKelas) {
        const panel = document.getElementById("aturTahunPanel");
        const field = document.getElementById("aturIdKelas");

        if (panel && field && parseInt(field.value, 10) === idKelas) {
            panel.hidden = true;
        }
    }

    async function hapusKelas(button) {
        const idKelas = parseInt(button.getAttribute("data-id"), 10);
        if (!idKelas) return;

        const namaKelas = getNamaKelas(button);

        if (!window.confirm(buildConfirmText(namaKelas))) return;

        hideMessage();
        button.disabled = true;

        try {
            const result = await apiRequest(API_DELETE, {
                method: "POST",
                body: { id_kelas: idKelas }
            });

            closeTahunPanelFor(idKelas);

            // Muat ulang dulu, lalu tampilkan pesan agar tidak terhapus oleh pemuatan ulang.
            if (typeof window.adminRefreshKelasList === "function") {
                await window.adminRefreshKelasList();
            }

            showMessage(result.message || "Kelas berhasil dihapus.", "success");
        } catch (error) {
            button.disabled = false;
            showMessage(error.message || "Gagal menghapus kelas.", "error");
        }
    }

    document.addEventListener("click", function (event) {
        const button = event.target.closest(".btn-hapus-kelas");
        if (button) hapusKelas(button);
    });
})();