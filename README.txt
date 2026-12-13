HAND VOXEL STUDIO - FINAL JAVASCRIPT BUILD

Teknologi:
- Vite
- JavaScript
- Three.js
- MediaPipe Tasks Vision

Tidak menggunakan Python dan tidak memerlukan backend Python.

Menjalankan proyek:
1. Ekstrak folder hand-voxel-studio.
2. Buka folder tersebut di VS Code (folder yang berisi package.json).
3. Jika dependency sudah terpasang pada proyek ini, jalankan: npm run dev
4. Jika ini salinan baru dan dependency belum terpasang, jalankan sekali: npm install
5. Buka URL localhost yang ditampilkan Vite.

Kamera:
- Jalankan Iriun Webcam sebelum membuka kamera di browser.
- Pilih perangkat kamera pada Camera Control.
- Klik Activate Camera dan izinkan akses kamera.
- Browser perlu berjalan pada localhost atau HTTPS.

Gesture:
- Left hand pinch + gerakkan tangan: memutar voxel group.
- Right hand pinch: menambahkan satu blok.
- Right hand fist: menghapus blok yang dituju.
- Kedua tangan pinch: jarak antar tangan mengatur skala, sudut antar tangan mengatur rotasi.

Catatan handedness:
Pemetaan kiri/kanan mengikuti label handedness MediaPipe dengan penyesuaian untuk input kamera yang tidak dicerminkan. Jika preview kamera atau driver menghasilkan orientasi berbeda, verifikasi dengan mengangkat satu tangan saja terlebih dahulu. Jangan mengubah konfigurasi swap secara acak.
