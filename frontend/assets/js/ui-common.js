/*
================================================================================
LOKASI FILE : frontend/assets/js/ui-common.js
GUNA FILE   : Handler UI murni (tanpa mengubah logika API PM) untuk komponen
              sidebar mobile drawer, modal logout, toggle form admin, dan
              interaksi tampilan siswa setelah pembersihan script inline.
================================================================================
*/

(function () {
    "use strict";

    // 1. Mobile Sidebar Drawer (#menuToggle & #appSidebar)
    var menuToggle = document.getElementById("menuToggle");
    var appSidebar = document.getElementById("appSidebar");
    if (menuToggle && appSidebar) {
        menuToggle.addEventListener("click", function () {
            appSidebar.classList.toggle("open");
        });
    }

    // 2. Modal Konfirmasi Logout (Custom Backdrop & Bootstrap Modal)
    var openLogoutModal = document.getElementById("openLogoutModal");
    var logoutModalBackdrop = document.getElementById("logoutModalBackdrop");
    var btnBatalLogout = document.getElementById("btnBatalLogout");
    var btnKonfirmasiLogout = document.getElementById("btnKonfirmasiLogout");
    var realLogoutBtn = document.getElementById("logoutButton");

    if (openLogoutModal && logoutModalBackdrop) {
        openLogoutModal.addEventListener("click", function () {
            logoutModalBackdrop.classList.add("show");
        });
    }

    if (btnBatalLogout && logoutModalBackdrop) {
        btnBatalLogout.addEventListener("click", function () {
            logoutModalBackdrop.classList.remove("show");
        });
    }

    if (btnKonfirmasiLogout) {
        btnKonfirmasiLogout.addEventListener("click", function () {
            if (typeof window.logout === "function") {
                window.logout();
            } else if (realLogoutBtn) {
                realLogoutBtn.click();
            }
        });
    }

    // 3. Tanggal Hari Ini (#currentDateText)
    var currentDateEl = document.getElementById("currentDateText");
    if (currentDateEl) {
        var now = new Date();
        currentDateEl.textContent = now.toLocaleDateString("id-ID", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
    }

    // 4. Toggle Form Admin: Kelas & Pengguna
    function bindViewToggle(openBtnId, closeBtnId, listViewId, formViewId) {
        var openBtn = document.getElementById(openBtnId);
        var closeBtn = document.getElementById(closeBtnId);
        var listView = document.getElementById(listViewId);
        var formView = document.getElementById(formViewId);

        if (openBtn && listView && formView) {
            openBtn.addEventListener("click", function () {
                listView.classList.add("d-none");
                formView.classList.remove("d-none");
            });
        }
        if (closeBtn && listView && formView) {
            closeBtn.addEventListener("click", function () {
                formView.classList.add("d-none");
                listView.classList.remove("d-none");
            });
        }
    }

    bindViewToggle("btnBukaTambahKelas", "btnBatalTambahKelas", "viewDataKelas", "viewTambahKelas");
    bindViewToggle("btnBukaTambahPengguna", "btnBatalTambahPengguna", "viewDataPengguna", "viewTambahPengguna");

    // 5. Siswa: Pengumpulan Tugas Tabs & Drag-and-Drop
    var tabUploadBtn = document.getElementById("tabUploadBtn");
    var tabTulisBtn = document.getElementById("tabTulisBtn");
    var panelUploadFile = document.getElementById("panelUploadFile");
    var panelTulisJawaban = document.getElementById("panelTulisJawaban");

    if (tabUploadBtn && tabTulisBtn && panelUploadFile && panelTulisJawaban) {
        tabUploadBtn.addEventListener("click", function () {
            tabUploadBtn.classList.add("active");
            tabTulisBtn.classList.remove("active");
            panelUploadFile.classList.remove("d-none");
            panelTulisJawaban.classList.add("d-none");
        });

        tabTulisBtn.addEventListener("click", function () {
            tabTulisBtn.classList.add("active");
            tabUploadBtn.classList.remove("active");
            panelTulisJawaban.classList.remove("d-none");
            panelUploadFile.classList.add("d-none");
        });
    }

    var dropzone = document.getElementById("dropzoneArea");
    var fileInput = document.getElementById("realFileInput");
    var fileNameDisplay = document.getElementById("selectedFileName");

    if (dropzone && fileInput) {
        dropzone.addEventListener("click", function () {
            fileInput.click();
        });

        fileInput.addEventListener("change", function () {
            if (fileInput.files.length > 0 && fileNameDisplay) {
                fileNameDisplay.style.display = "block";
                fileNameDisplay.textContent = "File terpilih: " + fileInput.files[0].name;
            }
        });

        ["dragenter", "dragover"].forEach(function (evt) {
            dropzone.addEventListener(evt, function (e) {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.add("dragover");
            });
        });

        ["dragleave", "drop"].forEach(function (evt) {
            dropzone.addEventListener(evt, function (e) {
                e.preventDefault();
                e.stopPropagation();
                dropzone.classList.remove("dragover");
            });
        });

        dropzone.addEventListener("drop", function (e) {
            var files = e.dataTransfer ? e.dataTransfer.files : null;
            if (files && files.length > 0) {
                fileInput.files = files;
                if (fileNameDisplay) {
                    fileNameDisplay.style.display = "block";
                    fileNameDisplay.textContent = "File terpilih: " + files[0].name;
                }
            }
        });
    }

    // 6. Siswa: Video Cover Click Handler (materi-detail.html)
    var videoCover = document.getElementById("videoCover");
    var videoIframe = document.getElementById("videoIframe");
    if (videoCover && videoIframe) {
        videoCover.addEventListener("click", function () {
            videoCover.classList.add("d-none");
            videoIframe.classList.remove("d-none");
        });
    }

    // 7. Siswa: Presensi Hari Ini UI Feedback (absensi.html)
    var btnHadir = document.getElementById("btnHadirHariIni");
    var hadirMessage = document.getElementById("hadirMessage");
    if (btnHadir && hadirMessage) {
        btnHadir.addEventListener("click", function () {
            btnHadir.disabled = true;
            btnHadir.textContent = "Tercatat Hadir ✓";
            btnHadir.classList.remove("btn-submit-attendance");
            btnHadir.classList.add("btn-sm", "btn-success");
            hadirMessage.hidden = false;
            hadirMessage.style.background = "#e8f8e8";
            hadirMessage.style.borderColor = "#2e7d32";
            hadirMessage.style.color = "#1b5e20";
            hadirMessage.textContent = "Kehadiran Anda pada pertemuan hari ini berhasil dicatat!";
        });
    }

    // 8. Siswa: Kuis Detail Pilihan & Navigasi Nomor Soal (kuis-detail.html)
    var quizOptions = document.querySelectorAll(".lms-quiz-option");
    if (quizOptions.length > 0) {
        quizOptions.forEach(function (opt) {
            opt.addEventListener("click", function () {
                quizOptions.forEach(function (o) {
                    o.classList.remove("selected");
                });
                opt.classList.add("selected");
            });
        });
    }

    var numBoxes = document.querySelectorAll(".lms-number-box");
    if (numBoxes.length > 0) {
        numBoxes.forEach(function (box) {
            box.addEventListener("click", function () {
                numBoxes.forEach(function (b) {
                    if (b.classList.contains("current")) {
                        b.classList.remove("current");
                        b.classList.add("answered");
                    }
                });
                box.classList.remove("answered");
                box.classList.add("current");
                var no = box.getAttribute("data-no");
                var progressText = document.getElementById("progressText");
                var quizProgressBar = document.getElementById("quizProgressBar");
                if (progressText && no) {
                    progressText.textContent = "Soal " + no + " dari 10";
                }
                if (quizProgressBar && no) {
                    quizProgressBar.style.width = (parseInt(no, 10) * 10) + "%";
                }
            });
        });
    }

    // 9. Siswa: Modal Ubah Foto Profil (profil.html)
    var inputFotoProfil = document.getElementById("inputFotoProfil");
    var previewFotoModal = document.getElementById("previewFotoModal");
    var btnSimpanFoto = document.getElementById("btnSimpanFoto");
    var avatarPreview = document.getElementById("avatarPreview");

    if (inputFotoProfil && previewFotoModal) {
        inputFotoProfil.addEventListener("change", function () {
            var file = inputFotoProfil.files && inputFotoProfil.files[0];
            if (!file) return;
            var reader = new FileReader();
            reader.onload = function (ev) {
                previewFotoModal.innerHTML = "<img src=\"" + ev.target.result + "\" alt=\"Preview\" class=\"w-100 h-100 object-fit-cover rounded-circle\">";
            };
            reader.readAsDataURL(file);
        });
    }

    if (btnSimpanFoto && previewFotoModal && avatarPreview) {
        btnSimpanFoto.addEventListener("click", function () {
            var img = previewFotoModal.querySelector("img");
            if (img) {
                avatarPreview.innerHTML = "<img src=\"" + img.src + "\" alt=\"Foto Profil\" class=\"w-100 h-100 object-fit-cover rounded-circle\">";
            }
        });
    }
})();
