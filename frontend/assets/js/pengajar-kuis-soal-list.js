/*
================================================================================
LOKASI FILE : frontend/assets/js/pengajar-kuis-soal-list.js
GUNA FILE   : Hanya menampilkan daftar soal satu kuis.
              GET ../../backend/api/soal_kuis/list.php?id_kuis=
              Respons backend: data = { kuis, dapat_diedit, alasan_terkunci, soal: [ ... ] }.
              Daftar soal ada di data.soal; dapat_diedit berlaku untuk seluruh kuis (soal
              terkunci -> tombol Hapus tidak tampil). Bentuk lama (data berupa larik soal,
              dapat_diedit per soal) tetap dikenali.
              Juga mengisi tautan "Lihat Hasil Kuis" (#hasilKuisLink) dengan id_kuis dan
              id_kelas dari URL, supaya tautan itu tidak bergantung pada skrip lain.
              Perubahan: membaca data.soal (sebelumnya data dianggap larik sehingga muncul
                         "rows.map is not a function") dan mengisi tautan hasil kuis.
================================================================================
*/

(function () {
    "use strict";

    if (!PengajarCommon.initPage()) return;

    const params = new URLSearchParams(window.location.search);
    const idKuis = parseInt(params.get("id_kuis"), 10);
    const tbody = document.getElementById("soalTableBody");

    // Tautan "Lihat Hasil Kuis": membawa id_kuis (dan id_kelas bila ada) ke kuis-hasil.html.
    const idKelas = parseInt(params.get("id_kelas"), 10);
    const hasilLink = document.getElementById("hasilKuisLink");
    if (hasilLink && idKuis > 0) {
        hasilLink.href = "kuis-hasil.html?id_kuis=" + encodeURIComponent(idKuis) +
            (idKelas > 0 ? "&id_kelas=" + encodeURIComponent(idKelas) : "");
    }
   

  

    if (!idKuis || idKuis < 1) {
        PengajarCommon.showMessage("soalListMessage", "ID kuis tidak valid.", "error");
        if (tbody) tbody.innerHTML = "";
        return;
    }

    if (!tbody) return;

    const API_LIST = "../../backend/api/soal_kuis/list.php?id_kuis=" + encodeURIComponent(idKuis);

    async function loadSoalList() {
        tbody.innerHTML = "<tr><td colspan=\"6\">Memuat data...</td></tr>";
        PengajarCommon.hideMessage("soalListMessage");

        try {
            const result = await apiRequest(API_LIST, { method: "GET" });
            const data = result.data || [];

            // Bentuk sekarang: objek { soal: [...], dapat_diedit }. Bentuk lama: larik soal.
            const rows = Array.isArray(data) ? data : (data.soal || []);
            const editableForAll = Array.isArray(data) ? null : data.dapat_diedit !== false;

            if (rows.length === 0) {
                tbody.innerHTML = "<tr><td colspan=\"6\">Belum ada soal. Tambah di form atas.</td></tr>";
                return;
            }

            tbody.innerHTML = rows.map(function (item) {
                const kunci = item.kunci_jawaban || "-";
                const potong = (item.soal || "").length > 80
                    ? (item.soal || "").slice(0, 80) + "…"
                    : (item.soal || "");
                const dapatEdit = editableForAll !== null ? editableForAll : item.dapat_diedit !== false;

                const aksi = dapatEdit
                    ? '<button type="button" class="btn-hapus-soal" data-id="' +
                      PengajarCommon.escapeHtml(item.id_soal) +
                      '">Hapus</button>'
                    : "-";

                return (
                    "<tr>" +
                    "<td>" + PengajarCommon.escapeHtml(item.urutan) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(item.tipe_soal) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(potong) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(item.poin) + "</td>" +
                    "<td>" + PengajarCommon.escapeHtml(kunci) + "</td>" +
                    "<td>" + aksi + "</td>" +
                    "</tr>"
                );
            }).join("");
        } catch (error) {
            tbody.innerHTML = "<tr><td colspan=\"6\">Gagal memuat data.</td></tr>";
            PengajarCommon.showMessage(
                "soalListMessage",
                error.message || "Gagal mengambil daftar soal.",
                "error"
            );
        }
    }

    window.pengajarRefreshSoalList = loadSoalList;
    window.pengajarCurrentIdKuis = idKuis;

    loadSoalList();
})();