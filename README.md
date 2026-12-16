# Glue & Solder Pickup Monitoring System

Pencatatan digital pengambilan Glue/Solder pengganti buku manual, dengan barcode scanner USB HID.

- `backend/`: Laravel 13 REST API + PostgreSQL (port **8100**)
- `frontend/`: Next.js 16 (port **3100**)

## Menjalankan pertama kali

### 1. Database (PostgreSQL)

```powershell
psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE glue_solder_pickup;"
```

Isi password PostgreSQL di `backend\.env`:

```
DB_PASSWORD=password_postgres_anda
```

### 2. Backend

```powershell
cd backend
php artisan migrate --seed      # membuat tabel + format barcode Lot Tag
php artisan serve --port=8100
```

### 3. Frontend (terminal lain)

```powershell
cd frontend
npm run build
npm run start                   # buka http://localhost:3100
```

Untuk pengembangan: `npm run dev`.

> Catatan: nama folder mengandung `&`, jadi `npx ...` dan perintah `.cmd` npm di Windows gagal.
> Semua script di `package.json` sudah memanggil `node` langsung. Gunakan selalu `npm run ...`.

## Alur scan

| Langkah | Yang terjadi |
|---|---|
| Halaman New Pickup dibuka | Kursor otomatis di **Badge Number**, Date dan Schedule terisi sesuai jam shift |
| Scan kartu karyawan | Badge terisi → nama dicari otomatis → kursor ke **MC** (atau ke **Name** jika badge belum terdaftar) |
| Isi MC, pilih Group | Manual. Enter memindahkan kursor ke kolom berikutnya |
| Klik Device Running, scan barcode **BASIC TYPE** di Lot Tag | Kode tersimpan sesuai yang terbaca → kursor ke **Change Time**. Barcode lain dari Lot Tag (Lot ID, Product, Sales Name, Package, Date Code) ditolak |
| Simpan (tombol / **Ctrl+S**) | Data tersimpan, form siap scan berikutnya |

- Scanner dikenali dari kecepatan ketik: rata-rata ≤ 35 ms per karakter, minimal 4 karakter.
- Akhiran Enter, Tab, atau tanpa akhiran semuanya didukung.
- Enter **tidak pernah** langsung menyimpan form.
- Hasil scan yang masuk ke kolom selain Badge/Device Running dibatalkan dan diberi peringatan.
- Badge harus 8 digit angka. Hasil scan Lot Tag di kolom Badge ditolak.
- Nama yang diisi atau dikoreksi manual otomatis disimpan ke data karyawan untuk scan berikutnya.
- Opsi "Pertahankan Badge, Name, Date, Schedule & Group" memudahkan scan berulang untuk orang yang sama.
- Shift otomatis: Morning 07:00–18:59, Night 19:00–06:59. Night setelah tengah malam memakai tanggal hari sebelumnya.

## Kolom sesuai buku pencatatan

Satu baris data = satu baris buku (halaman kiri + kanan):

| Halaman | Kolom | Keterangan |
|---|---|---|
| Kiri | Badge Number, Name, Date, MRNG/NGHT, MC, Group, Device Running, Change Time | Wajib diisi |
| Kiri | Expired Date, Expired Time | Opsional |
| Kanan | SMART 7 / SOLDER / FUJI FILM + nilainya | Pilih satu kolom, isi angka yang ditulis (mis. `20.5`) |
| Kanan | Serial No., Other, Remarks | Teks bebas |
| Kanan | Reason To Change | 1 Glue Empty (follow sensor), 2 Glue Expired, 3 Glue Problem (bubble, etc), 4 Change Device, 5 Other. Alasan 1 wajib memilih Alarm Sensor Yes/No |
| Kanan | Sign OPR, TECH, UPE | Nama/paraf |

Kolom halaman kanan boleh dikosongkan saat scan dan dilengkapi nanti lewat Edit di Pickup History.

## Format barcode Lot Tag

Device Running diambil dari barcode **BASIC TYPE** (contoh `L8412J`, `P98150`, `P98135B`).
Aturan disimpan di tabel `barcode_formats` (regex, `extract_group`, `accept`):

| Format | Pola | accept |
|---|---|---|
| Basic Type | `^[A-Z]\d{4,5}[A-Z]?$` | ya |
| Lot ID, Sales Name, Package/PlanPkgGrp, Product, Date Code | (lihat seeder) | tidak, ditolak dengan peringatan |

Barcode yang tidak cocok dengan pola mana pun tetap diterima apa adanya. Isi asli setiap scan dicatat di `barcode_scans`.
Jika ada jenis Basic Type baru yang bentuknya berbeda dan bentrok dengan format lain, ubah pola di tabel ini.

Contoh: jika suatu saat barcode Basic Type punya awalan, misalnya `1TL8412J` → `L8412J`:

```sql
INSERT INTO barcode_formats (name, field, pattern, extract_group, accept, priority, is_active, created_at, updated_at)
VALUES ('Basic Type (prefix 1T)', 'lot_tag', '^1T([A-Z]\d{4,5}[A-Z]?)$', 1, true, 5, true, now(), now());
```

## Import Excel

Menu **Pickup History → Import Excel**. Formatnya sama dengan buku pencatatan dan hasil Export Excel; tombol **Download Template** menyediakan file kosong.

- Kolom dikenali dari teks header (Badge Number, Name, Date, MRNG, NGHT, MC, Group, Device Running, Change Time, Expired Date/Time), jadi posisi baris/kolom boleh sedikit bergeser.
- Kolom halaman kanan (SMART 7, SOLDER, FUJI FILM, Serial No., Other, Reason To Change 1 Yes/No–5, Remarks, Sign OPR/TECH/UPE) ikut dibaca jika ada; file lama tanpa kolom ini tetap bisa diimport.
- Tanggal boleh berupa tanggal Excel atau teks `DD/MM/YYYY`; jam boleh berupa jam Excel atau teks `HH:MM`. MRNG/NGHT: sel yang berisi apa saja (✓, √, v) dianggap dicentang.
- Change Time memakai tanggal dari kolom Date; untuk Night, jam 00:00–06:59 dihitung hari berikutnya.
- Sebelum disimpan ada pratinjau: siap diimport / sudah ada / error beserta alasannya. Hanya baris valid yang disimpan.
- Baris kembar di dalam satu file tetap diimport; baris yang sudah ada di database dilewati, sehingga file yang sama aman diimport ulang.
- Nama karyawan dari file ikut disimpan ke data karyawan.

## API

| Method | Endpoint | Fungsi |
|---|---|---|
| GET | `/api/employees/{badge}` | cari nama karyawan |
| POST | `/api/scans` | catat & olah hasil scan (`field`: badge / lot_tag) |
| GET/POST | `/api/pickups` | daftar (filter `search`, `date_from`, `date_to`, `schedule`, `group_code`, `all=1`) / tambah |
| GET/PUT/DELETE | `/api/pickups/{id}` | detail / ubah / hapus |
| POST | `/api/pickups/import` | import baris Excel (`rows`, `dry_run`: true = pratinjau) |
| GET | `/api/dashboard` | ringkasan dashboard |
| GET | `/api/reports?date_from=&date_to=` | rekap per tanggal & group |

## Test backend

```powershell
cd backend
php artisan test
```
