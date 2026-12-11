import { ChangelogEntry } from '../types/finance';

export const BUILTIN_CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    id: 'v3.3.0',
    version: 'v3.3.0',
    date: '2026-12-10',
    title: 'Aplikasi PWA & Offline Cache, Sinkronisasi Cloud Penuh, Skor Kesehatan, Sinking Fund, Pembagi Gaji & Mode Troli',
    category: 'fitur',
    summary:
      'Menyatukan seluruh fitur GitHub v2.9.0–v3.2.0 dengan 5 fitur unggulan tambahan: instalasi PWA & cache offline Firestore, sinkronisasi cloud lintas perangkat penuh, Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund, Pembagi Gaji 1-klik & Jatah Mingguan, serta Mode Troli Supermarket & Pelacak Harga Pokok.',
    items: [
      'Aplikasi PWA Installable & Mode Offline Penuh: Pasang Kas Keluarga sebagai aplikasi mandiri di Android, iPhone, atau desktop melalui tombol Pasang App, lengkap dengan cache offline Firestore & penanda status offline otomatis.',
      'Sinkronisasi Cloud Lintas Perangkat (Semua Modul): Seluruh Target Tabungan, Amplop Sinking Fund, Jatah Mingguan, Hutang & Piutang, Aset & Emas, Transfer, Daftar Belanja, Harga Pokok, Anggaran Acara, Garansi/STNK, Kurs Valas, dan Anggota Keluarga tersinkron otomatis ke Cloud Firestore.',
      'Skor Kesehatan Keuangan (0–100) & Amplop Sinking Fund: Nilai kesehatan finansial keluarga dari 5 pilar utama (Arus Kas, Rasio Tabungan, Beban Cicilan, Dana Darurat/Sinking Fund, Kepatuhan Anggaran) di Ringkasan, serta manajemen Amplop Sinking Fund (PBB, STNK, Qurban, Servis, Pendidikan) di menu Target Tabungan.',
      'Pembagi Gaji Otomatis (1-Klik) & Jatah Mingguan Keluarga: Bagi penghasilan bulanan ke 9 pos anggaran dengan template 50/30/20 atau kustom lalu terapkan langsung ke Anggaran Bulanan, serta pantau batas belanja mingguan per anggota keluarga di menu Anggaran.',
      'Mode Keranjang Supermarket & Catatan Harga Pokok: Nyalakan Mode Troli saat berbelanja dengan kalkulator real-time, plafon belanja, checkout 1-klik semua barang masuk troli ke Buku Kas sekaligus simpan riwayat harga pokok untuk memantau kenaikan harga.',
    ],
  },
  {
    id: 'v3.2.0',
    version: 'v3.2.0',
    date: '2026-12-10',
    title: 'Catat Suara & Struk Multi-Item, Sub-Kategori/Tag, Auto-Post Berulang, Aturan Impor & Grafik Tren Kategori',
    category: 'fitur',
    summary:
      'Menghadirkan pencatatan suara langsung lewat mikrofon, rincian item struk belanja, sub-kategori kustom dan #tag transaksi, transaksi berulang otomatis (Auto-Post), aturan pemetaan CSV pintar, grafik tren kategori 6/12 bulan, serta upgrade simulator Dana Pendidikan Anak dan Dana Darurat.',
    items: [
      'Catat Pakai Suara & Scan Struk Multi-Item (AI): Rekam ucapan langsung di formulir Catat Transaksi untuk pengisian otomatis serta lihat rincian item dari foto struk belanja.',
      'Sub-Kategori Kustom & #Tag Transaksi: Kelompokkan transaksi lebih detail memakai sub-kategori dan tag bebas, lengkap dengan penyaring di Buku Kas dan rincian diagram donat Ringkasan.',
      'Transaksi Berulang Otomatis (Auto-Post) & Aturan Impor CSV: Jadwalkan pemasukan/pengeluaran rutin agar tercatat otomatis tiap bulan pada tanggalnya, dan atur kata kunci otomatis saat impor mutasi CSV.',
      'Grafik Tren Kategori 6/12 Bulan & Simulator Dana Pendidikan/Darurat: Bandingkan tren hingga 5 kategori antarbulan di Tren & PDF serta hitung proyeksi tahun-ke-tahun Dana Pendidikan Anak dengan asumsi imbal hasil investasi dan kesiapan Dana Darurat.',
    ],
  },
  {
    id: 'v3.1.0',
    version: 'v3.1.0',
    date: '2026-12-09',
    title: 'Tampilan Marketplace HP/Tablet, Aplikasi PWA Installable, Kalender Gajian & Kartu Laporan WhatsApp',
    category: 'fitur',
    summary:
      'Menghadirkan antarmuka menu layanan bergaya marketplace untuk handphone dan tablet, dukungan pasang aplikasi ke layar utama (PWA + indikator offline), penanda tanggal gajian di Kalender Tagihan, serta pengiriman kartu laporan bulanan ke WhatsApp.',
    items: [
      'Menu Layanan Marketplace HP & Tablet: Grid ikon cepat di halaman Ringkasan, navigasi bawah 5 slot dengan tombol utama + Catat di tengah, serta laci Semua Layanan dengan pencarian fitur instan.',
      'Pasang Aplikasi ke Layar Utama (PWA): Dilengkapi ikon aplikasi khusus (termasuk dukungan iOS Safari & Android maskable), service worker pembaruan otomatis, dan banner indikator saat perangkat sedang offline.',
      'Kalender Tagihan & Jadwal Gajian: Atur tanggal gajian rutin bulanan langsung di Kalender Arus Kas, catat pemasukan gajian atau tandai tagihan lunas langsung dari detail tanggal.',
      'Kirim Ringkasan & Struk Laporan ke WhatsApp: Bagikan kartu ringkasan pemasukan, pengeluaran, rasio tabungan, 3 pos terboros, dan sorotan AI dari menu Tren & PDF langsung ke WhatsApp atau salin teksnya.',
    ],
  },
  {
    id: 'v3.0.0',
    version: 'v3.0.0',
    date: '2026-12-09',
    title: 'Hub WhatsApp & Telegram, Impor Marketplace/Bank ID, Buku Kas Bersama & Split Bill/Arisan',
    category: 'fitur',
    summary:
      'Menghadirkan integrasi pengiriman ringkasan & notifikasi 1-klik ke WhatsApp/Telegram, impor teks & CSV mutasi bank/e-wallet/marketplace Indonesia, Buku Kas Bersama real-time lintas akun Google, serta Kalkulator Split Bill dan Arisan Keluarga.',
    items: [
      'Hub WhatsApp & Bot Telegram: Kirim rekap keuangan bulanan, peringatan tagihan jatuh tempo, dan tagihan split bill langsung ke WhatsApp dalam 1 klik, serta dukungan opsional Bot Telegram (/catat) dan WhatsApp Cloud API via server aman.',
      'Impor Marketplace & Mutasi Bank Indonesia: Preset pembacaan CSV khusus BCA/Mandiri/BRI/BNI (otomatis deteksi DB/CR), GoPay/OVO/DANA, dan laporan belanja/seller Shopee & Tokopedia, plus pemindaian teks rincian pesanan & centang otomatis ke Wishlist.',
      'Buku Kas Bersama Real-Time Lintas Akun: Beberapa akun Google berbeda dalam satu ruang grup keluarga kini bisa langsung mencatat, menyunting, dan menyinkronkan Buku Kas Bersama secara real-time di menu Keluarga & Akun.',
      'Split Bill & Arisan Keluarga (di menu Hutang & Piutang): Hitung pembagian tagihan patungan rata atau kustom, bagikan ke WA, ubah menjadi catatan Piutang otomatis, serta kelola putaran iuran & pemenang arisan keluarga.',
    ],
  },
  {
    id: 'v2.9.0',
    version: 'v2.9.0',
    date: '2026-12-09',
    title: 'Live Chat Keluarga Antar Akun Real-Time & Berbagi Catatan Kas',
    category: 'fitur',
    summary:
      'Menambahkan menu Obrolan Akun untuk berkomunikasi langsung antar akun Google keluarga dengan kode ruang, status online WebSocket, indikator sedang mengetik, dan tombol bagikan transaksi/tagihan.',
    items: [
      'Ruang Obrolan Multi-Akun dengan Kode Undangan: Buat ruang keluarga dan bagikan kodenya (FAM-XXXXXXXX) agar akun Google pasangan atau anak dapat bergabung secara instan.',
      'Sinkronisasi Real-Time & Kehadiran Langsung: Pesan tersimpan aman di Firestore dan diperbarui seketika, dilengkapi status anggota yang sedang online serta indikator sedang mengetik lewat WebSocket.',
      'Bagikan Transaksi & Tagihan ke Chat: Kirim rincian transaksi atau jadwal tagihan bulanan langsung ke obrolan dalam 1 klik lewat tombol Bagikan Kas.',
    ],
  },
  {
    id: 'v2.8.0',
    version: 'v2.8.0',
    date: '2026-12-09',
    title: 'Pusat Keamanan Berlapis: Anti-Tebak PIN, Auto-Lock Idle, Log Aktivitas & Proteksi Server',
    category: 'keamanan',
    summary:
      'Memperkuat perlindungan akun dan perangkat dengan enkripsi PIN acak PBKDF2, blokir sementara saat salah input, kunci otomatis saat idle, sensor layar saat pindah tab, pembatas laju server, dan log aktivitas keamanan.',
    items: [
      'Enkripsi PIN PBKDF2 & Anti-Brute-Force: PIN 4–6 digit kini diproses 100.000 putaran dengan jeda tunggu otomatis (30–300 detik) jika salah memasukkan PIN 5 kali berturut-turut.',
      'Kunci Otomatis Saat Idle & Sensor Pindah Tab: Atur waktu tunggu (3–30 menit) untuk mengunci aplikasi otomatis saat ditinggal, serta samarkan saldo otomatis saat tab browser diminimalkan.',
      'Pusat Keamanan & Log Aktivitas: Ketuk ikon perisai/gembok di bar atas atau sidebar untuk memeriksa status lapisan keamanan dan riwayat aktivitas buka kunci.',
      'Pembatas Laju & Validasi Server: Endpoint server kini dilengkapi header keamanan HTTP, pembatasan jumlah permintaan per pengguna/IP, validasi keaslian file gambar unggahan, dan isolasi sandbox pada pemutar video tersemat.',
    ],
  },
  {
    id: 'v2.7.0',
    version: 'v2.7.0',
    date: '2026-12-09',
    title: 'Mode Privasi & Kunci PIN, Kalender Arus Kas, Audit Langganan, Anggaran Acara & Pelacak Garansi/Kurs',
    category: 'fitur',
    summary:
      'Menambahkan paket 5 fitur utilitas harian sekaligus: proteksi privasi nominal & kunci PIN aplikasi, kalender arus kas, audit tagihan tahunan, anggaran acara/mudik, serta pelacak garansi/STNK & konverter kurs.',
    items: [
      'Mode Privasi Nominal & Kunci PIN Aplikasi: Samarkan seluruh angka Rupiah menjadi Rp •••••• dengan 1 klik di header atas, serta lindungi akses aplikasi di perangkat bersama memakai PIN 4–6 digit.',
      'Kalender Arus Kas & Jatuh Tempo (di menu Pengingat): Lihat pemasukan, pengeluaran, dan tanggal jatuh tempo tagihan/hutang per hari dari tanggal 1–31 beserta tombol catat transaksi langsung di tanggal terpilih.',
      'Audit Langganan & Biaya Rutin Tahunan (di menu Pengingat): Hitung total komitmen rutin setahun penuh (×12 bulan), porsi terhadap rata-rata pemasukan, dan jeda langganan non-esensial dengan cepat.',
      'Anggaran Acara, Mudik & Liburan Keluarga (di menu Anggaran): Rencanakan plafon acara khusus beserta rincian pos estimasi vs realisasi dan tombol Catat ke Buku Kas 1-klik.',
      'Pelacak Garansi/Pajak STNK & Konverter Kurs (di menu Aset & Kekayaan): Pantau masa berlaku STNK, SIM, asuransi, dan garansi elektronik serta hitung konversi 8 mata uang asing (USD, SAR, SGD, MYR, JPY, EUR, GBP, AUD) ke Rupiah.',
    ],
  },
  {
    id: 'v2.6.2',
    version: 'v2.6.2',
    date: '2026-12-09',
    title: 'Jelajah Ribuan Film & Kartun Gratis Langsung di Aplikasi',
    category: 'fitur',
    summary:
      'Menambahkan mesin pencari katalog film panjang, kartun keluarga, komedi klasik, sci-fi, dan serial TV domain publik dari Internet Archive yang semuanya langsung diputar di pemutar internal aplikasi.',
    items: [
      'Bagian Jelajah Film & Kartun Gratis di tab TV & Film: Pilih kategori (Film Panjang, Kartun & Animasi, Komedi Klasik, Sci-Fi & Misteri, TV Klasik) atau cari judul tertentu langsung dari aplikasi.',
      'Putar Langsung & Simpan Favorit: Klik Putar di Aplikasi untuk memutar film penuh di pemutar video internal tanpa berpindah situs, serta simpan judul favorit ke daftar keluarga.',
    ],
  },
  {
    id: 'v2.6.1',
    version: 'v2.6.1',
    date: '2026-12-09',
    title: 'Pemutar TV & Film Gratis Langsung di Aplikasi (HLS .m3u8, Archive.org & YouTube)',
    category: 'fitur',
    summary:
      'Menambahkan tab TV & Film Gratis di menu Media lengkap dengan pemutar video internal (HLS .m3u8, MP4, film klasik Internet Archive, dan YouTube Live) serta pemuat daftar saluran TV publik Indonesia.',
    items: [
      'Putar Langsung di Aplikasi: Film klasik domain publik (Charade, His Girl Friday, Gulliver’s Travels, Big Buck Bunny), anime resmi Muse ID Koleksi & Muse ID Dub TV, siaran YouTube Live 24 jam, playlist YouTube, serta URL .m3u8/.mp4 langsung diputar tanpa membuka situs luar.',
      'Muat TV Publik Indonesia (.m3u) & Impor File .m3u: Tambahkan puluhan saluran TV streaming langsung (.m3u8) dalam 1 klik atau unggah playlist .m3u keluarga untuk diputar lewat pemutar HLS terintegrasi.',
      'Direktori Portal Resmi Anime, TV & Film: Akses TVRI Klik, KompasTV, CNN Indonesia, MetroTV, Vidio, RCTI+, Muse Indonesia, Ani-One Indonesia/Asia, Bstation, NASA+, Plex, Tubi, dan Pluto TV.',
    ],
  },
  {
    id: 'v2.6.0',
    version: 'v2.6.0',
    date: '2026-12-09',
    title: 'Template Transaksi Cepat, Batas Belanja Harian Aman, Simulasi Masa Depan & Rekap Tahunan',
    category: 'fitur',
    summary:
      'Menambah otomasi pencatatan harian 1 klik, proyeksi arus kas akhir bulan, kalkulator simulasi jangka panjang, serta rekap dan ekspor CSV tahunan.',
    items: [
      'Template Transaksi Cepat 1-Klik: Pilih preset rutin (Token Listrik, Isi BBM, Belanja Dapur, Tiket & Parkir, Kiriman Orang Tua) atau simpan template kustom langsung di formulir Catat Transaksi.',
      'Batas Belanja Harian Aman & Proyeksi Akhir Bulan: Hitung otomatis sisa hari bulan berjalan, tagihan rutin yang belum dibayar, proyeksi sisa kas akhir bulan, dan jatah belanja aman per hari di Ringkasan.',
      'Simulasi & Kalkulator Masa Depan (di Target Tabungan): Hitung Dana Pendidikan Anak dengan inflasi tahunan, Dana Darurat Ideal (6x/9x/12x pengeluaran), serta Simulasi Cicilan / KPR (Efektif & Flat) lengkap dengan tombol simpan langsung ke Target Tabungan atau Hutang & Piutang.',
      'Rekap Tahunan & Ekspor CSV Tahunan: Tinjau akumulasi Januari–Desember per tahun beserta 5 pos pengeluaran teratas dan unduh file CSV tahunan di menu Tren & PDF.',
    ],
  },
  {
    id: 'v2.5.0',
    version: 'v2.5.0',
    date: '2026-12-09',
    title: 'Hutang & Piutang, Aset & Kekayaan Bersih, Rekap Anggota & Duplikat Transaksi',
    category: 'fitur',
    summary:
      'Melengkapi manajemen keuangan keluarga dengan pencatatan cicilan/hutang-piutang, pelacak aset emas & kekayaan bersih, serta peningkatan Buku Kas untuk rekap per anggota dan duplikat cepat.',
    items: [
      'Menu Hutang & Piutang: Catat pinjaman/cicilan keluarga dan dana yang dipinjam orang lain lengkap dengan tenggat waktu, riwayat cicilan, dan tombol bayar yang langsung mencatat ke Buku Kas.',
      'Menu Aset & Kekayaan Bersih: Hitung total kekayaan bersih keluarga secara otomatis (Kas + Aset Non-Kas + Piutang - Hutang), termasuk valuasi Emas otomatis berdasarkan berat gram dan harga emas terkini.',
      'Rekap per Anggota & Filter Anggota di Buku Kas: Saring transaksi berdasarkan nama anggota pencatat dan lihat total pemasukan/pengeluaran masing-masing anggota.',
      'Tombol Catat Ulang / Duplikat Transaksi: Salin transaksi berulang di Buku Kas dengan 1 klik tanpa perlu mengetik ulang dari awal.',
    ],
  },
  {
    id: 'v2.4.0',
    version: 'v2.4.0',
    date: '2026-12-09',
    title: 'Transfer Antar Sumber Dana, Tanya Keuangan AI, Catat Cepat, Belanja & Zakat/THR',
    category: 'fitur',
    summary:
      'Menghadirkan mutasi saldo antar rekening, asisten analisis keuangan AI, input transaksi satu kalimat, daftar belanja & wishlist keluarga, serta kalkulator Zakat dan alokasi THR.',
    items: [
      'Transfer Antar Sumber Dana (Mutasi Internal): Pindahkan saldo antar rekening, tunai, atau e-wallet tanpa menggelembungkan total pemasukan/pengeluaran bulanan.',
      'Asisten Analisis & Tanya Keuangan Keluarga (AI): Dapatkan ringkasan kesehatan kas, sorotan pos pengeluaran, saran praktis, dan tanya-jawab interaktif di menu Tren & PDF.',
      'Catat Cepat 1 Kalimat (AI): Ketik kalimat singkat seperti "Beli token listrik 200rb pakai BCA oleh Ibu" di formulir transaksi untuk mengisi semua kolom secara otomatis.',
      'Menu Belanja & Wishlist: Catat kebutuhan prioritas hingga wishlist keluarga, pantau estimasi total, dan ubah langsung menjadi catatan Buku Kas dengan 1 klik.',
      'Menu Zakat & THR: Hitung Zakat Penghasilan dan Zakat Mal otomatis berdasarkan nisab 85 gram emas serta rencanakan pembagian dana THR keluarga.',
    ],
  },
  {
    id: 'v2.3.0',
    version: 'v2.3.0',
    date: '2026-12-09',
    title: 'Scan Struk AI, Impor CSV Marketplace, Target Tabungan, Grafik Tren PDF & Multi-Akun',
    category: 'fitur',
    summary:
      'Menghadirkan integrasi belanja marketplace via Scan Struk AI dan Impor CSV, perencanaan Target Tabungan, laporan grafik tren 6–12 bulan dengan ekspor PDF, serta manajemen anggota keluarga multi-akun.',
    items: [
      'Scan Struk & Screenshot Belanja (AI): Unggah foto struk minimarket atau screenshot checkout Shopee/Tokopedia/TikTok Shop di formulir transaksi untuk mengisi nominal, tanggal, kategori, dan keterangan otomatis lewat server AI.',
      'Impor CSV Marketplace & Mutasi Bank: Unggah file .csv/.tsv dari Shopee, Tokopedia, TikTok Shop, mutasi bank, atau ekspor Kas Keluarga lengkap dengan pemetaan kolom, pratinjau, dan impor massal.',
      'Menu Target Tabungan: Buat target Dana Darurat, Pendidikan Anak, Liburan, atau Qurban lengkap dengan estimasi setoran bulanan dan penautan saldo rekening.',
      'Menu Tren & PDF: Visualisasi grafik perbandingan pemasukan vs pengeluaran 6 atau 12 bulan terakhir, rasio tabungan, pos pengeluaran terbesar, serta tombol Cetak / Simpan PDF.',
      'Menu Keluarga & Multi-Akun: Tambah anggota pencatat kustom (mis. Kakak, Adik, Nenek), salin kode keluarga, serta ekspor/impor paket data .json untuk sinkronisasi antar akun Google.',
    ],
  },
  {
    id: 'v2.2.0',
    version: 'v2.2.0',
    date: '2026-12-09',
    title: 'Menu Panduan Interaktif & Log Update Lengkap',
    category: 'fitur',
    summary:
      'Menambahkan halaman panduan langkah demi langkah untuk seluruh fitur aplikasi serta halaman riwayat pembaruan lengkap dengan pencarian dan pagination.',
    items: [
      'Menu Panduan dengan pencarian topik, daftar isi cepat, langkah bernomor, tips praktis, dan tombol pintasan ke halaman terkait.',
      'Menu Log Update yang mencatat seluruh riwayat pembaruan dari versi awal v1.0.0 hingga versi terbaru.',
      'Fitur pencarian teks, filter kategori pembaruan, pengaturan jumlah baris per halaman, dan navigasi halaman (pagination).',
      'Kemampuan menambahkan catatan update kustom keluarga langsung dari menu Log Update.',
    ],
  },
  {
    id: 'v2.1.0',
    version: 'v2.1.0',
    date: '2026-12-09',
    title: 'Pemutar Musik, Radio Streaming, dan YouTube',
    category: 'fitur',
    summary:
      'Menghadirkan pusat media terintegrasi dengan pemutar audio ambient, unggah lagu lokal, streaming radio online, dan pemutar YouTube.',
    items: [
      'Pemutar Musik bawaan dengan 4 soundscape relaksasi (Web Audio API) serta dukungan unggah file audio lokal (MP3/WAV/OGG) dan URL audio.',
      'Pemutar Radio Online dengan daftar stasiun siap putar dan formulir tambah stasiun radio kustom keluarga.',
      'Pemutar YouTube responsif untuk menempelkan tautan video/Shorts/ID dan menyimpannya ke daftar putar.',
      'Mini-player mengambang yang tetap aktif saat pengguna berpindah ke Ringkasan, Buku Kas, atau menu lain.',
    ],
  },
  {
    id: 'v2.0.0',
    version: 'v2.0.0',
    date: '2026-12-09',
    title: 'Kustomisasi Nama Header & Slideshow Banner Beranda',
    category: 'fitur',
    summary:
      'Pengguna kini dapat mengganti nama aplikasi pada header secara bebas serta menampilkan slideshow banner interaktif di halaman Ringkasan.',
    items: [
      'Pengaturan ganti nama aplikasi dan subjudul header dari modal Tampilan, Header & Banner maupun klik cepat di header.',
      'Slideshow Banner 16:9 dengan transisi halus, navigasi panah, indikator slide, jeda/putar otomatis, dan tombol aksi cepat.',
      'Editor Slide Banner untuk mengedit isi, menambah slide baru, mengatur interval otomatis, atau menyembunyikan banner.',
    ],
  },
  {
    id: 'v1.9.0',
    version: 'v1.9.0',
    date: '2026-12-08',
    title: 'Migrasi Repositori GitHub & Optimasi Build Vite',
    category: 'peningkatan',
    summary:
      'Menyelaraskan proyek dari repositori GitHub APDB-Abdillah-s-Family agar berjalan stabil di lingkungan Node.js dan Vite 8.',
    items: [
      'Standardisasi dependensi ke npm serta pembersihan lockfile non-npm.',
      'Verifikasi kompilasi TypeScript dan bundling Vite tanpa error pada seluruh komponen.',
    ],
  },
  {
    id: 'v1.8.5',
    version: 'v1.8.5',
    date: '2026-11-28',
    title: 'Penyempurnaan Navigasi Mobile & Angka Tabular',
    category: 'peningkatan',
    summary:
      'Menyesuaikan ukuran target sentuh minimal 44px pada perangkat seluler dan merapikan format angka Rupiah agar sejajar vertikal.',
    items: [
      'Penerapan font JetBrains Mono dengan tabular-nums di seluruh kartu KPI, tabel Buku Kas, dan rincian anggaran.',
      'Animasi angka saldo (AnimatedRupiah) dan transisi antar-tab menggunakan Motion dengan dukungan prefers-reduced-motion.',
    ],
  },
  {
    id: 'v1.8.0',
    version: 'v1.8.0',
    date: '2026-11-15',
    title: 'Penguatan Aturan Keamanan Firestore & Validasi Skema',
    category: 'keamanan',
    summary:
      'Memperketat aturan akses Cloud Firestore agar setiap dokumen transaksi, sumber dana, anggaran, dan pengingat terisolasi per akun pemilik.',
    items: [
      'Penambahan aturan validasi tipe data, batas panjang karakter, dan rentang nominal pada firestore.rules.',
      'Verifikasi kepemilikan fundingSourceId lintas koleksi saat menyimpan transaksi dan pengingat tagihan.',
      'Penyimpanan token akses Google Sheets secara ketat di memori sesi tanpa menyimpannya ke localStorage.',
    ],
  },
  {
    id: 'v1.7.0',
    version: 'v1.7.0',
    date: '2026-10-30',
    title: 'Pilihan 4 Tema Warna & 3 Tata Letak Workspace',
    category: 'fitur',
    summary:
      'Menambahkan modal pengaturan tampilan untuk memilih tema warna serta gaya tata letak yang sesuai dengan preferensi perangkat.',
    items: [
      'Empat tema warna: Zamrud Terang, Samudra Biru, Krem Hangat, dan Malam Gelap (dark mode penuh).',
      'Tiga tata letak: Sidebar Klasik, Atas Terpadu, dan Ringkas & Padat untuk pemindaian data cepat.',
    ],
  },
  {
    id: 'v1.6.0',
    version: 'v1.6.0',
    date: '2026-10-14',
    title: 'Integrasi Laporan Google Sheets Empat Tab',
    category: 'fitur',
    summary:
      'Menghubungkan aplikasi langsung ke Google Sheets API untuk membuat, menautkan, dan menyinkronkan laporan keuangan keluarga.',
    items: [
      'Pembuatan file Google Sheets otomatis dengan 4 tab terstruktur: Ringkasan, Buku Kas, Sumber Dana, dan Anggaran.',
      'Dukungan menautkan spreadsheet yang sudah ada melalui URL atau ID dan pratinjau langsung isi sheet di dalam aplikasi.',
      'Dialog konfirmasi eksplisit sebelum memperbarui data di Google Sheets.',
    ],
  },
  {
    id: 'v1.5.2',
    version: 'v1.5.2',
    date: '2026-09-29',
    title: 'Perbaikan Penentuan Bulan Tagihan Lunas & Selisih Zona Waktu',
    category: 'perbaikan',
    summary:
      'Memperbaiki perhitungan hari jatuh tempo tagihan pada akhir bulan serta konsistensi format tanggal lokal YYYY-MM-DD.',
    items: [
      'Menyelaraskan kalkulasi tanggal jatuh tempo untuk bulan berjumlah 28, 29, atau 30 hari.',
      'Memastikan tombol Bayar Tagihan langsung mengisi formulir transaksi dan menandai status lunas bulan berjalan.',
    ],
  },
  {
    id: 'v1.5.0',
    version: 'v1.5.0',
    date: '2026-09-18',
    title: 'Pengingat Tagihan Rutin & Pusat Notifikasi Langsung',
    category: 'fitur',
    summary:
      'Menambahkan jadwal pengingat tagihan bulanan seperti KPR, listrik, internet, dan kiriman orang tua beserta notifikasi browser.',
    items: [
      'Status otomatis untuk tagihan Terlambat, Jatuh Tempo Hari Ini, Mendatang, dan Lunas Bulan Ini.',
      'Pusat notifikasi langsung yang memantau tagihan mendesak, anggaran mendekati/melebihi batas, dan saldo negatif.',
      'Opsi izin notifikasi browser serta tombol muat contoh pengingat rutin.',
    ],
  },
  {
    id: 'v1.4.0',
    version: 'v1.4.0',
    date: '2026-09-02',
    title: 'Manajemen Anggaran Bulanan per Kategori',
    category: 'fitur',
    summary:
      'Menambahkan menu Anggaran agar keluarga dapat menetapkan batas maksimal pengeluaran bulanan pada tiap kategori.',
    items: [
      'Bilah progres realisasi anggaran terhadap batas bulanan dengan indikator Aman, Mendekati Batas, dan Melebihi Batas.',
      'Integrasi sisa atau selisih anggaran ke halaman Ringkasan dan laporan Google Sheets.',
    ],
  },
  {
    id: 'v1.3.0',
    version: 'v1.3.0',
    date: '2026-08-20',
    title: 'Grafik Donat Pengeluaran Interaktif',
    category: 'peningkatan',
    summary:
      'Menambahkan visualisasi grafik donat interaktif untuk memetakan porsi pengeluaran rumah tangga berdasarkan kategori.',
    items: [
      'Klik potongan grafik atau baris kategori untuk langsung menyaring transaksi terkait di Buku Kas.',
      'Menampilkan persentase kontribusi masing-masing dari 9 pos pengeluaran keluarga.',
    ],
  },
  {
    id: 'v1.2.0',
    version: 'v1.2.0',
    date: '2026-08-08',
    title: 'Buku Kas Lengkap, Filter Kategori, & Sumber Dana Terpisah',
    category: 'fitur',
    summary:
      'Menghadirkan manajemen sumber dana (Rekening Bank, Tunai, E-Wallet, Tabungan) dan pencatatan Buku Kas dengan filter pencarian.',
    items: [
      'Sembilan pos pengeluaran rumah tangga standar dan lima kategori pemasukan keluarga.',
      'Pencatatan anggota keluarga (Ayah, Ibu, Bersama) dan perhitungan saldo berjalan tiap sumber dana secara real-time.',
      'Tombol Muat Contoh Data untuk pengguna baru agar dapat langsung mencoba alur aplikasi.',
    ],
  },
  {
    id: 'v1.0.0',
    version: 'v1.0.0',
    date: '2026-07-25',
    title: 'Rilis Awal Fondasi Aplikasi Kas Keluarga',
    category: 'fitur',
    summary:
      'Peluncuran pertama aplikasi pencatatan keuangan keluarga berbasis React, TypeScript, Tailwind CSS, dan Firebase Cloud Firestore.',
    items: [
      'Halaman masuk aman menggunakan Google Authentication (AuthGate) dan pembuatan profil keluarga otomatis.',
      'Ringkasan 4 kartu KPI utama: Total Saldo Dana, Pemasukan Bulanan, Pengeluaran Bulanan, dan Arus Kas Bersih.',
      'Sinkronisasi data transaksi secara real-time menggunakan Firestore snapshot listener.',
    ],
  },
];

const CUSTOM_CHANGELOG_KEY = 'kas_keluarga_custom_changelog_v1';

export function getCustomChangelogEntries(): ChangelogEntry[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_CHANGELOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomChangelogEntries(entries: ChangelogEntry[]): void {
  try {
    window.localStorage.setItem(CUSTOM_CHANGELOG_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}
