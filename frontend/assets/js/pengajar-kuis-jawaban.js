/*
================================================================================
LOKASI FILE : frontend/assets/js/pengajar-kuis-jawaban.js
GUNA FILE   : Jawaban satu siswa pada satu kuis (frontend/pengajar/kuis-jawaban.html).
              - Muat jawaban : GET  ../../backend/api/percobaan_kuis/detail.php?id_percobaan=
              - Beri nilai   : POST ../../backend/api/jawaban_kuis/nilai.php
                               Body: { id_jawaban, nilai }
              Pilihan ganda : tampil jawaban siswa, kunci, dan hasil Benar/Salah
                              (dinilai otomatis oleh backend).
              Isian         : tampil jawaban siswa dan kolom nilai (0 sampai poin soal, maksimal
                              2 desimal) dengan tombol Simpan. Nilai bisa diperbaiki kapan saja.
              Setelah menyimpan, hanya baris itu dan ringkasan nilai yang diperbarui, sehingga
              nilai yang sedang diketik pada soal lain tidak hilang. Nilai akhir siswa baru
              terisi saat tidak ada lagi soal isian yang menunggu (dihitung backend).
              id_kuis dan id_kelas dari URL hanya dipakai untuk tombol kembali.
================================================================================
*/

(function () {
    "use strict";

    if (!PengajarCommon.initPage()) return;

    const params = new URLSearchParams(window.location.search);
    const idPercobaan = parseInt(params.get("id_percobaan"), 10);
    const idKuisParam = parseInt(params.get("id_kuis"), 10);
    const idKelas = parseInt(params.get("id_kelas"), 10);

    const tbody = document.getElementById("jawabanTableBody");
    const judulEl = document.getElementById("jawabanJudul");
    const infoEl = document.getElementById("jawabanInfo");
    const nilaiEl = document.getElementById("jawabanNilai");
    const backLink = document.getElementById("backToHasilLink");

    if (!tbody) return;

    const API_DETAIL = "../../backend/api/percobaan_kuis/detail.php?id_percobaan=" + encodeURIComponent(idPercobaan);
    const API_NILAI = "../../backend/api/jawaban_kuis/nilai.php";

    if (!idPercobaan || idPercobaan < 1) {
        if (judulEl) judulEl.textContent = "Jawaban Siswa";
        tbody.innerHTML = "";
        PengajarCommon.showMessage("jawabanMessage", "ID percobaan tidak valid.", "error");
        return;
    }

    function esc(value) {
        return PengajarCommon.escapeHtml(value);
    }

    // Tombol kembali ke daftar hasil kuis yang sama (id_kuis dari URL, atau dari data bila tidak ada).
    function setBackLink(idKuis) {
        if (!backLink || !idKuis) return;
        backLink.href = "kuis-hasil.html?id_kuis=" + encodeURIComponent(idKuis) +
            (idKelas > 0 ? "&id_kelas=" + encodeURIComponent(idKelas) : "");
    }

    if (idKuisParam > 0) setBackLink(idKuisParam);

    function formatAngka(value) {
        return Number(value).toLocaleString("id-ID", { maximumFractionDigits: 2 });
    }

    // Jumlah soal isian yang masih menunggu penilaian.
    function countMenunggu(jawabanList) {
        return jawabanList.filter(function (item) {
            return item.tipe_soal === "isian" && item.status_penilaian === "menunggu";
        }).length;
    }

    // Ringkasan siswa dan nilai di bagian atas halaman.
    function renderSummary(data) {
        const percobaan = data.percobaan || {};
        const siswa = data.siswa || {};
        const kuis = data.kuis || {};
        const menunggu = countMenunggu(data.jawaban || []);

        if (judulEl) judulEl.textContent = (siswa.nama || "Siswa") + " (" + (siswa.kode_siswa || "-") + ")";

        infoEl.textContent =
            "Kuis: " + (kuis.judul || "-") +
            " | Mulai: " + (percobaan.waktu_mulai || "-") +
            " | Dikumpulkan: " + (percobaan.waktu_selesai || "-");

        const total = percobaan.nilai_total === null || percobaan.nilai_total === undefined
            ? "belum tersedia (masih " + menunggu + " soal isian menunggu penilaian)"
            : formatAngka(percobaan.nilai_total);

        nilaiEl.textContent =
            "Nilai otomatis (pilihan ganda): " + formatAngka(percobaan.nilai_otomatis || 0) +
            " | Nilai manual (isian): " + formatAngka(percobaan.nilai_manual || 0) +
            " | Nilai akhir: " + total;
    }

    // Jawaban pilihan ganda: huruf pilihan beserta isi pilihannya.
    function formatPilihan(item, huruf) {
        if (!huruf) return "";
        const isi = item.pilihan && item.pilihan[huruf] ? " - " + item.pilihan[huruf] : "";
        return huruf + isi;
    }

    function buildRowHtml(item, index) {
        const idJawaban = parseInt(item.id_jawaban, 10);
        const poin = Number(item.poin);
        const soalHtml = "<div style=\"white-space: pre-wrap;\">" + esc(item.soal) + "</div>";

        let tipe, jawabanHtml, kunci, hasil, nilaiCell, aksi;

        if (item.tipe_soal === "pilihan_ganda") {
            tipe = "Pilihan ganda";
            jawabanHtml = item.jawaban === null
                ? "<em>Tidak dijawab</em>"
                : esc(formatPilihan(item, item.jawaban));
            kunci = esc(formatPilihan(item, item.kunci_jawaban));
            hasil = item.jawaban === null ? "Tidak dijawab" : (item.benar ? "Benar" : "Salah");
            nilaiCell = esc(formatAngka(item.nilai_diperoleh || 0)) + " / " + esc(formatAngka(poin));
            aksi = "-";
        } else {
            tipe = "Isian";
            kunci = "-";

            if (item.jawaban === null) {
                // Siswa tidak menjawab: backend menetapkan nilai 0 dan menolak penilaian manual.
                jawabanHtml = "<em>Tidak dijawab</em>";
                hasil = "Tidak dijawab";
                nilaiCell = "0 / " + esc(formatAngka(poin));
                aksi = "-";
            } else {
                jawabanHtml = "<div style=\"white-space: pre-wrap;\">" + esc(item.jawaban) + "</div>";
                hasil = item.status_penilaian === "menunggu" ? "Menunggu penilaian" : "Sudah dinilai";

                const nilaiAwal = item.nilai_diperoleh === null || item.nilai_diperoleh === undefined
                    ? ""
                    : Number(item.nilai_diperoleh);

                nilaiCell =
                    "<input type=\"number\" class=\"input-nilai\" min=\"0\" max=\"" + poin +
                    "\" step=\"0.01\" value=\"" + nilaiAwal + "\" aria-label=\"Nilai soal " + (index + 1) + "\"> / " +
                    esc(formatAngka(poin));
                aksi = "<button type=\"button\" class=\"btn-simpan-nilai\" data-id=\"" + idJawaban +
                    "\" data-poin=\"" + poin + "\">Simpan</button>";
            }
        }

        return (
            "<tr>" +
            "<td>" + (index + 1) + "</td>" +
            "<td>" + tipe + "</td>" +
            "<td>" + soalHtml + "</td>" +
            "<td>" + jawabanHtml + "</td>" +
            "<td>" + kunci + "</td>" +
            "<td class=\"cell-hasil\">" + esc(hasil) + "</td>" +
            "<td>" + nilaiCell + "</td>" +
            "<td>" + aksi + "</td>" +
            "</tr>"
        );
    }

    async function fetchDetail() {
        const result = await apiRequest(API_DETAIL, { method: "GET" });
        return result.data || {};
    }

    async function loadDetail() {
        PengajarCommon.hideMessage("jawabanMessage");
        tbody.innerHTML = "<tr><td colspan=\"8\">Memuat data...</td></tr>";

        try {
            const data = await fetchDetail();
            const jawabanList = data.jawaban || [];

            renderSummary(data);
            if (!(idKuisParam > 0) && data.kuis) setBackLink(data.kuis.id_kuis);

            if (jawabanList.length === 0) {
                tbody.innerHTML = "<tr><td colspan=\"8\">Tidak ada data jawaban pada percobaan ini.</td></tr>";
                return;
            }

            tbody.innerHTML = jawabanList.map(buildRowHtml).join("");
        } catch (error) {
            tbody.innerHTML = "<tr><td colspan=\"8\">Gagal memuat data.</td></tr>";
            PengajarCommon.showMessage("jawabanMessage", error.message || "Gagal mengambil jawaban siswa.", "error");
        }
    }

    // Memeriksa nilai di browser; backend tetap memeriksa ulang. Mengembalikan pesan galat atau null.
    function validateNilai(rawValue, poin) {
        if (rawValue === "") return "Isi nilai lebih dulu.";

        const nilai = Number(rawValue);
        if (!isFinite(nilai) || nilai < 0) return "Nilai harus angka 0 atau lebih.";

        const sen = Math.round(nilai * 100);
        if (Math.abs(nilai * 100 - sen) > 1e-6) return "Nilai paling banyak 2 desimal.";
        if (sen > Math.round(poin * 100)) return "Nilai tidak boleh melebihi poin soal (maksimal " + formatAngka(poin) + ").";

        return null;
    }

    async function saveNilai(button) {
        const row = button.closest("tr");
        const input = row ? row.querySelector(".input-nilai") : null;
        if (!input) return;

        const idJawaban = parseInt(button.getAttribute("data-id"), 10);
        const poin = Number(button.getAttribute("data-poin"));
        const rawValue = String(input.value).trim();

        PengajarCommon.hideMessage("jawabanMessage");

        const problem = validateNilai(rawValue, poin);
        if (problem) {
            PengajarCommon.showMessage("jawabanMessage", problem, "error");
            return;
        }

        button.disabled = true;

        try {
            const result = await apiRequest(API_NILAI, {
                method: "POST",
                body: { id_jawaban: idJawaban, nilai: Number(rawValue) }
            });

            // Perbarui hanya baris ini, lalu segarkan ringkasan nilai dari data terbaru.
            const hasilCell = row.querySelector(".cell-hasil");
            if (hasilCell) hasilCell.textContent = "Sudah dinilai";

            PengajarCommon.showMessage("jawabanMessage", result.message || "Nilai tersimpan.", "success");

            try {
                renderSummary(await fetchDetail());
            } catch (refreshError) {
                // Nilai sudah tersimpan; ringkasan akan benar setelah halaman dimuat ulang.
            }
        } catch (error) {
            PengajarCommon.showMessage("jawabanMessage", error.message || "Gagal menyimpan nilai.", "error");
        } finally {
            button.disabled = false;
        }
    }

    tbody.addEventListener("click", function (event) {
        const button = event.target.closest(".btn-simpan-nilai");
        if (button) saveNilai(button);
    });

    loadDetail();
})();