/*
================================================================================
LOKASI FILE : frontend/assets/js/pengajar-kuis-hasil-list.js
GUNA FILE   : Daftar siswa yang mengerjakan satu kuis (frontend/pengajar/kuis-hasil.html).
              GET ../../backend/api/percobaan_kuis/list.php?id_kuis=
              Status per siswa:
                Sedang mengerjakan      -> belum mengumpulkan; belum bisa dibuka jawabannya
                Menunggu penilaian (N)  -> sudah mengumpulkan, N soal isian belum dinilai
                Selesai                 -> sudah mengumpulkan dan semua soal sudah bernilai
              Nama siswa yang sudah mengumpulkan menjadi tautan ke
              kuis-jawaban.html?id_percobaan=..&id_kuis=..[&id_kelas=..].
              Tombol kembali mengarah ke kuis-soal.html kuis ini (id_kelas diteruskan).
================================================================================
*/

(function () {
    "use strict";

    if (!PengajarCommon.initPage()) return;

    const params = new URLSearchParams(window.location.search);
    const idKuis = parseInt(params.get("id_kuis"), 10);
    const idKelas = parseInt(params.get("id_kelas"), 10);

    const tbody = document.getElementById("hasilTableBody");
    const judulEl = document.getElementById("kuisJudul");
    const summaryEl = document.getElementById("hasilSummary");
    const backLink = document.getElementById("backToSoalLink");

    if (!tbody) return;

    // Sufiks id_kelas untuk tautan yang diteruskan ke halaman lain.
    const kelasSuffix = idKelas > 0 ? "&id_kelas=" + encodeURIComponent(idKelas) : "";

    if (!idKuis || idKuis < 1) {
        if (judulEl) judulEl.textContent = "Hasil Kuis";
        tbody.innerHTML = "";
        PengajarCommon.showMessage("hasilListMessage", "ID kuis tidak valid.", "error");
        return;
    }

    if (backLink) {
        backLink.href = "kuis-soal.html?id_kuis=" + encodeURIComponent(idKuis) + kelasSuffix;
    }

    // Teks status dari data satu percobaan.
    function getStatusText(item) {
        if (item.status !== "selesai") return "Sedang mengerjakan";
        if (item.jumlah_menunggu > 0) return "Menunggu penilaian (" + item.jumlah_menunggu + " soal)";
        return "Selesai";
    }

    function renderSummary(list) {
        const total = list.length;
        const berlangsung = list.filter(function (item) { return item.status !== "selesai"; }).length;
        const menunggu = list.filter(function (item) {
            return item.status === "selesai" && item.jumlah_menunggu > 0;
        }).length;
        const selesai = total - berlangsung - menunggu;

        summaryEl.textContent =
            "Siswa yang mengerjakan: " + total +
            " | Selesai: " + selesai +
            " | Menunggu penilaian: " + menunggu +
            " | Sedang mengerjakan: " + berlangsung;
    }

    async function loadHasil() {
        PengajarCommon.hideMessage("hasilListMessage");
        tbody.innerHTML = "<tr><td colspan=\"7\">Memuat data...</td></tr>";

        try {
            const url = "../../backend/api/percobaan_kuis/list.php?id_kuis=" + encodeURIComponent(idKuis);
            const result = await apiRequest(url, { method: "GET" });
            const data = result.data || {};
            const list = data.percobaan || [];

            if (judulEl) judulEl.textContent = (data.kuis && data.kuis.judul) || "Hasil Kuis";
            renderSummary(list);

            if (list.length === 0) {
                tbody.innerHTML = "<tr><td colspan=\"7\">Belum ada siswa yang mengerjakan kuis ini.</td></tr>";
                return;
            }

            tbody.innerHTML = list.map(function (item, index) {
                let namaCell = PengajarCommon.escapeHtml(item.nama);

                if (item.status === "selesai") {
                    namaCell = "<a href=\"kuis-jawaban.html?id_percobaan=" +
                        encodeURIComponent(item.id_percobaan) +
                        "&id_kuis=" + encodeURIComponent(idKuis) + kelasSuffix + "\">" +
                        namaCell + "</a>";
                }

                const nilai = item.nilai_total === null || item.nilai_total === undefined
                    ? "-"
                    : item.nilai_total;

                return (
                    "<tr>" +
                    "<td>" + (index + 1) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(item.kode_siswa) + "</td>" +
                    "<td>" + namaCell + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(item.waktu_mulai || "-") + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(item.waktu_selesai || "-") + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(getStatusText(item)) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(nilai) + "</td>" +
                    "</tr>"
                );
            }).join("");
        } catch (error) {
            tbody.innerHTML = "<tr><td colspan=\"7\">Gagal memuat data.</td></tr>";
            PengajarCommon.showMessage("hasilListMessage", error.message || "Gagal mengambil hasil kuis.", "error");
        }
    }

    loadHasil();
})();