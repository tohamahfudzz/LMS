/*
================================================================================
LOKASI FILE : frontend/assets/js/admin-pengguna.js
GUNA FILE   : Fitur pencarian dan hapus pada dua tabel di halaman admin/pengguna.html
              (Daftar Siswa #siswaTableBody dan Daftar Pengajar #pengajarTableBody).
              Baris tabel dan tombolnya dibuat oleh admin.js (class .btn-hapus-pengguna,
              atribut data-peran dan data-id).
              PENCARIAN
                Kotak #searchSiswa dan #searchPengajar menyaring baris tabelnya berdasarkan
                nama atau kode (tanpa membedakan huruf besar/kecil; beberapa kata harus
                cocok semuanya). Penyaringan bekerja pada data yang sudah dimuat, tanpa
                permintaan ke server, dan otomatis diterapkan lagi saat tabel dimuat ulang
                admin.js. Nomor urut menyesuaikan baris yang tampil; bila tidak ada yang
                cocok tampil "Tidak ada data yang cocok."
              HAPUS
                Tombol Hapus meminta konfirmasi "Apakah anda ingin menghapus pengguna
                [nama] [kode]?". Bila disetujui:
                POST ../../backend/api/admin/pengguna/delete.php
                Body: { peran, id_pengguna }
                lalu tabel dimuat ulang (window.adminRefreshSiswaList /
                window.adminRefreshPengajarList dari admin.js; bila belum ada, baris yang
                dihapus langsung dibuang dari tabel). Hasilnya, termasuk alasan penolakan
                dari server, tampil di #siswaMessage atau #pengajarMessage.
              Bergantung pada: api.js, auth.js, admin.js.
================================================================================
*/

(function () {
    "use strict";

    const API_DELETE = "../../backend/api/admin/pengguna/delete.php";

    const TABLES = [
        { peran: "siswa", tbodyId: "siswaTableBody", searchId: "searchSiswa",
          messageId: "siswaMessage", refresh: "adminRefreshSiswaList" },
        { peran: "pengajar", tbodyId: "pengajarTableBody", searchId: "searchPengajar",
          messageId: "pengajarMessage", refresh: "adminRefreshPengajarList" }
    ];

    function normalize(text) {
        return String(text == null ? "" : text).toLowerCase().replace(/\s+/g, " ").trim();
    }

    function showMessage(elementId, text, type) {
        const el = document.getElementById(elementId);
        if (!el) return;

        el.hidden = false;
        el.textContent = text;
        el.dataset.type = type || "error";

        // Pesan ada di bagian atas halaman; pastikan terlihat walaupun tabel panjang.
        if (typeof el.scrollIntoView === "function") {
            el.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
    }

    function hideMessage(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;

        el.hidden = true;
        el.textContent = "";
    }

    // Baris data = baris yang memiliki tombol Hapus (baris "Memuat..." dan "Belum ada data" tidak).
    function isDataRow(row) {
        return !!row.querySelector(".btn-hapus-pengguna");
    }

    function applyFilter(table) {
        const tbody = table.tbody;

        // Perubahan yang dibuat di sini tidak boleh memicu pengamat tabel lagi.
        table.observer.disconnect();

        const oldNoMatch = tbody.querySelector(".pengguna-no-match");
        if (oldNoMatch) oldNoMatch.remove();

        const tokens = normalize(table.input ? table.input.value : "").split(" ").filter(Boolean);
        const rows = Array.prototype.filter.call(tbody.querySelectorAll("tr"), isDataRow);
        let visible = 0;

        rows.forEach(function (row) {
            // Kolom 2 = Kode, kolom 3 = Nama.
            const text = normalize(row.children[1].textContent + " " + row.children[2].textContent);
            const match = tokens.every(function (token) { return text.indexOf(token) !== -1; });

            row.hidden = !match;

            if (match) {
                visible++;
                row.children[0].textContent = String(visible);
            }
        });

        if (rows.length > 0 && visible === 0) {
            tbody.insertAdjacentHTML(
                "beforeend",
                "<tr class=\"pengguna-no-match\"><td colspan=\"4\" class=\"text-center text-muted\">" +
                "Tidak ada data yang cocok.</td></tr>"
            );
        }

        table.observer.observe(tbody, { childList: true });
    }

    async function hapusPengguna(button) {
        const peran = button.getAttribute("data-peran");
        const idPengguna = parseInt(button.getAttribute("data-id"), 10);
        const table = TABLES.filter(function (item) { return item.peran === peran; })[0];

        if (!table || !table.tbody || !idPengguna) return;

        // Nama dan kode diambil dari sel tabel lewat textContent, jadi tanpa risiko HTML.
        const row = button.closest("tr");
        const kode = row.children[1].textContent.trim();
        const nama = row.children[2].textContent.trim();

        if (!window.confirm("Apakah anda ingin menghapus pengguna " + nama + " " + kode + "?")) return;

        hideMessage(table.messageId);
        button.disabled = true;

        try {
            const result = await apiRequest(API_DELETE, {
                method: "POST",
                body: { peran: peran, id_pengguna: idPengguna }
            });

            if (typeof window[table.refresh] === "function") {
                // admin.js membuat ulang tabel; filter pencarian diterapkan lagi oleh pengamat tabel.
                await window[table.refresh]();
            } else {
                row.remove();
                applyFilter(table);
            }

            showMessage(table.messageId, result.message || "Pengguna berhasil dihapus.", "success");
        } catch (error) {
            button.disabled = false;
            showMessage(table.messageId, error.message || "Gagal menghapus pengguna.", "error");
        }
    }

    TABLES.forEach(function (table) {
        table.tbody = document.getElementById(table.tbodyId);
        table.input = document.getElementById(table.searchId);

        if (!table.tbody) return;

        // Terapkan ulang pencarian setiap kali admin.js mengisi ulang tabel.
        table.observer = new MutationObserver(function () { applyFilter(table); });
        table.observer.observe(table.tbody, { childList: true });

        if (table.input) {
            table.input.addEventListener("input", function () { applyFilter(table); });
        }
    });

    document.addEventListener("click", function (event) {
        const button = event.target.closest(".btn-hapus-pengguna");
        if (button) hapusPengguna(button);
    });
})();