# DOKUMENTASI TEKNIKAL SISTEM DASHBOARD EKSEKUTIF LZNK
**Lembaga Zakat Negeri Kedah Darul Aman (LZNK)**  
*Sistem Analitik Kutipan & Agihan Dana Zakat Berasaskan WebService Rasmi*

---

## 1. Pengenalan & Gambaran Keseluruhan (System Overview)

Dashboard Eksekutif Lembaga Zakat Negeri Kedah (LZNK Analitik) dibangunkan sebagai platform pemantauan dan analitik masa nyata berprestasi tinggi untuk pihak pengurusan dan eksekutif LZNK. Sistem ini mengintegrasikan data kutipan, sasaran tahunan, pecahan 12 daerah pentadbiran Kedah, kaedah bayaran, saluran terimaan, dan skim agihan dana zakat secara langsung daripada perkhidmatan WebService rasmi LZNK:

- **URL WebService Rasmi**: `https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx`
- **Penyedia Pelayan**: Lembaga Zakat Negeri Kedah Darul Aman (Microsoft-IIS/10.0 ASP.NET v4.0.30319)
- **Protokol Komunikasi**: HTTP GET / POST & SOAP 1.1 / 1.2

---

## 2. Seni Bina Sistem (Architecture Overview)

Aplikasi ini menggunakan seni bina **Client-Proxy Architecture** yang memastikan kelancaran operasi di pelayar web, mengelakkan isu CORS (*Cross-Origin Resource Sharing*), serta menyediakan mekanisme sandaran pintar (*Smart Cache Fallback*) bagi menjamin kelajuan capaian sub-saat (<100ms).

```
+-------------------------------------------------------------------------------+
|                             PELAYAR WEB (CLIENT)                              |
|  - Antara Muka Pengguna (UI) Eksekutif (HTML5, Vanilla CSS Design System)     |
|  - Enjin Visualisasi (Chart.js v4.4): Trend YoY, Sasaran vs Sebenar, Daerah   |
|  - Pengawal Logik (src/app.js) & Pengurusan Tema (Mod Gelap / Mod Cerah)     |
+---------------------------------------+---------------------------------------+
                                        |
                 Permintaan Tempatan:   | /api-lznk/{endpoint}?{params}
                                        v
+-------------------------------------------------------------------------------+
|                       PROKSI PEMBANGUNAN / REVERSE PROXY                      |
|  - Vite Dev Server (vite.config.js) / Nginx / IIS Reverse Proxy               |
|  - Memintas Sekatan CORS & Mengabaikan Ralat Sijil SSL (`secure: false`)       |
+---------------------------------------+---------------------------------------+
                                        |
                 Panggilan HTTPS Asal:  | WebService.asmx/{endpoint}?{params}
                                        v
+-------------------------------------------------------------------------------+
|                      PELAYAR ASMX RASMI LZNK (BACKEND)                        |
|  - https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx        |
|  - Memulangkan XML dengan nod string JSON:                                     |
|    <?xml version="1.0"?><string xmlns="http://tempuri.org/">[{...}]</string>   |
+---------------------------------------+---------------------------------------+
```

---

## 3. Spesifikasi Titik Akhir WebService LZNK (API Reference)

Setiap titik akhir pada perkhidmatan `WebService.asmx` memulangkan dokumen XML yang mengandungi rentetan JSON dalam nod `<string xmlns="http://tempuri.org/">[...]</string>`.

Fungsi `src/services/lznkApi.js` mengekstrak rentetan JSON daripada dokumen XML tersebut menggunakan `DOMParser` sebelum memproses data.

### 3.1 `getTargetZakat`
Mengambil sasaran kutipan zakat tahunan mengikut jenis zakat.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getTargetZakat?tahun={YYYY}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`, `"2025"`, `"2026"`
- **Struktur Medan Data JSON**:
  ```json
  [
    {
      "GetSettahun": "2024",
      "GetSetjeniszakat": "1102",
      "GetSetpenerangan": "ZAKAT PENDAPATAN",
      "GetSetamtstr": "167000000.0000"
    },
    {
      "GetSettahun": "2024",
      "GetSetjeniszakat": "1103",
      "GetSetpenerangan": "ZAKAT PERNIAGAAN",
      "GetSetamtstr": "51500000.0000"
    }
  ]
  ```

---

### 3.2 `getZakatCollectionListByZakatType`
Mengambil jumlah kutipan zakat sebenar bagi setiap jenis zakat.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getZakatCollectionListByZakatType?tahun={YYYY}&bulan={M}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
  - `bulan` (String, Wajib): `"0"` untuk jumlah keseluruhan tahunan, atau `"1"` hingga `"12"` untuk bulan tertentu.
- **Struktur Medan Data JSON**:
  ```json
  [
    {
      "GetSetzakat": "ZAKAT PENDAPATAN",
      "GetSetamtzakat": 181770732.12
    },
    {
      "GetSetzakat": "ZAKAT PERNIAGAAN",
      "GetSetamtzakat": 53579522.67
    },
    {
      "GetSetzakat": "ZAKAT WANG SIMPANAN",
      "GetSetamtzakat": 27542672.46
    },
    {
      "GetSetzakat": "ZAKAT FITRAH",
      "GetSetamtzakat": 13311187.88
    },
    {
      "GetSetzakat": "TOTAL KESELURUHAN",
      "GetSetamtzakat": 304554534.73
    }
  ]
  ```

---

### 3.3 `getZakatCollectionByAllMonth` & `getZakatCompareYear`
Mengambil aliran bulanan Januari hingga Disember bagi tahun semasa serta perbandingan dengan tahun sebelumnya (24 bulan rekod).

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getZakatCompareYear?tahun={YYYY}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
- **Struktur Medan Data JSON**:
  ```json
  [
    {
      "GetSettahun": "2024",
      "GetSetbulan": "January",
      "GetSetamtzakat": 15878444.33
    },
    {
      "GetSettahun": "2024",
      "GetSetbulan": "April",
      "GetSetamtzakat": 44959217.24
    },
    {
      "GetSettahun": "2024",
      "GetSetbulan": "December",
      "GetSetamtzakat": 77137601.71
    },
    {
      "GetSettahun": "2023",
      "GetSetbulan": "December",
      "GetSetamtzakat": 80016840.14
    }
  ]
  ```

---

### 3.4 `getDaerahCollection`
Mengambil kutipan zakat mengikut **12 Daerah Pentadbiran Seluruh Negeri Kedah** berserta Ibu Pejabat HQ.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getDaerahCollection?tahun={YYYY}&distr=0`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
  - `distr` (String, Wajib): `"0"` untuk semua daerah
- **Struktur Medan Data JSON**:
  ```json
  [
    { "GetSettahun": "2024", "GetSetpenerangan": "HQ", "GetSetamtstr": "226834216.1700" },
    { "GetSettahun": "2024", "GetSetpenerangan": "KM", "GetSetamtstr": "18273751.5600" },
    { "GetSettahun": "2024", "GetSetpenerangan": "KL", "GetSetamtstr": "13848748.4300" },
    { "GetSettahun": "2024", "GetSetpenerangan": "KP", "GetSetamtstr": "10475255.4300" },
    { "GetSettahun": "2024", "GetSetpenerangan": "KS", "GetSetamtstr": "9573995.7000" },
    { "GetSettahun": "2024", "GetSetpenerangan": "LW", "GetSetamtstr": "5563092.3400" },
    { "GetSettahun": "2024", "GetSetpenerangan": "BL", "GetSetamtstr": "5081991.2200" },
    { "GetSettahun": "2024", "GetSetpenerangan": "YN", "GetSetamtstr": "4215471.3800" },
    { "GetSettahun": "2024", "GetSetpenerangan": "PD", "GetSetamtstr": "4041118.2700" },
    { "GetSettahun": "2024", "GetSetpenerangan": "PS", "GetSetamtstr": "2124989.8000" },
    { "GetSettahun": "2024", "GetSetpenerangan": "PT", "GetSetamtstr": "2053194.0800" },
    { "GetSettahun": "2024", "GetSetpenerangan": "SK", "GetSetamtstr": "1394270.4400" },
    { "GetSettahun": "2024", "GetSetpenerangan": "BB", "GetSetamtstr": "1299424.7300" },
    { "GetSettahun": "2024", "GetSetpenerangan": "SASARAN", "GetSetamtstr": "283054239.0000" }
  ]
  ```

---

### 3.5 `getZakatCaraByn`
Mengambil kutipan zakat mengikut kaedah pembayaran beserta bilangan pembayar berdaftar.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getZakatCaraByn?tahun={YYYY}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
- **Struktur Medan Data JSON**:
  ```json
  [
    {
      "GetSetpenerangan": "EFT",
      "GetSetamtzakat": 180221226.15,
      "GetSetqtypayer": 11946
    },
    {
      "GetSetpenerangan": "TUNAI",
      "GetSetamtzakat": 43416046.45,
      "GetSetqtypayer": 30001
    },
    {
      "GetSetpenerangan": "FPX",
      "GetSetamtzakat": 31962046.95,
      "GetSetqtypayer": 91329
    },
    {
      "GetSetpenerangan": "CEK",
      "GetSetamtzakat": 23523948.53,
      "GetSetqtypayer": 1851
    },
    {
      "GetSetpenerangan": "INTERNET BANKING",
      "GetSetamtzakat": 11305660.17,
      "GetSetqtypayer": 54085
    }
  ]
  ```

---

### 3.6 `getZakatDistributionScheme`
Mengambil maklumat agihan dana zakat mengikut skim-skim bantuan LZNK bernilai melebihi RM 348 Juta.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getZakatDistributionScheme?tahun={YYYY}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
- **Struktur Medan Data JSON**:
  ```json
  [
    { "GetSetdistrdetail": "SKIM AGIHAN SARA HIDUP", "GetSetamttotal": 80221612.50 },
    { "GetSetdistrdetail": "SKIM AGIHAN PEMBANGUNAN UMMAH", "GetSetamttotal": 67068071.68 },
    { "GetSetdistrdetail": "SKIM AGIHAN PENDIDIKAN", "GetSetamttotal": 60252184.40 },
    { "GetSetdistrdetail": "SKIM WAKALAH AGIHAN ZAKAT", "GetSetamttotal": 48387781.15 },
    { "GetSetdistrdetail": "SKIM PENGURUSAN PENTADBIRAN", "GetSetamttotal": 46798332.14 },
    { "GetSetdistrdetail": "SKIM AGIHAN PERUMAHAN", "GetSetamttotal": 24603177.02 },
    { "GetSetdistrdetail": "SKIM AGIHAN & PENGURUSAN LAIN-LAIN (One Off)", "GetSetamttotal": 9888920.73 },
    { "GetSetdistrdetail": "SKIM AGIHAN PERUBATAN", "GetSetamttotal": 8495104.90 },
    { "GetSetdistrdetail": "SKIM AGIHAN PERNIAGAAN/ JAYADIRI", "GetSetamttotal": 1631952.83 },
    { "GetSetdistrdetail": "SKIM AGIHAN MUSIBAH", "GetSetamttotal": 1028642.15 }
  ]
  ```

---

### 3.7 `getZakatTerimaan`
Mengambil jumlah kutipan mengikut saluran terimaan utama.

- **Kaedah HTTP**: `GET`
- **Format URL**: `/api-lznk/getZakatTerimaan?tahun={YYYY}`
- **Parameter**:
  - `tahun` (String, Wajib): Cth: `"2024"`
- **Struktur Data Hasil**:
  - KAUNTER: RM 124,570,991.46 (40.9%)
  - POTONGAN GAJI: RM 108,090,912.33 (35.5%)
  - AGEN AMIL: RM 43,114,171.60 (14.1%)
  - ONLINE: RM 29,003,444.16 (9.5%)

---

## 4. Kamus Data & Pemetaan Kod Daerah Kedah

| Kod Daerah | Nama Daerah Pentadbiran | Zon Negeri Kedah | Jumlah Kutipan 2024 (RM) | Peratusan (%) |
|---|---|---|---|---|
| **HQ** | Ibu Pejabat LZNK (Alor Setar) | Pusat | RM 226,834,216.17 | 74.43% |
| **KM** | Kuala Muda / Sungai Petani | Selatan | RM 18,273,751.56 | 6.00% |
| **KL** | Kulim | Selatan | RM 13,848,748.43 | 4.54% |
| **KP** | Kubang Pasu / Jitra | Utara | RM 10,475,255.43 | 3.44% |
| **KS** | Kota Setar | Pusat | RM 9,573,995.70 | 3.14% |
| **LW** | Langkawi | Kepulauan | RM 5,563,092.34 | 1.83% |
| **BL** | Baling | Timur | RM 5,081,991.22 | 1.67% |
| **YN** | Yan | Barat | RM 4,215,471.38 | 1.38% |
| **PD** | Padang Terap | Utara | RM 4,041,118.27 | 1.33% |
| **PS** | Pokok Sena | Pusat | RM 2,124,989.80 | 0.70% |
| **PT** | Pendang | Tengah | RM 2,053,194.08 | 0.67% |
| **SK** | Sik | Timur | RM 1,394,270.44 | 0.46% |
| **BB** | Bandar Baharu | Selatan | RM 1,299,424.73 | 0.43% |

---

## 5. Struktur Fail & Direktori Projek (Project Structure)

```
dashboard lznk/
├── index.html                    # Struktur UI semantik HTML5, kad KPI, kanvas carta, jadual data
├── style.css                     # Sistem reka bentuk eksekutif (Mod Gelap Obsidian, Mod Cerah, layout responsif)
├── vite.config.js                # Konfigurasi pelayan Vite & proksi /api-lznk ke WebService.asmx
├── package.json                  # Dependensi projek dan skrip npm run dev / npm run build
├── TECHNICAL_DOCUMENTATION.md    # Dokumentasi teknikal lengkap (fail ini)
├── README.md                     # Ringkasan ringkas dan panduan pantas
└── src/
    ├── app.js                    # Pengawal logik aplikasi, pemformatan, interaksi carta, carian, cetakan & CSV
    ├── data/
    │   └── lznk-data.js          # Peta daerah, data asas rasmi teragregat, sandaran cache pantas
    └── services/
        └── lznkApi.js            # Modul integrasi WebService LZNK, pengurai XML ke JSON, pemasa & abort controller
```

---

## 6. Konfigurasi Proksi & Penyelesaian Masalah CORS (Proxy Setup)

Pelayan WebService Microsoft-IIS LZNK tidak membenarkan panggilan terus merentasi domain (*Cross-Origin*) dari penyemak imbas secara lalai (`Access-Control-Allow-Origin`). Oleh itu, proksi terbalik (*Reverse Proxy*) digunakan.

### 6.1 Konfigurasi Pembangunan Tempatan (Vite - `vite.config.js`)
```javascript
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5174,
    host: true,
    proxy: {
      '/api-lznk': {
        target: 'https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx',
        changeOrigin: true,
        secure: false, // Memintas isu rantai sijil SSL tempatan
        rewrite: (path) => path.replace(/^\/api-lznk/, ''),
      },
    },
  },
});
```

### 6.2 Konfigurasi Pengeluaran Produksi (Nginx)
Sekiranya aplikasi dihoskan menggunakan pelayan Nginx:
```nginx
server {
    listen 80;
    server_name dashboard-lznk.domain.gov.my;

    root /var/www/dashboard-lznk/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    # Proksi ke WebService ASMX LZNK
    location /api-lznk/ {
        proxy_pass https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx/;
        proxy_ssl_verify off;
        proxy_set_header Host webservice.zakatkedah.com.my;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

### 6.3 Konfigurasi Pengeluaran Produksi (IIS - `web.config`)
Sekiranya aplikasi dihoskan menggunakan Microsoft IIS:
```xml
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="LZNK WebService Proxy" stopProcessing="true">
          <match url="^api-lznk/(.*)" />
          <action type="Rewrite" url="https://webservice.zakatkedah.com.my/webzakatkedah/WebService.asmx/{R:1}" />
        </rule>
        <rule name="SPA Fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

---

## 7. Panduan Pemasangan & Pengoperasian (Setup & Run Guide)

### 7.1 Prasyarat
- **Node.js**: Versi 18.0.0 atau lebih tinggi (Disahkan berfungsi pada Node v26).
- **NPM**: Versi 9.0.0 atau lebih tinggi.

### 7.2 Langkah Pemasangan
```bash
# 1. Navigasi ke direktori projek
cd "/Users/maikdev/Desktop/dashboard lznk"

# 2. Pasang dependensi
npm install
```

### 7.3 Menjalankan Pelayan Pembangunan
```bash
npm run dev
```
Buka pelayar web pada alamat:
```
http://localhost:5174/
```

### 7.4 Membina untuk Pengeluaran (Production Build)
```bash
npm run build
```
Fail produksi yang dioptimumkan (*minified HTML, CSS, JS*) akan dijana di dalam folder `dist/`.

---

## 8. Ciri-Ciri Interaktiviti & Panduan Pengguna

1. **Pemilih Tahun Analisis**:
   - Menu *dropdown* di bahagian atas membolehkan pertukaran antara tahun 2024 (diaudit penuh), 2023 (arkib), 2025 (semasa), dan 2026 (unjuran).
2. **Butang Segerak Live (*Sync*)**:
   - Menghantar permintaan selari ke pelayan ASMX LZNK bagi mendapatkan data terkini.
   - Ikon berputar secara dinamik dan notifikasi timbul (*toast notification*) memaparkan status kejayaan segerak.
3. **Penukaran Tema (Dark / Light Mode)**:
   - Suis penukar tema mengekalkan pilihan pengguna melalui `localStorage`.
   - Palet warna carta diselaraskan secara automatik mengikut kontras tema.
4. **Carian & Penapisan Pintar**:
   - Kotak carian pada bahagian bawah menyaring rekod jadual secara segera (*real-time*).
   - Tab penapis memudahkan navigasi antara Jenis Zakat, 12 Daerah Kedah, Kaedah Pembayaran, dan Skim Agihan.
5. **Eksport CSV & Cetak Laporan**:
   - Butang *Eksport CSV* menjana fail spreadsheet bagi tab data yang sedang aktif.
   - Butang *Cetak Laporan* mengaktifkan susun atur khas mesra cetakan A4 dengan menyembunyikan elemen kawalan yang tidak berkaitan.

---

*Dokumentasi ini disediakan untuk kegunaan pasukan pembangunan dan pengurusan sistem LZNK Analitik.*
