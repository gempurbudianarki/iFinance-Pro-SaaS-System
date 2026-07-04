<div align="center">

<img src="https://img.shields.io/badge/iFinance-Pro-7c3aed?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHBhdGggZmlsbD0id2hpdGUiIGQ9Ik0xMiAyQzYuNDggMiAyIDYuNDggMiAxMnM0LjQ4IDEwIDEwIDEwIDEwLTQuNDggMTAtMTBTMTcuNTIgMiAxMiAyek0xMSAxN3YtNkg5VjloMnYtMmgyek0xMyA3aC0yVjVoMnYyeiIvPjwvc3ZnPg==&logoColor=white" alt="iFinance Pro"/>

# 💜 iFinance Pro

### _Sistem Manajemen Keuangan Multi-Cabang Premium_

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Express](https://img.shields.io/badge/Express-4.x-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![MySQL](https://img.shields.io/badge/MySQL-8.0+-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://mysql.com)
[![EJS](https://img.shields.io/badge/EJS-Template-B4CA65?style=flat-square&logo=ejs&logoColor=black)](https://ejs.co)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3.x-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License](https://img.shields.io/badge/License-MIT-fbbf24?style=flat-square)](LICENSE)
[![Status](https://img.shields.io/badge/Status-Active-22c55e?style=flat-square)]()

<br/>

> **iFinance Pro** adalah platform ERP keuangan berbasis web yang dirancang khusus untuk manajemen multi-cabang toko, dilengkapi dengan kontrol akses berbasis peran (RBAC), laporan keuangan real-time, manajemen supplier, dan antarmuka yang premium & modern.

<br/>

---

</div>

## 📋 Daftar Isi

- [✨ Fitur Unggulan](#-fitur-unggulan)
- [🏗️ Arsitektur Sistem](#️-arsitektur-sistem)
- [🛠️ Tech Stack](#️-tech-stack)
- [🚀 Instalasi & Setup](#-instalasi--setup)
- [⚙️ Konfigurasi Environment](#️-konfigurasi-environment)
- [🗄️ Skema Database](#️-skema-database)
- [📁 Struktur Proyek](#-struktur-proyek)
- [🔐 Sistem Autentikasi & Peran](#-sistem-autentikasi--peran)
- [📊 Modul Sistem](#-modul-sistem)
- [🌐 API Routes](#-api-routes)
- [👨‍💻 Tim Developer](#-tim-developer)
- [📄 Lisensi](#-lisensi)

---

## ✨ Fitur Unggulan

<table>
<tr>
<td width="50%">

### 🔐 Keamanan & Akses (Enterprise-Grade)
- **Multi-Role Authentication** — Owner, Manager, Kasir, Super Admin
- **Session-based Auth** dengan `express-session` + `req.session.regenerate()` (Pertahanan Fiksasi Sesi)
- **Password hashing** menggunakan `bcryptjs`
- **Audit log** otomatis mendeteksi impersonasi Super Admin melalui Node.js `AsyncLocalStorage`
- **Security Headers** menggunakan `helmet` & **API Rate Limiting** untuk menangkal brute force

</td>
<td width="50%">

### 💰 Billing & Langganan SaaS (Multi-Tenant)
- **Paket Sewa Berjenjang (Tier Limits)** — Penguncian otomatis kapasitas ruko:
  - **Free Trial**: Maksimal 1 Cabang & 2 Karyawan
  - **Pro Plan**: Maksimal 5 Cabang & 10 Karyawan
  - **Enterprise Plan**: Cabang & Karyawan Tak Terbatas (999 kuota)
- **Penanganan Masa Aktif Rollover** — Akumulasi otomatis sisa hari lisensi jika melakukan perpanjangan lebih awal
- **Masa Tenggang (Grace Period)** — H+3 penutupan paksa operasional dengan spanduk peringatan
- **Premium Dark UI** — Tampilan pemilihan paket yang elegan dengan tema kaca transparan

</td>
</tr>
<tr>
<td width="50%">

### 🏬 Manajemen Cabang & POS Kasir
- **Multi-cabang** dengan data terisolasi menggunakan `company_id`
- **Auto-create Cabang Utama** secara atomik saat pendaftaran awal
- **Status gaji karyawan** per cabang & payroll
- **POS Kasir Ritel** terintegrasi unit fisik IMEI iPhone
- **Logistik Stok** mutasi barang lintas cabang ritel

</td>
<td width="50%">

### 🎨 Antarmuka Premium
- **UI/UX modern** dengan glassmorphism & clay design
- **3D Slime mascot** interaktif berbasis WebGL (Three.js)
- **Animasi mulus** — bounce, wobble, sparkle
- **Dark/Light** friendly color system
- **Responsif** untuk semua ukuran layar

</td>
</tr>
</table>

---

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────┐
│                        iFinance Pro                         │
│                   Multi-Branch ERP System                   │
└─────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
   │   Owner     │    │   Manager   │    │   Kasir     │
   │  (Global)   │    │  (Cabang)   │    │  (Cabang)   │
   └─────────────┘    └─────────────┘    └─────────────┘
          │                   │                   │
          └───────────────────┼───────────────────┘
                              ▼
              ┌───────────────────────────┐
              │      Express.js Server    │
              │  ┌─────────┐ ┌─────────┐ │
              │  │ Routes  │ │ Middle  │ │
              │  │         │ │  ware   │ │
              │  └────┬────┘ └────┬────┘ │
              │       │           │      │
              │  ┌────▼─────────────┐    │
              │  │   Controllers    │    │
              │  └────┬─────────────┘    │
              │       │                  │
              │  ┌────▼─────────────┐    │
              │  │     Models       │    │
              └──└─────────────────-┘────┘
                              │
              ┌───────────────▼───────────────┐
              │         MySQL Database         │
              │  users │ branches │ finance    │
              │  suppliers │ transactions      │
              └───────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Teknologi | Versi |
|-------|-----------|-------|
| **Runtime** | Node.js | ≥ 18.x |
| **Framework** | Express.js | ^4.19.2 |
| **Template Engine** | EJS | ^3.1.10 |
| **Database** | MySQL | 8.0+ |
| **ORM/Query** | mysql2 | ^3.9.7 |
| **Authentication** | bcryptjs + express-session | ^3.0.3 / ^1.19.0 |
| **Security (HTTP)** | helmet + express-rate-limit | ^7.1.0 / ^7.2.0 |
| **Context Storage** | AsyncLocalStorage | Node.js Core |
| **Config** | dotenv | ^16.4.5 |
| **Export** | exceljs | ^4.4.0 |
| **Parsing** | body-parser | ^1.20.2 |
| **Frontend** | TailwindCSS + Vanilla CSS | CDN |
| **3D Engine** | Three.js | r128 |
| **Styling** | Glassmorphism + Clay Design | Custom |

---

## 🚀 Instalasi & Setup

### Prasyarat

Pastikan sudah terinstall di sistem Anda:

- [Node.js](https://nodejs.org/) v18 atau lebih tinggi
- [MySQL](https://www.mysql.com/) v8.0+
- [Git](https://git-scm.com/)
- [Laragon](https://laragon.org/) *(direkomendasikan untuk Windows)*

### Langkah Instalasi

**1. Clone Repository**
```bash
git clone https://github.com/gempurbudianarki/iFinance.git
cd iFinance
```

**2. Install Dependencies**
```bash
npm install
```

**3. Buat file `.env`** dari contoh
```bash
cp .env.example .env
```

**4. Isi konfigurasi database** di file `.env` *(lihat bagian Konfigurasi)*

**5. Buat database & jalankan skema**
```bash
# Buat database MySQL terlebih dahulu:
# CREATE DATABASE ifinance;

# Jalankan skema tabel:
node run-schema.js
```

**6. Seed data awal** *(opsional — untuk data demo)*
```bash
node seed.js
# atau untuk data demo lengkap:
node seed-demo.js
```

**7. Jalankan server**
```bash
npm start
```

**8. Buka browser**
```
http://localhost:3000
```

> 🎉 **Selamat!** iFinance Pro berhasil berjalan.

---

## ⚙️ Konfigurasi Environment

Buat file `.env` di root project berdasarkan `.env.example`:

```env
# ── Database Configuration ─────────────────────────────────
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password_here
DB_NAME=ifinance

# ── Session Secret ──────────────────────────────────────────
SESSION_SECRET=your_super_secret_key_here

# ── Server Port ─────────────────────────────────────────────
PORT=3000
```

> ⚠️ **Penting:** Jangan pernah commit file `.env` ke repository! File ini sudah masuk ke `.gitignore`.

---

## 🗄️ Skema Database

```sql
-- Tabel Utama
┌──────────────┬────────────────────────────────────────────┐
│ Tabel        │ Deskripsi                                  │
├──────────────┼────────────────────────────────────────────┤
│ users        │ Data pengguna + role (owner/manager/kasir) │
│ branches     │ Data cabang/outlet toko                    │
│ transactions │ Semua transaksi keuangan                   │
│ suppliers    │ Data supplier/vendor                       │
│ transfers    │ Transfer dana antar cabang                 │
│ audit_logs   │ Log aktivitas pengguna                     │
└──────────────┴────────────────────────────────────────────┘
```

Untuk melihat skema lengkap, buka file [`schema.sql`](schema.sql).

---

## 📁 Struktur Proyek

```
iFinance/
│
├── 📁 config/                  # Konfigurasi database & app
│   └── db.js
│
├── 📁 controllers/             # Logic bisnis per modul
│   ├── authController.js
│   ├── branchController.js
│   ├── dashboardController.js
│   ├── financeController.js
│   ├── supplierController.js
│   ├── transferController.js
│   └── userController.js
│
├── 📁 middleware/              # Middleware autentikasi & otorisasi
│   └── auth.js
│
├── 📁 models/                  # Model data & query database
│   ├── User.js
│   ├── Branch.js
│   ├── Finance.js
│   └── ...
│
├── 📁 routes/                  # Definisi endpoint URL
│   ├── authRoutes.js
│   ├── dashboardRoutes.js
│   ├── branchRoutes.js
│   ├── financeRoutes.js
│   ├── supplierRoutes.js
│   ├── transferRoutes.js
│   ├── userRoutes.js
│   └── auditRoutes.js
│
├── 📁 views/                   # Template EJS
│   ├── 📁 layouts/
│   │   ├── header.ejs          # Layout header global
│   │   └── footer.ejs          # Layout footer + 3D slime mascot
│   ├── auth/                   # Halaman login
│   ├── dashboard.ejs           # Dashboard utama
│   └── ...
│
├── 📁 public/                  # Aset statis (CSS, JS, images)
│   └── css/
│
├── 📁 design-system/           # Panduan design & token
│
├── app.js                      # Entry point aplikasi
├── schema.sql                  # Skema database lengkap
├── seed.js                     # Seeder data awal
├── seed-demo.js                # Seeder data demo
├── .env.example                # Contoh konfigurasi environment
├── .gitignore
└── package.json
```

---

## 🔐 Sistem Autentikasi & Peran

iFinance Pro menggunakan sistem **Role-Based Access Control (RBAC)** dengan 3 tingkatan akses:

| Peran | Akses | Deskripsi |
|-------|-------|-----------|
| 👑 **Owner** | Global (semua cabang) | Akses penuh ke seluruh data, laporan, dan pengaturan sistem |
| 👔 **Manager** | Per-cabang | Kelola keuangan, karyawan, dan laporan cabang sendiri |
| 💼 **Kasir** | Terbatas | Input transaksi dan lihat data cabang yang ditugaskan |

### Akun Default (setelah seed)

```
Owner   → Email: owner@ifinance.com   | Pass: owner123
Manager → Email: manager@ifinance.com | Pass: manager123
Kasir   → Email: kasir@ifinance.com   | Pass: kasir123
```

---

## 📊 Modul Sistem

### 🏠 Dashboard
- Ringkasan keuangan real-time
- Grafik pendapatan & pengeluaran
- Top cabang terbaik
- Notifikasi & alert sistem

### 💵 Manajemen Keuangan
- Input transaksi pemasukan/pengeluaran
- Filter & pencarian berdasarkan tanggal/cabang
- Export ke Excel
- Rekap bulanan otomatis

### 🏬 Manajemen Cabang
- Registrasi outlet/cabang baru
- Edit informasi cabang
- Monitoring status operasional
- Kelola karyawan per cabang

### 🚚 Manajemen Supplier
- Daftar supplier/vendor
- Riwayat pembelian dari supplier
- Status pembayaran supplier

### 🔄 Transfer Dana
- Transfer saldo antar cabang
- Konfirmasi & approval transfer
- Histori transfer lengkap

### 👥 Manajemen Pengguna
- Tambah/edit/hapus akun
- Assign role dan cabang
- Reset password

### 📋 Audit Log
- Rekam semua aktivitas sistem
- Filter berdasarkan pengguna/tanggal
- Export log ke Excel

---

## 🌐 API Routes

| Method | Endpoint | Deskripsi | Akses |
|--------|----------|-----------|-------|
| `GET` | `/auth/login` | Halaman login | Public |
| `POST` | `/auth/login` | Proses login | Public |
| `GET` | `/auth/logout` | Logout | Auth |
| `GET` | `/` | Dashboard utama | Auth |
| `GET` | `/finance` | Daftar transaksi | Auth |
| `POST` | `/finance/add` | Tambah transaksi | Manager+ |
| `GET` | `/finance/export` | Export Excel | Manager+ |
| `GET` | `/branches` | Daftar cabang | Auth |
| `POST` | `/branches/add` | Tambah cabang | Owner |
| `GET` | `/suppliers` | Daftar supplier | Auth |
| `POST` | `/transfers/add` | Transfer dana | Manager+ |
| `GET` | `/users` | Daftar pengguna | Owner |
| `GET` | `/audit` | Log aktivitas | Owner |

---

## 🔐 Keamanan Lanjutan & Batasan Kuota (SaaS Plan Tiers)

Aplikasi iFinance Pro dilengkapi dengan sistem pembatasan kuota sumber daya (*resource limits*) dan pengamanan tingkat industri untuk mencegah eksploitasi data serta menjamin keadilan alokasi sumber daya server antar penyewa (*tenants*).

### 1. Pembagian Kuota Ruko Berdasarkan Paket (Resource Quotas)
Setiap penyewa toko (*company*) secara ketat dibatasi jumlah data aktifnya berdasarkan tingkat paket langganan mereka:

| Paket / Tier | Biaya Sewa | Batas Cabang (`max_branches`) | Batas Karyawan (`max_employees`) | Detail Kegunaan |
|--------------|------------|-------------------------------|----------------------------------|-----------------|
| **Free Trial** | Gratis (30 Hari) | **1 Cabang** | **2 Karyawan** | Masa uji coba operasional awal toko ritel. |
| **Pro Plan** | Bulanan | **5 Cabang** | **10 Karyawan** | Ritel gawai multi-cabang skala menengah. |
| **Enterprise** | Tahunan (Sewa 12 Bln) | **999 (Tak Terbatas)** | **999 (Tak Terbatas)** | Korporasi besar ritel gawai tanpa hambatan. |

* **Proteksi Guard Check (HTTP 403)**:
  * Sistem melakukan *double-check* di level database saat Owner ritel mencoba meresmikan cabang baru (`/branches/add`) atau membuat akun staf baru (`/auth/users/create`).
  * Jika kuota terlampaui, transaksi digagalkan secara aman sebelum query insert dieksekusi.

### 2. Log Audit Pendeteksian Impersonasi (Audit Trail)
* iFinance Pro menyediakan fitur **Impersonasi** di mana Super Admin platform dapat masuk sementara ke dashboard penyewa sebagai *Owner* untuk membantu menangani kendala teknis.
* Guna mencegah penyalahgunaan wewenang dan manipulasi data kas oleh Super Admin, platform menggunakan Node.js `AsyncLocalStorage` global context middleware.
* Setiap log perubahan kas, stok, maupun karyawan secara transparan mencatat bendera `is_impersonating = 1` serta mencatat ID asli Super Admin yang melakukan manipulasi data di database audit log.

### 3. Barikade Keamanan Web (Web Hardening)
1. **HTTP Security Headers**: Menggunakan `helmet` untuk meminimalkan kerentanan XSS (*Cross-Site Scripting*), menonaktifkan sniffing MIME type, dan menyembunyikan sidik jari server (`X-Powered-By`).
2. **API Rate Limiting**: Membatasi request ke rute `/auth` sebanyak 100 kali per 15 menit menggunakan `express-rate-limit` guna menangkal serangan brute-force password.
3. **Session Fixation Defense**: Melakukan regenerasi ID sesi (`req.session.regenerate()`) setiap kali terjadi eskalasi atau de-eskalasi hak akses (seperti login dan impersonasi) untuk menangkal pembajakan token cookie.

---

## 👨‍💻 Tim Developer

<div align="center">

<table>
<tr>
<td align="center" width="50%">
<br/>

### 👨‍💻 Gempur Budi Anarki

[![GitHub](https://img.shields.io/badge/GitHub-gempurbudianarki-181717?style=for-the-badge&logo=github)](https://github.com/gempurbudianarki)

🎯 **Lead Developer & Architect**

Bertanggung jawab atas arsitektur sistem, backend development, database design, dan implementasi fitur utama iFinance Pro.

**Spesialisasi:**
- Full-Stack Web Development
- Database Architecture
- System Design & ERP
- UI/UX Engineering

</td>
<td align="center" width="50%">
<br/>

### 👨‍💻 Darul Aman

[![GitHub](https://img.shields.io/badge/GitHub-darulaman-181717?style=for-the-badge&logo=github)](https://github.com/darulaman)

🎯 **Co-Developer & UI Engineer**

Bertanggung jawab atas pengembangan antarmuka pengguna, design system, integrasi Three.js mascot, dan pengalaman pengguna secara keseluruhan.

**Spesialisasi:**
- Frontend Development
- 3D Web Animation (Three.js)
- UI/UX Design
- Quality Assurance

</td>
</tr>
</table>

<br/>

*"Dibangun dengan ❤️ dan 💜 untuk manajemen keuangan yang lebih cerdas"*

</div>

---

## 🙏 Kontribusi

Kontribusi sangat disambut! Jika Anda ingin berkontribusi:

1. **Fork** repository ini
2. **Buat branch** fitur baru: `git checkout -b feature/nama-fitur`
3. **Commit** perubahan: `git commit -m "feat: tambah fitur xyz"`
4. **Push** ke branch: `git push origin feature/nama-fitur`
5. **Buat Pull Request**

### Konvensi Commit

```
feat:     ✨ Fitur baru
fix:      🐛 Perbaikan bug
docs:     📝 Perubahan dokumentasi
style:    💄 Perubahan styling/UI
refactor: ♻️  Refactoring kode
test:     🧪 Penambahan tes
chore:    🔧 Maintenance
```

---

## 📄 Lisensi

```
MIT License

Copyright (c) 2025 Gempur Budi Anarki & Darul Aman

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```

---

<div align="center">

**⭐ Berikan bintang jika project ini membantu Anda!**

[![Star](https://img.shields.io/github/stars/gempurbudianarki/iFinance?style=social)](https://github.com/gempurbudianarki/iFinance)
[![Fork](https://img.shields.io/github/forks/gempurbudianarki/iFinance?style=social)](https://github.com/gempurbudianarki/iFinance/fork)

<br/>

Made with 💜 by **Gempur Budi Anarki** & **Darul Aman**

*© 2025 iFinance Pro — All Rights Reserved*

</div>