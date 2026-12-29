<div align="center">

<img src="https://raw.githubusercontent.com/zporskie/starforge/main/assets/banner.svg" alt="@zporskie/starforge" width="100%">

# @zporskie/starforge

Kotak perkakas utilitas yang gw pake sendiri di semua proyek gw.

**Tanpa dependency. Satu package, langsung jalan.**

[![npm](https://img.shields.io/npm/v/@zporskie/starforge?color=ff2d78&label=npm&logo=npm)](https://www.npmjs.com/package/@zporskie/starforge)
[![downloads](https://img.shields.io/npm/dt/@zporskie/starforge?color=ff2d78)](https://www.npmjs.com/package/@zporskie/starforge)
[![license](https://img.shields.io/badge/license-MIT-ff2d78)](LICENSE)

</div>

---

Dari ngoding bot WhatsApp sampai bikin tool CLI, gw selalu butuh hal-hal yang sama: cache yang gampang, antrian yang gak numpuk, ZIP yang gak mau repot install library segede gajah, QR yang jalan di terminal. Daripada nulis ulang terus, gw kumpulin jadi satu sini.

Semuanya murni JavaScript (ESM). Node 18 ke atas. Gak ada dependency eksternal sama sekali — cek sendiri di `package.json`.

## Install

```bash
npm install @zporskie/starforge
```

## Isi paket

| Modul | Fungsi |
|---|---|
| `async-utils` | `createCache`, `createMutex`, `createQueue` |
| `zip` | `createZip` |
| `media-utils` | `sniffFileType`, `detectFileType`, `detectMediaInfo`, `getFile`, `getAudioWaveform` |
| `qr` | `encodeQR`, `renderQRTerminal`, `QRCode`, `QRErrorCorrectLevel` |
| `link-preview` | `getLinkPreview` |
| `keyed-db` | `KeyedDB`, `MinimalKey` |
| `http-error` | `HttpError` |

## Cara pakai

### Cache dengan TTL

```js
import { createCache } from '@zporskie/starforge'

const cache = createCache({ ttl: 300 }) // TTL dalam detik

cache.set('nomor', '6281234567890')
cache.get('nomor')   // '6281234567890'
cache.get('nggak-ada') // undefined (miss)
cache.has('nomor')  // true
cache.delete('nomor')
cache.flushAll()
```

<details>
<summary>Tentang createCache</summary>

Cache berbasis `Map` dengan masa kedaluwarsa per-instance. `ttl` dihitung dalam **detik** dari momen item di-`set`. Operasi `get` dan `has` otomatis buang item yang sudah kedaluwarsa, jadi gak perlu bersihin manual. Method `set` mengembalikan nilai yang kamu simpan, biar enak dirantai. `get` mengembalikan `undefined` saat miss (kontrak `Map.get`), `del`/`delete` untuk hapus, `close()` untuk kosongkan sekaligus matikan instance.

</details>

### Mutex & antrian tugas

```js
import { createMutex, createQueue } from '@zporskie/starforge'

const mutex = createMutex()
await mutex.runExclusive(() => kirimPesanSatuSatu()) // gak akan tumpang tindih

const queue = createQueue(3) // maksimal 3 tugas jalan barengan
const hasil = await queue.add(() => ambilData())
queue.pending() // berapa yang masih nunggu
```

<details>
<summary>Tentang createMutex & createQueue</summary>

`createMutex` menjamin hanya satu tugas yang jalan dalam satu waktu — cocok buat operasi yang sensitif urutan, misal kirim pesan berurutan ke satu chat.

`createQueue(n)` itu antrian dengan batas konkurensi `n`. Tugas baru otomatis nunggu sampai ada slot kosong. `queue.size()` mengembalikan total tugas (jalan + nunggu), `queue.pending()` hanya yang nunggu.

</details>

### Bikin file ZIP

```js
import { createZip } from '@zporskie/starforge'
import { writeFileSync } from 'node:fs'

const zip = await createZip([
  { name: 'sticker1.webp', data: buffer1 },
  { name: 'sticker2.webp', data: buffer2 }
])

writeFileSync('pack.zip', zip)
```

<details>
<summary>Tentang createZip</summary>

Penulis ZIP native tanpa library eksternal. Kompresi pakai `deflate` bawaan Node (`zlib`), otomatis dibandingkan dengan tanpa kompresi — yang lebih kecil yang dipakai, jadi file yang sudah terkompresi (misal `.webp` atau `.mp4`) gak bakal malah bengkak. Hasilnya `Buffer` ZIP standar yang bisa dibuka di mana saja.

</details>

### Deteksi tipe file & info media

```js
import { sniffFileType, detectFileType, detectMediaInfo } from '@zporskie/starforge'

sniffFileType(buffer)            // { mime: 'image/png', ext: 'png' }
await detectFileType('./a.jpg')  // baca header file di disk
await detectMediaInfo(buffer)    // { mime, ext, size, width, height }
```

<details>
<summary>Tentang deteksi media</summary>

Deteksi lewat magic number di header file, bukan lewat ekstensi nama — jadi file yang salah nama tetap ketahuan. Yang dikenali: JPEG, PNG, WebP, GIF, BMP, MP4, 3GP, WebM, OGG, MP3, WAV, FLAC, AAC, AMR, dan PDF. `detectMediaInfo` juga nyedot dimensi gambar langsung dari header PNG/GIF/BMP tanpa library image processing.

`detectFileType` selalu mengembalikan objek `{ mime, ext }` — kalo tipenya gak dikenali, keduanya `undefined`, jadi aman di-destructure.

</details>

### Waveform audio

```js
import { getAudioWaveform } from '@zporskie/starforge'

const { durationSeconds, waveform } = await getAudioWaveform('./ptt.ogg')
// waveform = array 64 angka 0-255, siap dikirim ke WhatsApp
```

<details>
<summary>Tentang getAudioWaveform</summary>

Bikin preview gelombang suara jadi 64 titik (0–255) persis format yang diminta WhatsApp buat voice note. Durasi dihitung dari granule posisi OGG kalau formatnya Opus; kalau bukan, pakai estimasi dari bitrate. Gak butuh ffmpeg.

</details>

### QR code di terminal

```js
import { encodeQR } from '@zporskie/starforge'

const { ascii } = await encodeQR('https://wa.me/settings/linked_devices')
console.log(ascii) // QR siap scan, render half-block
```

<details>
<summary>Tentang encodeQR</summary>

Encoder QR lengkap: byte mode, versi otomatis 1–40, tingkat koreksi L/M/Q/H (default M). Render pakai karakter half-block Unicode biar lebih pendek dan tetap terbaca di terminal. `renderQRTerminal(text, { small: false })` kalau mau versi blok besar. Kelas `QRCode`-nya juga diekspor kalau mau render sendiri.

</details>

### Preview link (Open Graph)

```js
import { getLinkPreview } from '@zporskie/starforge'

const info = await getLinkPreview('https://github.com/zporskie/starforge', 5000)
// { url, title, description, favicon, image, video }
```

<details>
<summary>Tentang getLinkPreview</summary>

Ambil judul, deskripsi, dan thumbnail dari tag Open Graph / Twitter Card di bagian `<head>` halaman. Hanya baca maksimal 256 KB lalu berhenti — gak download halaman gede buat cuma nyari meta tag. Angka kedua adalah timeout dalam milidetik (default 3000).

</details>

### KeyedDB — koleksi berindeks

```js
import { KeyedDB } from '@zporskie/starforge'

const db = new KeyedDB(
  { key: i => i.timestamp, compare: (a, b) => a - b },
  i => i.id
)

db.upsert({ id: 'm1', timestamp: 100, text: 'halo' })
db.get('m1')      // ambil by id
db.all()          // sudah terurut sesuai compare
db.filter(i => i.text.includes('halo'))
db.update('m1', item => { item.text = 'sudah diedit' })
```

<details>
<summary>Tentang KeyedDB</summary>

Struktur data untuk koleksi objek JSON yang sering di-update (contoh nyata: daftar pesan di session bot). Data disimpan terurut sesuai komparator yang kamu kasih, dengan indeks `Map` by id — `get` O(1), `all` sudah urut tanpa sort ulang. `upsert` nyisipin di posisi yang benar, jadi koleksi selalu terjaga urutannya.

</details>

### HttpError

```js
import { HttpError } from '@zporskie/starforge'

throw new HttpError('nomor tidak terdaftar', { statusCode: 404 })
// e.isHttpError === true, e.statusCode === 404
// e.output.payload = { statusCode, error, message }
```

<details>
<summary>Tentang HttpError</summary>

Error standar dengan struktur output ala boom — `statusCode` di `e.output.statusCode`, payload rapi di `e.output.payload`. Cocok buat error middleware yang mau konsisten format responsnya.

</details>

## Dipakai oleh

Package ini jadi fondasi [`@zporskie/z-baileys`](https://www.npmjs.com/package/@zporskie/z-baileys) — library WhatsApp Web dari awal socket sampai upload media.

## Lisensi

MIT — [ZporSkie](https://github.com/zporskie)
