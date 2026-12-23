import type { WorksheetText } from './type.ts'

const text: WorksheetText = {
  ui: {
    pdf: 'Unduh PDF', pdfWorking: 'Membuat PDF…', print: 'Cetak', pages: '({n} halaman)', page: 'Halaman {i} dari {n}', prev: 'Halaman sebelumnya', next: 'Halaman berikutnya', preview: 'Pratinjau lembar latihan, halaman {i} dari {n}',
    loading: 'Memuat huruf…', failed: 'Huruf gagal dimuat.', retry: 'Coba lagi',
    size: 'Tinggi huruf besar', style: 'Huruf untuk ditebalkan', dashed: 'Putus-putus', gray: 'Abu-abu muda', empty: 'Baris kosong', trace: 'Baris untuk ditebalkan', fill: 'Penuhi halaman', blank: 'Baris kosong', repeat: 'Maksimal salinan per baris', asMany: 'Sebanyak yang muat',
    lines: 'Garis bantu', full: 'Atas, tengah, dan dasar', base: 'Garis dasar saja', none: 'Tanpa garis', paper: 'Kertas', letter: 'US Letter', a4: 'A4', direction: 'Arah halaman', portrait: 'Tegak', landscape: 'Mendatar',
    more: 'Pengaturan lain', example: 'Mulai dengan contoh bergaris utuh', heading: 'Kolom nama dan tanggal di atas (Name / Date)', each: 'Tiap baris di halaman baru',
    missing: 'Tidak ada di alfabet ini, jadi dilewati: {chars}', skipped: 'Tidak dibuatkan halaman: {names}', latin: 'Lembar latihan memakai huruf Latin, termasuk huruf beraksen.',
    privacy: 'Nama dan teks tetap di browser ini. Tidak diunggah, tidak disimpan, dan tidak masuk ke alamat halaman.',
  },
  names: {
    input: 'Nama', hint: 'Satu nama per baris. Tiap nama mendapat satu halaman.',
    article: [
      { h: 'Satu kelas sekaligus', p: ['Salin kolom nama dari daftar kelas atau spreadsheet, lalu tempel. Nomor dan tanda butir di awal baris dihapus. Tiap anak mendapat satu halaman sesuai urutan daftar, dan semuanya ada dalam satu PDF.'] },
      { h: 'Isi tiap halaman', p: ['Baris pertama dimulai dengan nama bergaris utuh sebagai contoh. Baris berikutnya untuk ditebalkan, dan baris terakhir kosong agar anak menulis sendiri. Tinggi huruf besar adalah ukuran sebenarnya di kertas. Nama panjang diperkecil atau dibagi ke beberapa baris, tidak pernah terpotong.', 'Huruf kecil tepat setengah tinggi huruf besar, sehingga garis tengah menyentuh bagian atas a, e, dan n.'] },
      { h: 'Mencetak dengan ukuran tepat', p: ['Pilih kertas sesuai printer dan cetak pada skala 100% atau “Ukuran sebenarnya”. Untuk nama dengan huruf sambung, pakai {link}pembuat lembar latihan huruf sambung{/link} dan aktifkan “Tiap baris di halaman baru”.'] },
    ],
    faq: [
      { q: 'Bisakah membuat lembar untuk satu kelas sekaligus?', a: 'Bisa. Tempel daftar dengan satu nama per baris, dan Anda mendapat satu halaman per anak dalam satu PDF. Jumlah nama tidak dibatasi dan tidak perlu akun.' },
      { q: 'Apakah nama anak disimpan?', a: 'Tidak. Lembar dibuat di browser Anda. Nama tidak dikirim ke server, tidak masuk statistik kunjungan, dan hilang saat halaman ditutup atau dimuat ulang.' },
      { q: 'Jenis hurufnya apa?', a: 'Huruf cetak tegak bergaris tunggal, mirip yang diajarkan di banyak sekolah AS. Ini bukan salinan metode tertentu dan tidak menampilkan panah urutan goresan.' },
      { q: 'Mengapa ada huruf yang hilang?', a: 'Alfabetnya hanya huruf Latin, termasuk yang beraksen. Karakter lain dilewati, dan daftarnya tampil di atas tombol unduh.' },
    ],
  },
  cursive: {
    input: 'Kata, kalimat, atau huruf', hint: 'Tiap baris yang Anda ketik mendapat barisnya sendiri. Teks panjang dipotong di antara kata.',
    samples: 'Contoh:', sentence: 'Kalimat', words: 'Kata', alphabet: 'Aa–Zz',
    article: [
      { h: 'Huruf yang benar-benar bersambung', p: ['Dalam huruf sambung, bentuk huruf bergantung pada huruf sebelumnya. Setelah b, o, v, dan w, garis sambungnya tetap di atas sehingga huruf berikutnya dimulai dengan cara lain. Alat ini memilih bentuk itu secara otomatis, dan kami memeriksa semua 676 pasangan huruf kecil agar tidak ada garis yang terputus.', 'Huruf besar yang tersambung ke huruf berikutnya: A, C, E, I, J, K, L, M, N, Q, R, U, X, Y, dan Z. Setelah huruf besar lain, pena diangkat; begitulah gaya ini.'] },
      { h: 'Dari huruf ke kalimat', p: [['<b>Huruf:</b> pilih “Aa–Zz” atau ketik satu pasangan, misalnya “Gg”.', '<b>Sambungan:</b> ketik gabungan pendek di baris terpisah: “oa”, “br”, “ve”.', '<b>Kata:</b> satu kata per baris; kata pendek diulang dalam satu baris.', '<b>Kalimat:</b> tiap baris mendapat contoh, baris untuk ditebalkan, dan baris kosong.']] },
      { h: 'Ukuran dan nama', p: ['13 mm cocok untuk pemula, dan 10 mm mendekati kertas bergaris biasa. Cetak pada skala 100%. Untuk satu halaman per nama, aktifkan “Tiap baris di halaman baru” di “Pengaturan lain”; untuk huruf cetak, pakai {link}pembuat lembar menebalkan nama{/link}.'] },
    ],
    faq: [
      { q: 'Gaya huruf sambung apa yang dipakai?', a: 'Huruf sambung sekolah tradisional Amerika, miring dan berlekuk, berdasarkan font bebas Playwrite US Trad. Bentuknya berbeda dari huruf tegak bersambung di sekolah Indonesia, jadi bandingkan satu halaman dulu.' },
      { q: 'Apakah hasil cetak PDF tajam?', a: 'Ya. PDF berisi garis vektor, bukan gambar halaman. Teksnya tidak bisa dipilih.' },
      { q: 'Apakah gratis?', a: 'Ya, tanpa akun, tanpa batas halaman, dan tanpa tanda air. Teks Anda tidak diunggah.' },
    ],
  },
  fonts: 'Bentuk huruf diadaptasi dari Quicksand (cetak) dan Playwrite US Trad (sambung) dengan SIL Open Font License: <a href="/worksheet-fonts/OFL-print.txt">cetak</a>, <a href="/worksheet-fonts/OFL-cursive.txt">sambung</a>.',
}
export default text
