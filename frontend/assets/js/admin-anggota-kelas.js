/*
================================================================================
LOKASI FILE : frontend/assets/js/admin-anggota-kelas.js
GUNA FILE   : Tabel anggota kelas pada halaman admin/anggota-kelas.html.
              Menampilkan semua anggota kelas yang sedang dipilih (pengajar dan siswa) dengan
              kolom Nama, Kode, Peran, dan tombol Hapus. Tombol Hapus meminta konfirmasi
              yang menampilkan nama, kode, dan peran anggota, lalu mengeluarkannya dari kelas.
              - Daftar anggota  : GET  ../../backend/api/admin/kelas/anggota.php?id_kelas=
              - Keluarkan       : POST ../../backend/api/admin/kelas/keluarkan_anggota.php
                                  Body: { id_kelas, peran, id_anggota }
              Hanya keanggotaan di kelas yang dihapus; akun dan data siswa/pengajar tetap ada.
              Tabel dimuat ulang otomatis saat:
                - kelas di #idKelas dipilih atau daftar kelas selesai dimuat oleh admin.js
                  (termasuk pilihan awal dari ?id_kelas= di URL),
                - pengajar atau siswa berhasil dimasukkan lewat dua formulir di halaman yang sama
                  (dideteksi dari pesan sukses di #assignPengajarMessage dan #assignSiswaMessage),
                - seorang anggota berhasil dikeluarkan.
              admin.js tidak diubah. window.adminRefreshAnggota() juga tersedia untuk
              memuat ulang tabel secara manual.
              Bergantung pada: api.js, auth.js, admin.js (yang mengisi #idKelas).
================================================================================
*/

(function () {
    "use strict";

    const API_ANGGOTA = "../../backend/api/admin/kelas/anggota.php";
    const API_KELUARKAN = "../../backend/api/admin/kelas/keluarkan_anggota.php";

    const PERAN_LABEL = { pengajar: "Pengajar", siswa: "Siswa" };
    const PERAN_BADGE = { pengajar: "bg-primary", siswa: "bg-success" };

    const kelasSelect = document.getElementById("idKelas");
    const tbody = document.getElementById("anggotaTableBody");
    const summaryEl = document.getElementById("anggotaSummary");

    if (!kelasSelect || !tbody) return;

    // Anggota yang sedang tampil dan id kelasnya (dipakai tombol Hapus).
    let members = [];
    let loadedKelasId = null;

    // Penanda permintaan terakhir: respons lama (kelas diganti cepat-cepat) diabaikan.
    let requestCounter = 0;

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text == null ? "" : String(text);
        return div.innerHTML;
    }

    function showMessage(elementId, text, type) {
        const el = document.getElementById(elementId);
        if (!el) return;

        el.hidden = false;
        el.textContent = text;
        el.dataset.type = type || "error";
    }

    function hideMessage(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;

        el.hidden = true;
        el.textContent = "";
    }

    function setSummary(text) {
        if (summaryEl) summaryEl.textContent = text;
    }

    function messageRow(text) {
        return "<tr><td colspan=\"5\">" + escapeHtml(text) + "</td></tr>";
    }

    function renderRows() {
        if (members.length === 0) {
            tbody.innerHTML = messageRow("Belum ada anggota di kelas ini.");
            return;
        }

        tbody.innerHTML = members.map(function (item, index) {
            const label = PERAN_LABEL[item.peran] || item.peran;
            const badge = PERAN_BADGE[item.peran] || "bg-secondary";

            return (
                "<tr>" +
                "<td>" + (index + 1) + "</td>" +
                "<td>" + escapeHtml(item.nama) + "</td>" +
                "<td>" + escapeHtml(item.kode) + "</td>" +
                "<td><span class=\"badge " + badge + "\">" + escapeHtml(label) + "</span></td>" +
                "<td><button type=\"button\" class=\"btn btn-sm btn-outline-danger btn-keluarkan-anggota\"" +
                " data-index=\"" + index + "\">Hapus</button></td>" +
                "</tr>"
            );
        }).join("");
    }

    async function loadAnggota() {
        const thisRequest = ++requestCounter;
        hideMessage("anggotaListMessage");

        const idKelas = parseInt(kelasSelect.value, 10);

        if (!idKelas || idKelas < 1) {
            members = [];
            loadedKelasId = null;
            setSummary("Pilih kelas untuk melihat anggotanya.");
            tbody.innerHTML = messageRow("Pilih kelas terlebih dahulu.");
            return;
        }

        tbody.innerHTML = messageRow("Memuat data...");

        try {
            const url = API_ANGGOTA + "?id_kelas=" + encodeURIComponent(idKelas);
            const result = await apiRequest(url, { method: "GET" });
            if (thisRequest !== requestCounter) return;

            const data = result.data || {};
            members = data.anggota || [];
            loadedKelasId = idKelas;

            const jumlahPengajar = members.filter(function (item) { return item.peran === "pengajar"; }).length;
            const jumlahSiswa = members.length - jumlahPengajar;
            const namaKelas = data.kelas && data.kelas.nama_kelas ? data.kelas.nama_kelas : "";

            setSummary(
                (namaKelas ? namaKelas + " | " : "") +
                "Pengajar: " + jumlahPengajar + " | Siswa: " + jumlahSiswa
            );
            renderRows();
        } catch (error) {
            if (thisRequest !== requestCounter) return;

            members = [];
            loadedKelasId = null;
            setSummary("Anggota kelas tidak dapat ditampilkan.");
            tbody.innerHTML = messageRow("Gagal memuat data.");
            showMessage("anggotaListMessage", error.message || "Gagal mengambil daftar anggota.", "error");
        }
    }

    // Teks konfirmasi: pertanyaan lalu nama, kode, dan peran anggota.
    function buildConfirmText(member) {
        return (
            "Anda yakin akan mengeluarkan anggota ini dari kelas?\n\n" +
            "Nama: " + member.nama + "\n" +
            "Kode: " + member.kode + "\n" +
            "Peran: " + (PERAN_LABEL[member.peran] || member.peran)
        );
    }

    async function keluarkanAnggota(index, button) {
        const member = members[index];
        if (!member || !loadedKelasId) return;

        if (!window.confirm(buildConfirmText(member))) return;

        hideMessage("anggotaListMessage");
        button.disabled = true;

        try {
            const result = await apiRequest(API_KELUARKAN, {
                method: "POST",
                body: {
                    id_kelas: loadedKelasId,
                    peran: member.peran,
                    id_anggota: member.id_anggota
                }
            });

            await loadAnggota();
            showMessage("anggotaListMessage", result.message || "Anggota berhasil dikeluarkan dari kelas.", "success");
        } catch (error) {
            button.disabled = false;
            showMessage("anggotaListMessage", error.message || "Gagal mengeluarkan anggota.", "error");
        }
    }

    tbody.addEventListener("click", function (event) {
        const button = event.target.closest(".btn-keluarkan-anggota");
        if (!button) return;

        keluarkanAnggota(parseInt(button.getAttribute("data-index"), 10), button);
    });

    // Muat ulang dengan jeda singkat, supaya beberapa perubahan beruntun hanya memicu satu permintaan.
    let refreshTimer = null;
    function refreshSoon() {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(loadAnggota, 60);
    }

    kelasSelect.addEventListener("change", loadAnggota);

    // admin.js mengisi pilihan kelas secara asinkron; muat anggota setelah pilihan awal terpasang.
    new MutationObserver(refreshSoon).observe(kelasSelect, { childList: true });

    // Setelah pengajar atau siswa berhasil dimasukkan lewat formulir di halaman ini.
    ["assignPengajarMessage", "assignSiswaMessage"].forEach(function (id) {
        const el = document.getElementById(id);
        if (!el) return;

        new MutationObserver(function () {
            if (!el.hidden && el.dataset.type === "success") refreshSoon();
        }).observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
    });

    window.adminRefreshAnggota = loadAnggota;

    loadAnggota();
})();