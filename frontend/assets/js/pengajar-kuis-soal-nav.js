/*
================================================================================
LOKASI FILE : frontend/assets/js/pengajar-kuis-soal-nav.js
GUNA FILE   : Mengatur tautan di halaman kelola soal kuis (frontend/pengajar/kuis-soal.html).
              - Tautan "kembali" (#backToKelasLink): jika URL membawa id_kelas (dari tab Kuis
                di kelas-detail.html), mengarah ke tab Kuis kelas tersebut. Jika tidak, tetap
                ke dashboard.
              - Tautan "Lihat Hasil Kuis" (#hasilKuisLink): mengarah ke kuis-hasil.html
                dengan id_kuis (dan id_kelas bila ada) dari URL halaman ini.
              Perubahan: menambah tautan Lihat Hasil Kuis.
================================================================================
*/

(function () {
    "use strict";

    const params = new URLSearchParams(window.location.search);
    const idKelas = parseInt(params.get("id_kelas"), 10);
    const idKuis = parseInt(params.get("id_kuis"), 10);

    const link = document.getElementById("backToKelasLink");
    if (link && idKelas > 0) {
        link.href = "kelas-detail.html?id_kelas=" + encodeURIComponent(idKelas) + "&tab=aktivitas";
        link.textContent = "Kembali ke kelas";
    }

    const hasilLink = document.getElementById("hasilKuisLink");
    if (hasilLink && idKuis > 0) {
        hasilLink.href = "kuis-hasil.html?id_kuis=" + encodeURIComponent(idKuis) +
            (idKelas > 0 ? "&id_kelas=" + encodeURIComponent(idKelas) : "");
    }
})();