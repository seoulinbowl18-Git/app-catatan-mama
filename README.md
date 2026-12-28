# Catatan Mama

Pencatat keuangan pribadi, web statis tanpa server.

- `logic.js`: hitungan, pembaca kalimat, pembaca teks struk. Tes: `node --test logic.test.js`
- `app.js`, `style.css`, `index.html`: tampilan
- `vendor/`: Tesseract.js 6 dan data bahasa Indonesia (Apache-2.0) untuk membaca foto struk di perangkat

Jalankan lokal: `python3 -m http.server 8123`, lalu buka http://localhost:8123

Data disimpan di localStorage browser. Cadangkan lewat Profil.
Input suara memakai SpeechRecognition bawaan browser (butuh HTTPS atau localhost); suara diproses oleh penyedia browser.
