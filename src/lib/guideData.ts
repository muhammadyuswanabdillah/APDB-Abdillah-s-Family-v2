import { ActiveTab } from '../types/finance';

export interface GuideSection {
  id: string;
  order: string;
  title: string;
  summary: string;
  targetTab: ActiveTab;
  targetLabel: string;
  steps: Array<{
    title: string;
    detail: string;
  }>;
  tips: string[];
}

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'start-login',
    order: '01',
    title: 'Memulai Aplikasi & Masuk dengan Akun Google',
    summary:
      'Langkah pertama membuka aplikasi, menghubungkan akun Google, dan menyiapkan data awal keluarga.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Masuk menggunakan Google',
        detail:
          'Pada halaman awal, klik tombol "Masuk dengan Google". Pilih akun Google yang akan digunakan untuk menyimpan seluruh buku kas keluarga Anda secara terenkripsi di Firestore.',
      },
      {
        title: 'Uji coba cepat dengan Contoh Data (Opsional)',
        detail:
          'Jika baru pertama kali memakai aplikasi dan data masih kosong, klik tombol "Muat Contoh Data" di halaman Ringkasan. Sistem akan membuat contoh rekening, dompet tunai, serta transaksi bulan berjalan.',
      },
      {
        title: 'Pilih bulan laporan di bagian atas',
        detail:
          'Gunakan panah kiri dan kanan pada pemilih bulan di header atas untuk berpindah antar periode bulan.',
      },
    ],
    tips: [
      'Gunakan satu akun Google keluarga yang sama agar catatan Ayah, Ibu, dan pengeluaran Bersama terkumpul dalam satu buku kas.',
    ],
  },
  {
    id: 'header-banner',
    order: '02',
    title: 'Mengganti Nama Header, Tema & Slideshow Banner',
    summary:
      'Cara mempersonalisasi nama aplikasi pada header, memilih layout dan tema warna, serta mengatur slideshow banner beranda.',
    targetTab: 'overview',
    targetLabel: 'Lihat Banner di Ringkasan',
    steps: [
      {
        title: 'Buka pengaturan Tampilan, Header & Banner',
        detail:
          'Klik tombol "Layout & Tema" di sidebar kiri, tombol "Tampilan" di bar atas, atau klik langsung teks nama aplikasi pada header.',
      },
      {
        title: 'Ganti nama aplikasi & subjudul',
        detail:
          'Pada tab "Header & Banner", ubah kolom Nama Header / Aplikasi (misalnya "Kas Keluarga Abdillah") dan subjudul sesuai selera. Perubahan langsung tersimpan dan memperbarui judul browser.',
      },
      {
        title: 'Kelola Slideshow Banner',
        detail:
          'Aktifkan atau nonaktifkan slideshow banner, atur kecepatan putar otomatis (4, 7, atau 10 detik), edit teks slide yang ada, atau tambahkan slide baru dengan tautan gambar atau latar gradasi.',
      },
      {
        title: 'Pilih Layout & Tema Warna',
        detail:
          'Pindah ke tab "Layout & Tema" untuk memilih antara Sidebar Klasik, Atas Terpadu, atau Ringkas & Padat serta 4 tema warna termasuk Mode Malam Gelap.',
      },
    ],
    tips: [
      'Anda juga dapat menekan tombol "Atur Banner" langsung di pojok kanan bawah slideshow pada halaman Ringkasan.',
    ],
  },
  {
    id: 'funding-sources',
    order: '03',
    title: 'Mengelola Sumber Dana (Rekening, Tunai & Dompet)',
    summary:
      'Cara mendaftarkan rekening bank, uang tunai, dompet digital, dan tabungan keluarga agar saldo selalu akurat.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Buka menu Sumber Dana',
        detail:
          'Pilih menu "Sumber Dana" pada navigasi utama untuk melihat seluruh kantong keuangan keluarga beserta rincian total masuk, total keluar, dan saldo terkini.',
      },
      {
        title: 'Tambah Sumber Dana baru',
        detail:
          'Klik "+ Tambah Sumber Dana", lalu isi nama akun (misalnya "BCA Utama" atau "Dompet Tunai Rumah"), pilih jenis akun (Rekening Bank, Uang Tunai, Dompet Digital, atau Tabungan), dan masukkan Saldo Awal.',
      },
      {
        title: 'Perbarui atau rapikan daftar sumber dana',
        detail:
          'Gunakan ikon pensil untuk mengubah nama atau saldo awal jika ada penyesuaian, atau ikon tempat sampah untuk menghapus sumber dana yang tidak lagi dipakai.',
      },
    ],
    tips: [
      'Saldo saat ini dihitung otomatis dari Saldo Awal + Total Pemasukan - Total Pengeluaran yang terhubung ke sumber dana tersebut.',
    ],
  },
  {
    id: 'ledger-transactions',
    order: '04',
    title: 'Mencatat Pemasukan & Pengeluaran di Buku Kas',
    summary:
      'Panduan mencatat transaksi harian, menyaring berdasarkan pos pengeluaran, dan mencari catatan lama.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Klik tombol Catat Transaksi',
        detail:
          'Tombol utama "+ Catat Transaksi" selalu tersedia di pojok kanan atas layar dari halaman mana pun.',
      },
      {
        title: 'Pilih jenis, kategori, dan sumber dana',
        detail:
          'Pilih "Pengeluaran" atau "Pemasukan", tentukan kategori (9 pos rutin rumah tangga atau 5 kategori pemasukan), pilih sumber dana, tanggal, anggota keluarga (Ayah/Ibu/Bersama), nominal, serta keterangan singkat.',
      },
      {
        title: 'Saring dan cari di Buku Kas',
        detail:
          'Masuk ke menu "Buku Kas" untuk menyaring transaksi berdasarkan bulan terpilih, jenis transaksi, kategori, sumber dana, atau kata kunci keterangan.',
      },
      {
        title: 'Klik grafik donat untuk filter cepat',
        detail:
          'Di halaman Ringkasan, Anda dapat menyentuh potongan grafik donat atau baris kategori untuk langsung melompat ke Buku Kas yang sudah tersaring pada kategori tersebut.',
      },
    ],
    tips: [
      'Pastikan sumber dana sudah dibuat terlebih dahulu sebelum mencatat transaksi agar saldo tiap rekening terhitung tepat.',
    ],
  },
  {
    id: 'budgets',
    order: '05',
    title: 'Menetapkan Batas Anggaran Bulanan',
    summary:
      'Cara mengatur pagu belanja bulanan pada 9 pos pengeluaran keluarga agar arus kas tetap terkendali.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Buka menu Anggaran',
        detail:
          'Pilih "Anggaran" untuk melihat daftar 9 kategori pengeluaran beserta total yang sudah terpakai pada bulan terpilih.',
      },
      {
        title: 'Isi batas anggaran tiap pos',
        detail:
          'Masukkan nominal batas bulanan pada kolom kategori (misalnya Rp 2.500.000 untuk Keperluan Rumah Tangga), lalu klik "Simpan".',
      },
      {
        title: 'Pantau status warna indikator',
        detail:
          'Indikator hijau menandakan pengeluaran aman, kuning berarti mendekati batas (>=85%), dan merah menandakan pengeluaran sudah melewati anggaran.',
      },
    ],
    tips: [
      'Isi angka 0 lalu simpan jika Anda ingin menonaktifkan batas anggaran pada kategori tertentu.',
    ],
  },
  {
    id: 'reminders',
    order: '06',
    title: 'Mengatur Pengingat Tagihan Rutin & Notifikasi',
    summary:
      'Cara menjadwalkan tagihan bulanan seperti KPR, listrik, dan internet lengkap dengan notifikasi pengingat.',
    targetTab: 'reminders',
    targetLabel: 'Buka Pengingat',
    steps: [
      {
        title: 'Buat jadwal pengingat baru',
        detail:
          'Buka menu "Pengingat", klik "+ Tambah Pengingat" (atau "Muat Contoh Tagihan" untuk isi cepat), lalu masukkan nama tagihan, kategori, estimasi nominal, tanggal jatuh tempo (1–31), dan berapa hari sebelumnya ingin diingatkan.',
      },
      {
        title: 'Aktifkan notifikasi browser (Opsional)',
        detail:
          'Klik tombol notifikasi di halaman Pengingat untuk mengizinkan browser memunculkan pemberitahuan saat ada tagihan jatuh tempo atau terlambat.',
      },
      {
        title: 'Bayar tagihan dalam satu klik',
        detail:
          'Saat tagihan sudah dibayar, klik tombol "Bayar Sekarang" pada kartu tagihan. Formulir transaksi akan terisi otomatis dan status tagihan langsung berubah menjadi Lunas Bulan Ini.',
      },
    ],
    tips: [
      'Ikon lonceng di header atas selalu menampilkan jumlah peringatan aktif termasuk tagihan mendesak dan anggaran yang melebihi batas.',
    ],
  },
  {
    id: 'google-sheets',
    order: '07',
    title: 'Sinkronisasi Laporan ke Google Sheets',
    summary:
      'Panduan mengekspor seluruh ringkasan keuangan, buku kas, sumber dana, dan anggaran ke spreadsheet Google Drive Anda.',
    targetTab: 'sheets',
    targetLabel: 'Buka Google Sheets',
    steps: [
      {
        title: 'Hubungkan akses Google Sheets',
        detail:
          'Buka menu "Google Sheets" dan klik "Hubungkan Google Sheets" untuk memberikan izin baca/tulis spreadsheet pada sesi ini.',
      },
      {
        title: 'Buat spreadsheet baru atau tautkan file lama',
        detail:
          'Pilih "Buat & Ekspor Laporan" untuk membuat file baru otomatis berisi 4 tab (Ringkasan, Buku Kas, Sumber Dana, Anggaran), atau tempel URL Google Sheets yang sudah Anda miliki.',
      },
      {
        title: 'Sinkronkan & pratinjau isi sheet',
        detail:
          'Setiap kali ada pembaruan transaksi, klik "Sinkronkan Laporan Sekarang" lalu konfirmasi. Anda dapat memeriksa isi tiap tab langsung di bagian Pratinjau Isi Sheet.',
      },
    ],
    tips: [
      'Melepas tautan di aplikasi ("Putuskan") tidak akan menghapus file spreadsheet asli yang ada di Google Drive Anda.',
    ],
  },
  {
    id: 'media-player',
    order: '08',
    title: 'Menggunakan Pemutar Musik, Radio & YouTube',
    summary:
      'Cara memutar audio relaksasi, lagu lokal, siaran radio online, maupun video YouTube sambil tetap mencatat keuangan.',
    targetTab: 'media',
    targetLabel: 'Buka Pemutar Media',
    steps: [
      {
        title: 'Pilih jenis media di menu Media',
        detail:
          'Buka menu "Media" lalu pilih tab Musik, Radio, atau YouTube sesuai kebutuhan keluarga.',
      },
      {
        title: 'Putar Musik atau unggah lagu sendiri',
        detail:
          'Putar salah satu dari 4 musik ambient bawaan yang bekerja tanpa internet, atau tambahkan file MP3/WAV dari perangkat serta URL audio ke daftar putar pribadi.',
      },
      {
        title: 'Dengarkan Radio Streaming & tambah stasiun',
        detail:
          'Pilih stasiun radio yang tersedia atau tambahkan URL stream radio favorit keluarga. Musik dan radio tetap berputar melalui mini-player meski Anda berpindah ke tab Ringkasan atau Buku Kas.',
      },
      {
        title: 'Tonton video YouTube langsung di aplikasi',
        detail:
          'Pada tab YouTube, tempelkan tautan video YouTube atau ID video (contoh: youtube.com/watch?v=...) untuk langsung memutar dan menyimpannya ke daftar putar.',
      },
    ],
    tips: [
      'Gunakan penggeser volume di bagian atas pemutar media atau tombol jeda pada mini-player mengambang untuk kontrol cepat.',
    ],
  },
  {
    id: 'changelog',
    order: '09',
    title: 'Memantau Riwayat Pembaruan di Log Update',
    summary:
      'Cara menelusuri catatan versi sejak awal aplikasi dibuat menggunakan fitur pencarian, filter kategori, dan pagination.',
    targetTab: 'changelog',
    targetLabel: 'Buka Log Update',
    steps: [
      {
        title: 'Buka menu Log Update',
        detail:
          'Pilih "Log Update" untuk melihat daftar kronologis pembaruan aplikasi lengkap dengan nomor versi, tanggal rilis, dan rincian perubahan.',
      },
      {
        title: 'Gunakan pencarian & filter kategori',
        detail:
          'Ketik kata kunci (misalnya "Google Sheets", "2026", atau "v1.5") pada kolom pencarian, atau pilih kategori Fitur Baru, Peningkatan, Keamanan, dan Perbaikan.',
      },
      {
        title: 'Navigasi halaman & catat update kustom',
        detail:
          'Gunakan kontrol pagination di bagian bawah untuk berpindah halaman, ubah jumlah tampilan (5 atau 10 per halaman), atau klik "+ Catat Update" untuk menambah catatan rilis keluarga Anda sendiri.',
      },
    ],
    tips: [
      'Semua perubahan fitur sejak versi pertama v1.0.0 terdokumentasi urut dari yang terbaru hingga awal pembuatan aplikasi.',
    ],
  },
  {
    id: 'ai-receipt-scan',
    order: '10',
    title: 'Scan Struk Belanja & Screenshot Marketplace (AI)',
    summary:
      'Cara mencatat pengeluaran atau pemasukan lebih cepat dengan memindai foto struk kasir atau tangkapan layar checkout Shopee, Tokopedia, TikTok Shop, dan transfer bank.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Buka formulir Catat Transaksi',
        detail:
          'Klik tombol "+ Catat Transaksi" di pojok kanan atas atau dari halaman Buku Kas.',
      },
      {
        title: 'Unggah foto struk atau screenshot checkout',
        detail:
          'Pada kotak "Scan Struk / Screenshot Belanja (AI)" di bagian atas formulir, pilih foto struk belanja atau screenshot pesanan marketplace dari galeri HP/komputer Anda.',
      },
      {
        title: 'Periksa hasil pengisian otomatis & simpan',
        detail:
          'Sistem AI akan mengisi Jenis Transaksi, Kategori, Nominal, Tanggal, dan Keterangan toko secara otomatis. Pastikan nominal dan sumber dana sudah sesuai lalu klik "Simpan Transaksi".',
      },
    ],
    tips: [
      'Gunakan gambar yang terang dan menampilkan total pembayaran agar pembacaan nominal oleh AI lebih akurat.',
    ],
  },
  {
    id: 'csv-marketplace-import',
    order: '11',
    title: 'Impor CSV Belanja Marketplace & Mutasi Bank',
    summary:
      'Cara mengimpor puluhan hingga ratusan riwayat pesanan Shopee/Tokopedia/TikTok Shop atau mutasi rekening bank sekaligus melalui file CSV.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas & Impor',
    steps: [
      {
        title: 'Unduh file CSV dari marketplace atau e-banking',
        detail:
          'Ekspor riwayat pesanan/penjualan dari Shopee Seller, Tokopedia, TikTok Shop, atau unduh mutasi rekening (.csv/.tsv) dari layanan perbankan Anda.',
      },
      {
        title: 'Buka modal Impor CSV / Marketplace',
        detail:
          'Masuk ke menu "Buku Kas", lalu klik tombol "Impor CSV / Marketplace" di sebelah tombol Unduh CSV.',
      },
      {
        title: 'Sesuaikan pemetaan kolom & pratinjau',
        detail:
          'Pilih file CSV, tentukan jenis laporan (Deteksi Otomatis, Belanja Marketplace, atau Pencairan Toko), pilih Sumber Dana tujuan, periksa baris yang dicentang pada tabel pratinjau, lalu klik "Impor Transaksi".',
      },
    ],
    tips: [
      'Anda dapat mengubah kategori per baris langsung di tabel pratinjau sebelum data masuk ke Buku Kas.',
    ],
  },
  {
    id: 'savings-goals',
    order: '12',
    title: 'Merencanakan Target Tabungan Keluarga',
    summary:
      'Cara menetapkan target Dana Darurat, Pendidikan Anak, Liburan, atau Qurban lengkap dengan hitungan setoran bulanan otomatis.',
    targetTab: 'goals',
    targetLabel: 'Buka Target Tabungan',
    steps: [
      {
        title: 'Tambah target baru',
        detail:
          'Buka menu "Target Tabungan", klik "+ Tambah Target", lalu isi nama target, kategori, target nominal, dan bulan target tercapai.',
      },
      {
        title: 'Pilih mode pelacakan saldo',
        detail:
          'Anda bisa memilih "Catat Manual" untuk menambah progres setoran secara berkala, atau menautkan target ke salah satu Sumber Dana (misalnya rekening tabungan khusus) agar progres mengikuti saldo rekening secara otomatis.',
      },
      {
        title: 'Pantau saran sisihan bulanan',
        detail:
          'Jika bulan target diisi, aplikasi menghitung otomatis berapa Rupiah yang perlu disisihkan tiap bulan hingga target tercapai.',
      },
    ],
    tips: [
      'Memisahkan rekening khusus tabungan pada menu Sumber Dana memudahkan pelacakan target otomatis.',
    ],
  },
  {
    id: 'trends-pdf-report',
    order: '13',
    title: 'Melihat Grafik Tren 6–12 Bulan & Cetak PDF',
    summary:
      'Cara membandingkan kesehatan arus kas keluarga lintas bulan dan menyimpan laporan resmi dalam format PDF.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Pilih rentang 6 atau 12 bulan',
        detail:
          'Masuk ke menu "Tren & PDF", lalu pilih tombol "6 Bulan" atau "12 Bulan" untuk melihat perbandingan pemasukan dan pengeluaran per bulan.',
      },
      {
        title: 'Evaluasi rasio tabungan & pos terbesar',
        detail:
          'Periksa Rasio Tabungan di kartu KPI atas, tabel selisih bersih bulanan, serta daftar kategori pengeluaran terbesar selama periode tersebut.',
      },
      {
        title: 'Cetak atau Simpan sebagai PDF',
        detail:
          'Klik tombol "Cetak / Simpan PDF", lalu pilih "Save as PDF" pada dialog cetak browser untuk menyimpan dokumen laporan keuangan keluarga yang bersih.',
      },
    ],
    tips: [
      'Gunakan pemilih bulan di header atas jika ingin menggeser bulan akhir periode laporan.',
    ],
  },
  {
    id: 'family-multi-account',
    order: '14',
    title: 'Kelola Anggota Pencatat & Sinkronisasi Multi-Akun',
    summary:
      'Cara menambah nama anggota keluarga baru pada pilihan pencatat transaksi serta memindahkan/berbagi buku kas antar akun Google.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Tambah anggota keluarga kustom',
        detail:
          'Buka menu "Keluarga & Akun", masukkan nama anggota (misalnya "Kakak", "Adik", atau "Nenek") beserta perannya. Nama tersebut otomatis tersedia di dropdown pencatat transaksi.',
      },
      {
        title: 'Ekspor & Impor Paket Keluarga (.JSON)',
        detail:
          'Klik "Ekspor Paket Keluarga" untuk mengunduh seluruh sumber dana, transaksi, anggaran, pengingat, dan target tabungan ke satu file .json, lalu impor di akun Google pasangan atau perangkat cadangan.',
      },
      {
        title: 'Sinkronisasi real-time satu akun keluarga',
        detail:
          'Untuk pencatatan bersama yang langsung muncul seketika di dua ponsel tanpa ekspor manual, gunakan satu akun Google keluarga bersama di kedua perangkat.',
      },
    ],
    tips: [
      'Lakukan Ekspor Paket Keluarga secara berkala sebagai cadangan offline yang aman di penyimpanan pribadi Anda.',
    ],
  },
  {
    id: 'internal-transfer',
    order: '15',
    title: 'Transfer Saldo Antar Sumber Dana (Mutasi Internal)',
    summary:
      'Cara memindahkan saldo antar rekening, dompet tunai, atau e-wallet (misal tarik tunai ATM atau top-up e-wallet) tanpa merusak total laporan pengeluaran bulanan.',
    targetTab: 'sources',
    targetLabel: 'Buka Sumber Dana',
    steps: [
      {
        title: 'Klik tombol Transfer Saldo',
        detail:
          'Buka menu "Sumber Dana" (atau kartu Sumber Dana di Ringkasan) lalu klik "Transfer Saldo". Pastikan minimal terdapat 2 sumber dana terdaftar.',
      },
      {
        title: 'Pilih rekening asal, tujuan, dan nominal',
        detail:
          'Tentukan Sumber Asal (mis. BCA Utama), Sumber Tujuan (mis. Dompet Tunai / GoPay), nominal transfer, tanggal, dan catatan singkat.',
      },
      {
        title: 'Simpan mutasi & cek saldo otomatis',
        detail:
          'Saldo sumber asal langsung berkurang dan saldo tujuan langsung bertambah, sedangkan total pemasukan/pengeluaran bulanan tetap akurat.',
      },
    ],
    tips: [
      'Gunakan fitur ini setiap kali tarik tunai ATM, setor tunai, atau isi saldo e-wallet agar pencatatan tidak terhitung dobel.',
    ],
  },
  {
    id: 'ai-insights-qa',
    order: '16',
    title: 'Analisis & Tanya-Jawab Keuangan Keluarga (AI)',
    summary:
      'Cara mendapatkan evaluasi arus kas bulanan, peringatan lonjakan kategori, serta jawaban interaktif atas kondisi keuangan keluarga.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Buka menu Tren & PDF',
        detail:
          'Masuk ke menu "Tren & PDF" lalu gulir ke bagian "Asisten Analisis Keuangan Keluarga (AI)".',
      },
      {
        title: 'Pilih pertanyaan cepat atau tulis pertanyaan sendiri',
        detail:
          'Klik salah satu tombol saran (misalnya "Evaluasi bulan ini", "Pos paling boros", atau "Strategi tambah tabungan"), atau ketik pertanyaan spesifik Anda lalu klik kirim.',
      },
      {
        title: 'Ikuti sorotan & rekomendasi praktis',
        detail:
          'AI membaca ringkasan kas, anggaran, dan target tabungan keluarga Anda untuk menyajikan poin evaluasi singkat beserta 3 langkah aksi.',
      },
    ],
    tips: [
      'Bagian asisten AI otomatis disembunyikan saat Anda mencetak atau menyimpan PDF laporan resmi.',
    ],
  },
  {
    id: 'smart-quick-input',
    order: '17',
    title: 'Catat Cepat 1 Kalimat di Formulir Transaksi',
    summary:
      'Cara mencatat pemasukan atau pengeluaran cukup dengan mengetik satu kalimat santai dalam bahasa sehari-hari.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Buka formulir Catat Transaksi',
        detail:
          'Klik tombol "+ Catat Transaksi" di pojok kanan atas layar.',
      },
      {
        title: 'Ketik kalimat transaksi pada kotak Catat Cepat AI',
        detail:
          'Tulis kalimat seperti "Beli token listrik 200rb pakai BCA oleh Ibu" atau "Terima gaji 8jt ke Mandiri", lalu klik "Isi Form" atau tekan Enter.',
      },
      {
        title: 'Periksa pengisian otomatis lalu simpan',
        detail:
          'Jenis transaksi, nominal, kategori, sumber dana, anggota keluarga, dan deskripsi akan terisi otomatis. Periksa sekilas lalu klik "Simpan Transaksi".',
      },
    ],
    tips: [
      'Mendukung singkatan nominal seperti "rb", "ribu", "k", "jt", dan "juta" serta kata waktu seperti "kemarin" atau "hari ini".',
    ],
  },
  {
    id: 'shopping-wishlist',
    order: '18',
    title: 'Daftar Belanja & Wishlist Keluarga',
    summary:
      'Cara mencatat rencana belanja rutin, kebutuhan mendesak, dan barang impian keluarga agar pengeluaran terencana dan tidak impulsif.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Tambahkan item belanja atau wishlist',
        detail:
          'Buka menu "Belanja & Wishlist", klik "+ Tambah Item", isi nama barang, kategori, perkiraan harga satuan, jumlah, dan tingkat prioritas (Penting, Bulanan, atau Wishlist).',
      },
      {
        title: 'Saring prioritas & centang saat sudah dibeli',
        detail:
          'Gunakan filter prioritas saat berbelanja untuk memfokuskan anggaran pada pos Penting dan Bulanan terlebih dahulu.',
      },
      {
        title: 'Beli & Catat ke Buku Kas dalam 1 klik',
        detail:
          'Klik "Beli & Catat" pada item yang dibeli. Formulir transaksi langsung terisi dan item otomatis ditandai selesai begitu transaksi disimpan.',
      },
    ],
    tips: [
      'Estimasi total belanja tertunda di bagian atas membantu mencegah belanja melebihi sisa kas bulan ini.',
    ],
  },
  {
    id: 'zakat-thr-planner',
    order: '19',
    title: 'Kalkulator Zakat & Perencana Alokasi THR',
    summary:
      'Cara menghitung kewajiban Zakat Penghasilan dan Zakat Mal keluarga secara tepat serta membagi porsi dana THR agar tidak cepat habis.',
    targetTab: 'zakat',
    targetLabel: 'Buka Zakat & THR',
    steps: [
      {
        title: 'Hitung Zakat Penghasilan & Zakat Mal',
        detail:
          'Buka menu "Zakat & THR", sesuaikan harga emas per gram saat ini, lalu klik "Ambil dari Buku Kas" atau isi manual penghasilan/harta simpanan untuk melihat status wajib zakat dan nominal 2,5%.',
      },
      {
        title: 'Rencanakan pembagian dana THR',
        detail:
          'Pindah ke tab "Alokasi THR", masukkan total THR yang diterima, lalu atur persentase untuk Zakat/Sedekah, Orang Tua, Mudik, Lebaran, dan Simpanan hingga totalnya 100%.',
      },
      {
        title: 'Catat penyaluran ke Buku Kas',
        detail:
          'Klik tombol "Catat ke Buku Kas" pada kotak hasil Zakat atau di tiap pos THR untuk langsung membukukan pengeluarannya.',
      },
    ],
    tips: [
      'Mengunci porsi simpanan minimal 20% di awal pembagian THR menjaga kondisi kas tetap aman setelah hari raya.',
    ],
  },
  {
    id: 'debts-receivables',
    order: '20',
    title: 'Mencatat Hutang, Cicilan & Piutang Keluarga',
    summary:
      'Cara melacak sisa cicilan atau pinjaman yang wajib dibayar serta piutang yang dipinjam pihak lain agar arus kas tetap sehat.',
    targetTab: 'debts',
    targetLabel: 'Buka Hutang & Piutang',
    steps: [
      {
        title: 'Tambah catatan hutang atau piutang',
        detail:
          'Buka menu "Hutang & Piutang", klik "+ Catat Hutang / Piutang", pilih jenisnya, lalu isi nama pihak/lembaga, keperluan, total pokok, dan tanggal jatuh tempo jika ada.',
      },
      {
        title: 'Catat pembayaran cicilan atau penerimaan pelunasan',
        detail:
          'Klik tombol "Bayar Cicilan / Pelunasan" atau "Terima Pembayaran" pada kartu catatan, masukkan nominal yang dibayar, lalu centang opsi "Sekalian catat ke Buku Kas" agar saldo rekening ikut terbarui.',
      },
    ],
    tips: [
      'Gunakan filter "Hutang Aktif" dan "Piutang Aktif" untuk memeriksa tagihan yang mendekati tenggat waktu.',
    ],
  },
  {
    id: 'assets-net-worth',
    order: '21',
    title: 'Memantau Aset Emas & Kekayaan Bersih Keluarga',
    summary:
      'Cara menggabungkan saldo kas, simpanan emas, properti, kendaraan, dan investasi dikurangi hutang menjadi satu angka Kekayaan Bersih.',
    targetTab: 'assets',
    targetLabel: 'Buka Aset & Kekayaan',
    steps: [
      {
        title: 'Perbarui acuan harga emas per gram',
        detail:
          'Pada menu "Aset & Kekayaan", masukkan harga emas per gram saat ini lalu klik "Perbarui / gram". Seluruh aset emas yang dicatat dalam gram otomatis menyesuaikan nilainya.',
      },
      {
        title: 'Daftarkan aset non-kas keluarga',
        detail:
          'Klik "+ Tambah Aset" untuk mencatat emas/logam mulia, properti, kendaraan, reksadana, atau deposito. Kekayaan Bersih di bagian atas otomatis menghitung (Kas + Aset + Piutang - Hutang).',
      },
    ],
    tips: [
      'Gunakan tombol "Hitung Zakat Mal" di banner atas untuk meninjau kewajiban zakat tahunan dari total harta bersih.',
    ],
  },
  {
    id: 'ledger-member-duplicate',
    order: '22',
    title: 'Rekap per Anggota & Duplikat Transaksi Cepat',
    summary:
      'Cara memantau pengeluaran masing-masing anggota keluarga serta menyalin transaksi berulang di Buku Kas hanya dalam satu klik.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Filter & lihat Rekap per Anggota',
        detail:
          'Di menu "Buku Kas", pilih nama anggota pada kolom filter keempat atau klik tombol "Rekap per Anggota" untuk melihat total pemasukan dan pengeluaran tiap anggota keluarga.',
      },
      {
        title: 'Duplikat transaksi dengan 1 klik',
        detail:
          'Klik ikon salin (Catat ulang) di sisi kanan baris transaksi mana saja untuk langsung membuka formulir Catat Transaksi berisi rincian serupa dengan tanggal hari ini.',
      },
    ],
    tips: [
      'Mengetuk kartu anggota di dalam panel Rekap per Anggota langsung menyaring tabel Buku Kas untuk anggota tersebut.',
    ],
  },
  {
    id: 'quick-templates-daily-limit',
    order: '23',
    title: 'Template Transaksi Cepat & Batas Belanja Harian Aman',
    summary:
      'Cara mencatat pengeluaran rutin dalam 1 klik dengan template serta membaca jatah belanja harian aman di halaman Ringkasan.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Gunakan Template Transaksi Cepat di formulir Catat Transaksi',
        detail:
          'Buka "+ Catat Transaksi", klik salah satu chip Template Cepat (misalnya Token Listrik, Isi BBM, atau Belanja Dapur) untuk mengisi jenis, kategori, nominal, dan keterangan seketika.',
      },
      {
        title: 'Simpan template kustom milik keluarga',
        detail:
          'Isi kolom transaksi yang sering berulang lalu klik "Simpan jadi Template" di bagian bawah formulir agar muncul permanen di daftar chip cepat.',
      },
      {
        title: 'Pantau Batas Belanja Harian Aman di Ringkasan',
        detail:
          'Panel proyeksi di bawah kartu KPI Ringkasan menghitung sisa kas bulan berjalan dikurangi tagihan rutin yang belum lunas lalu membaginya dengan sisa hari hingga akhir bulan.',
      },
    ],
    tips: [
      'Menjaga belanja harian di bawah angka Batas Belanja Harian Aman membantu memastikan tagihan rutin akhir bulan tetap aman terbayar.',
    ],
  },
  {
    id: 'future-simulators',
    order: '24',
    title: 'Kalkulator Simulasi Pendidikan, Dana Darurat & KPR',
    summary:
      'Cara menyusun target jangka panjang menggunakan kalkulator simulasi di menu Target Tabungan.',
    targetTab: 'goals',
    targetLabel: 'Buka Target Tabungan',
    steps: [
      {
        title: 'Buka tab Simulasi & Kalkulator',
        detail:
          'Masuk ke menu "Target Tabungan" lalu pilih tab "Simulasi & Kalkulator" di kanan atas.',
      },
      {
        title: 'Pilih kalkulator yang dibutuhkan',
        detail:
          'Hitung Dana Pendidikan Anak (memperhitungkan inflasi tahunan), Dana Darurat Ideal (6x/9x/12x pengeluaran dari rata-rata Buku Kas), atau Simulasi Cicilan/KPR (bunga Efektif vs Flat beserta rasio aman terhadap pemasukan).',
      },
      {
        title: 'Simpan hasil simulasi dalam 1 klik',
        detail:
          'Klik "Jadikan Target Tabungan" untuk membuat target otomatis, atau "Simpan ke Hutang & Piutang" pada simulasi cicilan.',
      },
    ],
    tips: [
      'Usahakan porsi cicilan KPR atau kendaraan berada di batas aman ≤ 30% dari rata-rata pemasukan bulanan keluarga.',
    ],
  },
  {
    id: 'yearly-recap-csv',
    order: '25',
    title: 'Melihat Rekap Tahunan & Mengunduh CSV Tahunan',
    summary:
      'Cara meninjau ringkasan keuangan satu tahun penuh (Januari–Desember) dan mengunduhnya sebagai file spreadsheet CSV.',
    targetTab: 'reports',
    targetLabel: 'Buka Tren & PDF',
    steps: [
      {
        title: 'Gulir ke bagian Rekap Tahunan di menu Tren & PDF',
        detail:
          'Pilih tahun yang ingin ditinjau pada pemilih tahun di kanan atas kartu "Rekap Tahunan & Ekspor CSV".',
      },
      {
        title: 'Tinjau tabel 12 bulan & 5 pos pengeluaran teratas',
        detail:
          'Lihat pemasukan, pengeluaran, selisih bersih, jumlah transaksi tiap bulan dari Januari hingga Desember, serta 5 kategori pengeluaran terbesar sepanjang tahun tersebut.',
      },
      {
        title: 'Unduh CSV Tahunan untuk Excel / Google Sheets',
        detail:
          'Klik tombol "Unduh CSV Tahunan" untuk menyimpan tabel ringkasan bulanan sekaligus seluruh rincian transaksi tahun terpilih dalam satu file .csv siap olah.',
      },
    ],
    tips: [
      'File CSV sudah menyertakan format UTF-8 BOM sehingga kolom Rupiah dan teks terbaca rapi saat langsung dibuka di Microsoft Excel.',
    ],
  },
  {
    id: 'free-tv-film-streaming',
    order: '26',
    title: 'Menonton TV & Film Gratis Langsung di Dalam Aplikasi',
    summary:
      'Cara memutar film klasik, saluran TV publik HLS (.m3u8), dan siaran YouTube Live langsung di menu Media tanpa berpindah situs, serta cara membuka portal TV resmi lainnya.',
    targetTab: 'media',
    targetLabel: 'Buka Media',
    steps: [
      {
        title: 'Buka tab TV & Film di menu Media',
        detail:
          'Masuk ke menu "Media", lalu klik tab "TV & Film". Item berlabel "Putar di Aplikasi" (seperti film klasik Internet Archive, Big Buck Bunny, dan siaran YouTube Live) langsung memutar video di pemutar internal.',
      },
      {
        title: 'Muat daftar saluran TV publik (.m3u / .m3u8)',
        detail:
          'Klik tombol "Muat TV Publik Indonesia (.m3u)", unggah file .m3u/.m3u8 milik Anda, atau tempel URL stream .m3u8 / .mp4 / archive.org di "+ Tambah Link / .m3u8" untuk memutarnya langsung di pemutar video internal.',
      },
      {
        title: 'Cari ribuan film & kartun gratis untuk diputar langsung',
        detail:
          'Gulir ke bagian "Jelajah Film & Kartun Gratis Lainnya", pilih kategori (Film Panjang, Kartun & Animasi, Komedi Klasik, Sci-Fi & Misteri, atau TV Klasik) atau ketik kata kunci, lalu klik "Putar di Aplikasi".',
      },
    ],
    tips: [
      'Menempelkan link playlist YouTube (?list=...), archive.org/details/..., atau URL .m3u8 pada formulir tambah link otomatis terdeteksi sebagai video yang bisa diputar langsung di aplikasi.',
    ],
  },
  {
    id: 'privacy-pin-lock',
    order: '27',
    title: 'Pusat Keamanan: Mode Privasi, Kunci PIN & Auto-Lock Idle',
    summary:
      'Cara menyamarkan angka saldo, mengaktifkan kunci PIN anti-tebak, mengatur kunci otomatis saat idle, dan memantau log aktivitas keamanan.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Samarkan nominal secara instan atau saat pindah tab',
        detail:
          'Klik ikon mata di bar atas untuk menyembunyikan seluruh angka Rupiah menjadi Rp ••••••. Aktifkan opsi "Sensor Saldo Saat Pindah Tab Browser" di Pusat Keamanan agar angka otomatis disamarkan saat Anda membuka tab lain.',
      },
      {
        title: 'Aktifkan Kunci PIN 4–6 digit & Idle Auto-Lock',
        detail:
          'Buka Pusat Keamanan (ikon perisai/gembok di bar atas atau menu samping), buat PIN 4–6 digit, lalu pilih durasi Kunci Otomatis Saat Idle (3, 5, 15, atau 30 menit). Salah memasukkan PIN 5 kali memicu jeda keamanan otomatis.',
      },
      {
        title: 'Periksa status Perisai & Log Aktivitas',
        detail:
          'Gunakan tab Perisai untuk melihat lapisan perlindungan yang aktif dan tab Log untuk meninjau riwayat buka kunci, penguncian otomatis, atau percobaan PIN gagal pada perangkat ini.',
      },
    ],
    tips: [
      'Gunakan tombol "Kunci Sekarang" kapan saja di Pusat Keamanan sebelum meminjamkan ponsel atau laptop kepada orang lain.',
    ],
  },
  {
    id: 'cashflow-calendar-audit',
    order: '28',
    title: 'Kalender Arus Kas & Audit Tagihan Tahunan',
    summary:
      'Cara memantau tanggal masuk-keluar uang harian dan mengevaluasi total beban langganan dalam setahun.',
    targetTab: 'reminders',
    targetLabel: 'Buka Pengingat',
    steps: [
      {
        title: 'Buka tab Kalender Arus Kas di menu Pengingat',
        detail:
          'Ketuk tanggal mana saja pada kalender 1–31 untuk melihat pemasukan, pengeluaran, serta tagihan atau cicilan yang jatuh tempo pada tanggal tersebut.',
      },
      {
        title: 'Tinjau Audit Tahunan untuk evaluasi langganan',
        detail:
          'Pilih tab "Audit Tahunan" untuk melihat total biaya seluruh pos rutin jika dikalikan 12 bulan beserta persentasenya terhadap pemasukan keluarga.',
      },
    ],
    tips: [
      'Dari rincian tanggal di Kalender Arus Kas, Anda bisa menekan "Catat Transaksi di Tanggal Ini" dengan tanggal otomatis terisi.',
    ],
  },
  {
    id: 'event-mudik-budgets',
    order: '29',
    title: 'Merencanakan Anggaran Acara, Mudik & Liburan',
    summary:
      'Cara memisahkan dana acara khusus seperti mudik Lebaran, liburan sekolah, atau renovasi rumah.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Pilih tab Anggaran Acara & Mudik di menu Anggaran',
        detail:
          'Klik "Buat Rencana Acara" (atau "Muat Contoh Rencana Mudik") untuk menentukan plafon anggaran acara beserta tanggal perkiraan.',
      },
      {
        title: 'Catat rincian pos dan pindahkan ke Buku Kas',
        detail:
          'Tambahkan pos pengeluaran (misal tiket, oleh-oleh, hotel), isi realisasi, lalu tekan "Catat ke Buku Kas" agar otomatis masuk ke laporan kas keluarga.',
      },
    ],
    tips: [
      'Pos yang sudah dibayar bisa ditandai centang agar sisa dana rencana acara selalu akurat.',
    ],
  },
  {
    id: 'warranty-stnk-fx',
    order: '30',
    title: 'Pelacak Garansi/Pajak STNK & Konverter Kurs',
    summary:
      'Cara mencatat tanggal jatuh tempo pajak kendaraan, garansi barang rumah, dan menghitung kurs valuta asing.',
    targetTab: 'assets',
    targetLabel: 'Buka Aset & Kekayaan',
    steps: [
      {
        title: 'Pantau STNK, SIM & Garansi Elektronik',
        detail:
          'Di menu "Aset & Kekayaan", buka tab "Garansi & Pajak STNK" untuk mencatat tanggal berlaku dan estimasi biayanya. Klik "Perpanjang +1 Thn" setelah Anda memperpanjang pajak.',
      },
      {
        title: 'Gunakan Konverter Kurs untuk tabungan valas/umrah',
        detail:
          'Buka tab "Konverter Kurs" untuk mengonversi USD, SAR, SGD, MYR, JPY, EUR, GBP, atau AUD ke Rupiah serta memperbarui kurs pasar terkini.',
      },
    ],
    tips: [
      'Item dengan sisa masa berlaku 30 hari atau kurang otomatis ditandai kuning sebagai pengingat dini.',
    ],
  },
  {
    id: 'pwa-install-offline',
    order: '31',
    title: 'Pasang Aplikasi ke Layar Utama HP (PWA) & Mode Offline',
    summary:
      'Cara memasang Kas Keluarga seperti aplikasi native di Android, iPhone, atau laptop sehingga tetap bisa dibuka dan mencatat transaksi saat sinyal terputus.',
    targetTab: 'overview',
    targetLabel: 'Buka Ringkasan',
    steps: [
      {
        title: 'Pasang di Android atau Laptop (Chrome / Edge)',
        detail:
          'Klik tombol "Pasang App" di bar atas, "Pasang App ke HP" di sidebar kiri, atau lewat menu "Menu → Pasang Aplikasi ke Layar Utama" di ponsel untuk memasang ikon langsung ke beranda.',
      },
      {
        title: 'Pasang di iPhone / iPad (Safari)',
        detail:
          'Buka tombol "Bagikan (Share)" di Safari lalu pilih "Tambah ke Layar Utama (Add to Home Screen)" agar Kas Keluarga berjalan penuh layar tanpa bilah browser.',
      },
      {
        title: 'Gunakan saat offline dengan sinkronisasi otomatis',
        detail:
          'Saat koneksi internet terputus, spanduk Mode Offline akan muncul. Catatan Anda tetap aman tersimpan di cache lokal dan otomatis disinkronkan ke cloud begitu internet kembali.',
      },
    ],
    tips: [
      'Aset halaman aplikasi tersimpan otomatis oleh Service Worker sehingga terbuka cepat meski jaringan lambat.',
    ],
  },
  {
    id: 'cloud-sync-all-data',
    order: '32',
    title: 'Sinkronisasi Cloud Lintas Perangkat untuk Semua Modul',
    summary:
      'Cara memastikan target tabungan, amplop sinking fund, hutang-piutang, daftar belanja, aset emas, garansi, dan harga pokok ikut tersinkron otomatis di semua HP keluarga.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Masuk dengan akun Google keluarga yang sama',
        detail:
          'Cukup login menggunakan akun Google yang sama di HP Ayah, Ibu, atau laptop. Seluruh modul keuangan dan pengaturan seperti harga acuan emas dan kurs valas otomatis disinkronkan melalui Firestore.',
      },
      {
        title: 'Migrasi otomatis data perangkat lama',
        detail:
          'Data yang sebelumnya tercatat di penyimpanan perangkat otomatis diunggah sekali ke akun cloud Anda saat koleksi cloud masih kosong.',
      },
    ],
    tips: [
      'Periksa menu "Keluarga & Akun" jika ingin mengekspor atau mengimpor cadangan paket lengkap keluarga dalam format .json.',
    ],
  },
  {
    id: 'health-score-sinking-fund',
    order: '33',
    title: 'Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund',
    summary:
      'Cara membaca skor kesehatan finansial keluarga dari 5 pilar utama di Ringkasan serta menyisihkan dana tahunan rutin memakai Amplop Sinking Fund.',
    targetTab: 'goals',
    targetLabel: 'Buka Target & Sinking Fund',
    steps: [
      {
        title: 'Pantau Skor Kesehatan Keuangan di halaman Ringkasan',
        detail:
          'Skor 0–100 dihitung otomatis dari 5 pilar (20 poin per pilar): Arus Kas Bulanan, Rasio Tabungan, Beban Cicilan, Kesiapan Sinking Fund, dan Kepatuhan Anggaran, lengkap dengan saran perbaikan konkret.',
      },
      {
        title: 'Kelola Amplop Sinking Fund di menu Target Tabungan',
        detail:
          'Pilih tab "Amplop Sinking Fund" untuk membuat amplop khusus pengeluaran besar tahunan seperti Pajak PBB/STNK, Qurban, Servis Kendaraan, atau Biaya Sekolah (atau muat contoh siap pakai).',
      },
      {
        title: 'Sisihkan bulanan dalam 1 klik',
        detail:
          'Klik tombol "Sisihkan" untuk menambah saldo amplop, atau "Sisihkan & Catat Kas" agar sekaligus tercatat sebagai pengeluaran sisihan di Buku Kas.',
      },
    ],
    tips: [
      'Menyiapkan Amplop Sinking Fund rutin mencegah keuangan keluarga kaget saat musim daftar ulang sekolah, mudik, atau Qurban tiba.',
    ],
  },
  {
    id: 'salary-splitter-allowances',
    order: '34',
    title: 'Pembagi Gaji Otomatis (1-Klik) & Jatah Mingguan Keluarga',
    summary:
      'Cara membagi pemasukan bulanan ke seluruh pos anggaran dengan cepat serta mengontrol batas belanja mingguan tiap anggota keluarga.',
    targetTab: 'budgets',
    targetLabel: 'Buka Anggaran',
    steps: [
      {
        title: 'Buka tab Pembagi Gaji & Jatah di menu Anggaran',
        detail:
          'Masukkan total gaji/pemasukan bulan ini (atau pakai total pemasukan dari Buku Kas), pilih template seperti "50 / 30 / 20 Seimbang" atau ubah persentase tiap kategori sesuai kebutuhan.',
      },
      {
        title: 'Terapkan ke Anggaran Bulanan dalam 1 klik',
        detail:
          'Tekan "Terapkan ke Anggaran Bulanan" untuk langsung mengisi seluruh batas anggaran bulanan pada menu Anggaran tanpa mengetik satu per satu.',
      },
      {
        title: 'Atur Jatah Mingguan per Anggota Keluarga',
        detail:
          'Tambahkan batas belanja mingguan (Senin–Minggu) untuk Ayah, Ibu, Kakak, atau Adik dan pantau progres pemakaian real-time berdasarkan transaksi minggu berjalan.',
      },
    ],
    tips: [
      'Pastikan total persentase pos tidak melebihi 100% agar selalu tersisa porsi tabungan atau cadangan bulanan.',
    ],
  },
  {
    id: 'supermarket-cart-staple-prices',
    order: '35',
    title: 'Mode Keranjang Supermarket & Catatan Harga Pokok',
    summary:
      'Cara menggunakan Mode Troli interaktif saat berbelanja agar tidak melebihi plafon dan memantau kenaikan harga kebutuhan pokok dari waktu ke waktu.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Nyalakan Mode Troli di menu Belanja & Wishlist',
        detail:
          'Aktifkan sakelar "Mode Troli", atur Plafon Belanja (misal Rp 500.000), lalu centang barang yang sudah dimasukkan ke troli sambil menyesuaikan jumlah (Qty) dan harga aktual di rak.',
      },
      {
        title: 'Checkout semua isi troli ke Buku Kas dalam 1 klik',
        detail:
          'Klik "Checkout Troli ke Buku Kas", pilih Sumber Dana serta pencatat, lalu centang "Simpan ke Catatan Harga Pokok" agar seluruh transaksi dan harga terbaru langsung tercatat.',
      },
      {
        title: 'Pantau tren harga di tab Harga Pokok',
        detail:
          'Buka sub-tab "Catatan Harga Pokok" untuk melihat riwayat harga beras, minyak, telur, atau susu beserta indikator persentase kenaikan/penurunan dibandingkan catatan sebelumnya.',
      },
    ],
    tips: [
      'Bilah plafon belanja akan otomatis berubah merah apabila total barang di troli melebihi batas belanja yang Anda tentukan.',
    ],
  },
  {
    id: 'family-live-chat',
    order: '36',
    title: 'Live Chat Keluarga Antar Akun (Obrolan Akun)',
    summary:
      'Cara membuat ruang obrolan keluarga, mengundang akun Google lain dengan kode ruang, serta membagikan rincian transaksi dan tagihan secara real-time.',
    targetTab: 'chat',
    targetLabel: 'Buka Obrolan Akun',
    steps: [
      {
        title: 'Buat ruang baru atau gabung dengan kode',
        detail:
          'Buka menu "Obrolan Akun", buat ruang keluarga baru untuk mendapatkan kode unik (misalnya FAM-8K4M2P9X), lalu bagikan kode tersebut agar akun Google anggota keluarga lain bisa masuk lewat kolom "Gabung Ruang dengan Kode".',
      },
      {
        title: 'Kirim pesan & pantau kehadiran langsung',
        detail:
          'Pesan dikirim dan diterima secara real-time antar perangkat, lengkap dengan daftar akun yang sedang online dan status saat lawan bicara sedang mengetik.',
      },
      {
        title: 'Bagikan rincian transaksi atau tagihan',
        detail:
          'Klik tombol "Bagikan Kas" di sebelah kolom ketik pesan untuk mengirim catatan pengeluaran, pemasukan, atau tagihan rutin langsung ke ruang obrolan.',
      },
    ],
    tips: [
      'Pemilik ruang dapat mengubah nama ruang atau menghapus ruang kapan saja, sedangkan anggota lain dapat keluar dari ruang kapan pun.',
    ],
  },
  {
    id: 'shared-family-ledger',
    order: '37',
    title: 'Buku Kas Bersama Real-Time Lintas Akun Google',
    summary:
      'Cara beberapa akun Google berbeda mencatat pemasukan dan pengeluaran ke dalam satu Buku Kas Bersama secara real-time.',
    targetTab: 'collab',
    targetLabel: 'Buka Keluarga & Akun',
    steps: [
      {
        title: 'Buat atau gabung ke ruang grup keluarga',
        detail:
          'Buka menu "Keluarga & Akun" atau "Obrolan Akun". Jika belum memiliki ruang, buat ruang baru lalu bagikan kode FAM-... kepada akun Google anggota keluarga lain.',
      },
      {
        title: 'Catat transaksi bersama atau salin transaksi bulan ini',
        detail:
          'Gunakan tombol "Catat ke Kas Bersama" untuk menambah catatan yang langsung tampil seketika di semua akun anggota ruang, atau klik "Salin Transaksi ... ke Bersama" untuk menyalin catatan bulan berjalan.',
      },
    ],
    tips: [
      'Pembuat catatan dapat mengubah atau menghapus catatannya sendiri, sedangkan pemilik ruang dapat membersihkan catatan di ruang tersebut.',
    ],
  },
  {
    id: 'whatsapp-telegram-hub',
    order: '38',
    title: 'Berbagi Notifikasi & Rekap ke WhatsApp & Bot Telegram',
    summary:
      'Cara mengirim pengingat tagihan jatuh tempo dan rekap keuangan bulanan ke WhatsApp pasangan dalam satu klik, atau menarik catatan dari Bot Telegram.',
    targetTab: 'collab',
    targetLabel: 'Buka Hub WhatsApp & Telegram',
    steps: [
      {
        title: 'Kirim pengingat atau rekap 1-klik ke WhatsApp',
        detail:
          'Buka Pusat Notifikasi (ikon lonceng) lalu klik "Kirim ke WhatsApp", atau masuk ke menu "Keluarga & Akun" untuk mengirim ringkasan pemasukan/pengeluaran bulanan langsung ke nomor WA tujuan.',
      },
      {
        title: 'Gunakan Bot Telegram /catat (Opsional)',
        detail:
          'Jika server sudah dikonfigurasi dengan TELEGRAM_BOT_TOKEN, isi Telegram Chat ID Anda di "Keluarga & Akun" untuk mengirim rekap atau menarik pesan "/catat ..." menjadi transaksi Buku Kas.',
      },
    ],
    tips: [
      'Simpan nomor WA pasangan dalam format 628... agar tautan "Kirim ke WhatsApp" langsung membuka obrolan tujuan tanpa perlu mencari kontak.',
    ],
  },
  {
    id: 'marketplace-text-bank-import',
    order: '39',
    title: 'Impor Mutasi Bank Indonesia, E-Wallet & Pesanan Shopee/Tokped',
    summary:
      'Cara mengimpor file CSV mutasi bank/e-wallet serta membaca rincian pesanan Shopee, Tokopedia, atau TikTok Shop lewat teks atau screenshot.',
    targetTab: 'shopping',
    targetLabel: 'Buka Belanja & Wishlist',
    steps: [
      {
        title: 'Pilih preset Bank Indonesia atau Marketplace pada Impor CSV',
        detail:
          'Di menu "Buku Kas" klik "Impor CSV / Marketplace", lalu pilih preset Mutasi Bank (BCA/Mandiri/BRI/BNI), E-Wallet, atau Shopee/Tokopedia agar kolom Debit/Kredit (DB/CR) otomatis dikenali.',
      },
      {
        title: 'Tempel teks pesanan atau scan screenshot checkout',
        detail:
          'Pindah ke tab "Tempel / Scan Pesanan Marketplace" (juga bisa diakses dari menu Belanja & Wishlist), tempel rincian email/order atau unggah screenshot checkout, lalu centang opsi auto-check Wishlist sebelum menyimpan.',
      },
    ],
    tips: [
      'Barang pada menu Belanja & Wishlist yang namanya cocok dengan rincian pesanan marketplace akan otomatis dicentang selesai.',
    ],
  },
  {
    id: 'split-bill-arisan',
    order: '40',
    title: 'Kalkulator Split Bill & Pengelola Arisan Keluarga',
    summary:
      'Cara membagi tagihan patungan makan/belanja, membuat piutang otomatis, serta mencatat iuran dan pemenang putaran arisan keluarga.',
    targetTab: 'debts',
    targetLabel: 'Buka Split Bill & Arisan',
    steps: [
      {
        title: 'Buka tab Split Bill & Arisan di menu Hutang & Piutang',
        detail:
          'Masuk ke menu "Hutang & Piutang" lalu pilih tombol "Split Bill & Arisan" di bagian atas.',
      },
      {
        title: 'Hitung Split Bill & jadikan Piutang otomatis',
        detail:
          'Masukkan total tagihan, pilih pembayar utama dan peserta, pilih bagi Rata atau Kustom, lalu klik "Kirim Tagihan ke WA" atau "Jadikan Piutang Otomatis".',
      },
      {
        title: 'Kelola putaran Arisan Keluarga',
        detail:
          'Buat grup arisan, centang peserta yang sudah bayar, tandai pemenang putaran, dan klik "Catat Setoran ke Kas" untuk membukukan iuran ke Buku Kas.',
      },
    ],
    tips: [
      'Gunakan tombol "Putaran Berikutnya" setiap periode baru untuk mereset status pembayaran tanpa menghapus daftar peserta dan riwayat pemenang.',
    ],
  },
  {
    id: 'voice-receipt-autopost-pdf',
    order: '41',
    title: 'Catat Suara, Sub-Kategori & Tag, Auto-Post Berulang & Laporan PDF/Excel',
    summary:
      'Cara mencatat transaksi memakai suara atau foto struk multi-item, mengelompokkan dengan #tag, menjadwalkan transaksi rutin otomatis, serta mencetak PDF atau Excel.',
    targetTab: 'ledger',
    targetLabel: 'Buka Buku Kas',
    steps: [
      {
        title: 'Rekam suara atau scan struk belanja di form Catat Transaksi',
        detail:
          'Gunakan tombol mikrofon "Catat Suara" untuk mendikte transaksi atau unggah foto struk panjang agar kategori, sub-kategori, dan #tag terisi otomatis.',
      },
      {
        title: 'Jadwalkan Auto-Post Berulang & Kalender Gajian',
        detail:
          'Di menu Pengingat, atur jadwal transaksi berulang agar tercatat otomatis tiap bulan pada tanggalnya serta tandai tanggal gajian rutin keluarga.',
      },
      {
        title: 'Cetak Laporan PDF Bertanda Tangan atau Ekspor Excel (.xlsx)',
        detail:
          'Klik "Laporan PDF" di Buku Kas atau Tren & PDF untuk membuat laporan cetak A4 resmi lengkap dengan tanda tangan, atau ekspor workbook Excel siap olah.',
      },
    ],
    tips: [
      'Atur kata kunci aturan impor CSV di modal Impor agar deskripsi transaksi berulang otomatis mendapat kategori dan #tag yang tepat.',
    ],
  },
];



