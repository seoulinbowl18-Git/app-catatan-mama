# Catatan Mama

Pencatat keuangan pribadi, web statis dengan satu fungsi server untuk sinkronisasi.

- `logic.js`: hitungan, pembaca kalimat, pembaca teks struk. Tes: `node --test logic.test.js`
- `app.js`, `style.css`, `index.html`: tampilan
- `vendor/`: Tesseract.js 6 dan data bahasa Indonesia (Apache-2.0) untuk membaca foto struk di perangkat

Jalankan lokal: `python3 -m http.server 8123`, lalu buka http://localhost:8123

Data disimpan di localStorage browser. Cadangkan lewat Profil.

## Sinkron antar-HP

- `sync.js`: kode 20 karakter diturunkan (HKDF) menjadi id dan kunci AES-GCM. Hanya id dan isi terenkripsi yang dikirim.
- `api/sync.mjs`: fungsi Vercel yang menyimpan satu berkas per kode di Vercel Blob privat, dengan ETag agar kiriman bersamaan tidak saling menimpa. Butuh `BLOB_READ_WRITE_TOKEN`. Maksimal 50 kode.
- `K.merge3` di `logic.js`: gabungan tiga arah terhadap isi terakhir yang sama.
- Server lokal biasa tidak menjalankan `/api/sync`; pakai `vercel dev` untuk mencoba sinkronisasi.
Input suara memakai SpeechRecognition bawaan browser (butuh HTTPS atau localhost); suara diproses oleh penyedia browser.
