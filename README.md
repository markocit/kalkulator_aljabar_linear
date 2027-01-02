# Kalkulator Aljabar Linear Interaktif

Aplikasi web berbasis HTML, CSS, dan Vanilla JavaScript untuk menghitung **MEBT**, **Determinan**, **Invers**, dan **Sistem Persamaan Linear (SPL)** langsung di browser tanpa library matematika eksternal.

**Live Demo:** [markocit.github.io/kalkulator_aljabar_linear](https://markocit.github.io/kalkulator_aljabar_linear/)

---

## Fitur Utama

### Operasi Matriks & SPL
- **MEBT (Reduksi Baris):** Mengubah matriks (hingga **10×10**) ke bentuk eselon baris tereduksi menggunakan eliminasi Gauss-Jordan dengan *partial pivoting*.
- **Determinan:** Menghitung `det(A)` dari matriks persegi (hingga **10×10**) lewat reduksi ke segitiga atas. Otomatis memberi peringatan jika matriks tidak persegi.
- **Invers:** Mencari $A^{-1}$ dengan metode augmented $[A \mid I]$. Otomatis mendeteksi matriks non-persegi maupun matriks singular ($\det(A) = 0$).
- **SPL:** Menyelesaikan sistem persamaan linear (hingga **4 persamaan dan 5 variabel**). Mengidentifikasi secara otomatis:
  - **Solusi unik** (lengkap dengan pengecekan substitusi ke tiap persamaan)
  - **Solusi tak hingga** dalam bentuk parametrik (`t1`, `t2`, dst.)
  - **Tidak ada solusi (inkonsisten)** saat muncul baris kontradiksi

### Visualisasi & Diagnosis
- **Simulasi Langkah OBE:** Setiap perhitungan dilengkapi panel langkah demi langkah dengan kontrol *Sebelumnya*, *Berikutnya*, dan *Putar otomatis* / *Jeda*. Baris yang berubah dan elemen *pivot* disorot langsung pada tabel.
- **Kartu Diagnosis ("Analisis dan sifat matriks"):** Menampilkan label sifat matriks (ukuran, `Rank`, `Persegi`, `Identitas`, `Diagonal`, `Segitiga atas/bawah`, `Simetris`, `Singular`), penjelasan *pivot* dan *nullity*/variabel bebas, serta alasan baris tidak bebas jika matriks singular.
- **Grafik 2D (Canvas):** Khusus SPL **2 persamaan dan 2 variabel**, kedua garis $ax + by = c$ digambar otomatis lengkap dengan titik potongnya jika memiliki solusi unik.

### Kenyamanan Penggunaan
- **Mode Pecahan:** Sakelar untuk menampilkan hasil dan langkah operasi dalam bentuk pecahan sederhana (maks. penyebut 1000) atau desimal.
- **Contoh Soal (*Presets*):** 5 kasus siap pakai (*Solusi unik*, *Solusi tak hingga*, *Tanpa solusi*, *Matriks singular*, *Matriks simetris*).
- **Riwayat Sesi:** Menyimpan hingga 5 perhitungan terakhir selama sesi berlangsung (beserta format input aslinya) agar bisa dimuat ulang dengan satu klik.
- **Input & Aksesibilitas:** Mendukung bilangan bulat, desimal (koma maupun titik), pecahan `a/b`, notasi ilmiah, serta tanda minus Unicode (`−`). Dilengkapi validasi sel kosong, bukan angka, dan **penyebut nol**, tombol *Isi acak* (bilangan bulat -9 sampai 9), tombol *Salin hasil*, navigasi antar sel memakai tombol panah keyboard, serta sorotan baris-kolom (*crosshair*) saat kursor diarahkan.

---

## Cara Menggunakan

1. Buka aplikasi melalui tautan Live Demo atau jalankan `index.html` di browser.
2. Pilih tab operasi (**MEBT**, **Determinan**, **Invers**, atau **SPL**).
3. Atur jumlah **Baris/Persamaan** dan **Kolom/Variabel**.
4. Isi elemen matriks secara manual, gunakan tombol **Isi acak**, atau pilih dari menu **Contoh soal**.
5. Tekan **Hitung** (atau `Enter`) untuk melihat hasil, kartu diagnosis, dan simulasi langkah OBE.
6. Aktifkan sakelar **Tampilkan sebagai pecahan** kapan saja jika ingin mengubah format angka.

---

## Detail Teknis & Algoritma

Seluruh komputasi berjalan di sisi klien (`script.js`) tanpa dependensi eksternal, menggunakan konstanta toleransi global `EPSILON` ($\varepsilon = 10^{-10}$) untuk normalisasi *floating-point*, dengan pembagian modul berikut:

- **`MatrixUtils`** — Pembuatan/kloning array 2D, matriks identitas, *augment*, pertukaran baris, parsing & validasi input numerik (termasuk pecahan dan deteksi penyebut nol), normalisasi nol dengan `EPSILON`, dan konversi desimal ke pecahan.
- **`LinearAlgebra`** — Implementasi murni (tanpa DOM) untuk `mebt`, `determinant`, `inverse`, dan `solveSPL`, sekaligus merekam setiap langkah OBE beserta alasannya.
- **`MatrixExplainer`** — Menganalisis hasil perhitungan untuk mendeteksi ketergantungan linear antar baris/kolom, menghitung *rank* dan *nullity*, serta menyusun penjelasan tekstual.
- **`HistoryManager`** — Mengelola 5 riwayat perhitungan terbaru dalam memori sesi beserta teks input aslinya (`raw`).
- **`UIController`** — Menangani perpindahan tab, grid dinamis, navigasi keyboard, animasi langkah OBE, penggambaran Canvas 2D, serta penyalinan hasil ke *clipboard*.

---

## Teknologi

- **HTML5** — Struktur semantik dan aksesibilitas (`aria-pressed`, `aria-live`, `aria-invalid`, `role="switch"`).
- **CSS3** — Tata letak responsif dengan palet hangat terakota, animasi tab/langkah yang menghormati `prefers-reduced-motion`, dan font *Plus Jakarta Sans* serta *JetBrains Mono*.
- **JavaScript (ES6+)** — Logika aljabar linear, manipulasi DOM, dan Canvas API.

---

## Struktur Proyek

```text
kalkulator_aljabar_linear/
├── index.html  
├── style.css   
├── script.js   
└── README.md   