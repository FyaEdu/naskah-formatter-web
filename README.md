# Format naskah buku

Web sederhana untuk merapikan naskah buku (.docx) menjadi naskah siap cetak/ISBN. Semua diproses di browser; file tidak dikirim ke server.

## Cara pakai

Buka `index.html` di browser (klik dua kali), seret satu atau beberapa file .docx sekaligus, klik **Format naskah**, lalu unduh tiap hasil atau **Unduh semua (.zip)**.
`formatter.js` dan `jszip.min.js` harus satu folder dengan `index.html`.

Bisa juga dipasang di GitHub Pages: Settings → Pages → Deploy from branch → `main` / root.

## Ketentuan yang diterapkan

- Kertas 15,5 × 23 cm, margin 2 cm, Times New Roman, teks hitam
- Paragraf justify, indentasi baris pertama 1,27 cm, spasi 1,5, jarak 0 pt
- Judul bab "Bab N: Judul" 24 pt tebal (Heading 1), subbab "N.n Judul" 16 pt tebal (Heading 2), anak subbab "N.n.n Judul" 12 pt tebal
- Huruf kapital judul disesuaikan, nomor bab/subbab diurutkan ulang
- Istilah asing dimiringkan (daftar kata + pola ejaan; bisa ditambah/dikecualikan di halaman)
- Gambar dan tabel dimuatkan ke lebar halaman, keterangan 10 pt di tengah
- Daftar pustaka per bab bisa digabung di akhir buku
- Halaman depan (sampul, identitas buku, hak cipta) tidak diubah
