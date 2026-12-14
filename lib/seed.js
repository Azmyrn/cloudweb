import bcrypt from "bcryptjs";
import { getSql } from "./db";

let initialized = false;

function makeSamplePdfBase64(title, subtitle, bodyLines) {
  const escapePdf = (str) =>
    String(str).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");

  const contentLines = [
    "BT",
    "/F1 16 Tf",
    "50 760 Td",
    `(${escapePdf(title)}) Tj`,
    "/F1 11 Tf",
    "0 -24 Td",
    `(${escapePdf(subtitle)}) Tj`,
    "0 -28 Td",
    ...bodyLines.flatMap((line) => [`(${escapePdf(line)}) Tj`, "0 -18 Td"]),
    "ET"
  ];

  const stream = contentLines.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${Buffer.byteLength(stream, "utf8")} >> stream\n${stream}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj"
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj + "\n";
  }
  const xrefPos = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, "utf8").toString("base64");
}

function makeSampleSvgJpgBase64(label, code) {
  // Minimal valid 1x1 JPEG header + payload or clean fallback data
  // Using a tiny valid JPEG binary buffer so browser renders/downloads cleanly
  const tinyJpegHex =
    "ffd8ffe000104a46494600010101006000600000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b080001000101011100ffc4001f0000010501010101010100000000000000000102030405060708090a0bffda0008010100003f00bf00ffd9";
  return Buffer.from(tinyJpegHex, "hex").toString("base64");
}

function makeSampleTextBase64(text) {
  return Buffer.from(text, "utf8").toString("base64");
}

export async function ensureDatabaseReady() {
  if (initialized) return;
  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name VARCHAR(150) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS buckets (
      id SERIAL PRIMARY KEY,
      slug VARCHAR(100) UNIQUE NOT NULL,
      label VARCHAR(180) NOT NULL,
      description TEXT DEFAULT '',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS folders (
      id SERIAL PRIMARY KEY,
      bucket_id INTEGER NOT NULL REFERENCES buckets(id) ON DELETE CASCADE,
      parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
      name VARCHAR(180) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS files (
      id SERIAL PRIMARY KEY,
      bucket_id INTEGER NOT NULL REFERENCES buckets(id) ON DELETE CASCADE,
      folder_id INTEGER REFERENCES folders(id) ON DELETE CASCADE,
      name VARCHAR(255) NOT NULL,
      extension VARCHAR(20) NOT NULL,
      mime_type VARCHAR(120) NOT NULL,
      size_bytes BIGINT NOT NULL DEFAULT 0,
      file_data TEXT NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `;

  // Seed default administrator if none exists
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@pusatarsip.ac.id").toLowerCase().trim();
  const adminPassword = process.env.ADMIN_PASSWORD || "AdminPusatArsip2026!";
  const adminName = process.env.ADMIN_NAME || "Administrator PusatArsip";

  const existingAdmins = await sql`SELECT id FROM admins LIMIT 1`;
  if (existingAdmins.length === 0) {
    const hash = await bcrypt.hash(adminPassword, 10);
    await sql`
      INSERT INTO admins (email, password_hash, name)
      VALUES (${adminEmail}, ${hash}, ${adminName})
    `;
  }

  // Seed 5 required buckets + default folders + 3 sample files per bucket
  const existingBuckets = await sql`SELECT id FROM buckets LIMIT 1`;
  if (existingBuckets.length === 0) {
    const initialBuckets = [
      {
        slug: "bucket-akademik",
        label: "Penyimpanan data mahasiswa",
        description: "Bucket pengelolaan data induk mahasiswa, nilai, KRS, dan transkrip akademik.",
        folders: ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
        samples: [
          {
            folder: "Data_Mahasiswa",
            name: "Data_Mahasiswa_SI_Gasal_2026.pdf",
            ext: "pdf",
            mime: "application/pdf",
            data: makeSamplePdfBase64(
              "PUSAT ARSIP - DATA MAHASISWA",
              "Bucket: bucket-akademik / Data_Mahasiswa",
              [
                "Program Studi: Sistem Informasi S-1",
                "Tahun Akademik: 2026/2027 Semester Gasal",
                "Status: Terverifikasi Administrator PusatArsip"
              ]
            )
          },
          {
            folder: "Data_Nilai",
            name: "Rekap_Nilai_Cloud_Computing.xlsx",
            ext: "xlsx",
            mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            data: makeSampleTextBase64("NIM,Nama,Mata_Kuliah,Nilai_Akhir,Grade\n241011700001,Azmi Ridho Naufal,Cloud Computing,92,A\n")
          },
          {
            folder: "Kartu_Rencana_Studi",
            name: "Form_KRS_Mahasiswa_2026.docx",
            ext: "docx",
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            data: makeSampleTextBase64("KARTU RENCANA STUDI (KRS) - PROGRAM STUDI SISTEM INFORMASI 2026/2027")
          }
        ]
      },
      {
        slug: "bucket-dosen",
        label: "Penyimpanan data dosen",
        description: "Bucket profil dosen pengampu, Rencana Pembelajaran Semester (RPS), dan bahan ajar.",
        folders: ["Data_Dosen", "RPS", "Materi_Pengajaran"],
        samples: [
          {
            folder: "Data_Dosen",
            name: "Daftar_Dosen_Pengampu_SI.pdf",
            ext: "pdf",
            mime: "application/pdf",
            data: makeSamplePdfBase64(
              "PUSAT ARSIP - DATA DOSEN",
              "Bucket: bucket-dosen / Data_Dosen",
              [
                "Fakultas Ilmu Komputer - Program Studi Sistem Informasi",
                "Daftar Dosen Pengampu Mata Kuliah Semester Gasal 2026/2027"
              ]
            )
          },
          {
            folder: "RPS",
            name: "RPS_Cloud_Computing_2026.docx",
            ext: "docx",
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            data: makeSampleTextBase64("RENCANA PEMBELAJARAN SEMESTER (RPS) - MATA KULIAH CLOUD COMPUTING (3 SKS)")
          },
          {
            folder: "Materi_Pengajaran",
            name: "Jadwal_Beban_Mengajar_Dosen.xlsx",
            ext: "xlsx",
            mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            data: makeSampleTextBase64("Kode_Dosen,Nama_Dosen,Mata_Kuliah,SKS\nDSN01,Subarkah Abdullah M.Kom,Cloud Computing,3\n")
          }
        ]
      },
      {
        slug: "bucket-materi",
        label: "Materi perkuliahan",
        description: "Bucket modul praktikum, slide perkuliahan, dan referensi pembelajaran mahasiswa.",
        folders: ["Modul_Praktikum", "Slide_Perkuliahan", "Referensi_Ujian"],
        samples: [
          {
            folder: "Modul_Praktikum",
            name: "Modul_01_Arsitektur_Cloud_Storage.pdf",
            ext: "pdf",
            mime: "application/pdf",
            data: makeSamplePdfBase64(
              "MODUL PRAKTIKUM CLOUD COMPUTING",
              "Bucket: bucket-materi / Modul_Praktikum",
              [
                "Topik: Implementasi Object & Bucket Storage Berbasis Web",
                "Studi Kasus: Sistem Penyimpanan Dokumen Institusi Pendidikan"
              ]
            )
          },
          {
            folder: "Slide_Perkuliahan",
            name: "Panduan_Tugas_UAS_Cloud.docx",
            ext: "docx",
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            data: makeSampleTextBase64("PANDUAN PROYEK UAS CLOUD COMPUTING - BUCKET STORAGE")
          },
          {
            folder: "Referensi_Ujian",
            name: "Diagram_Topologi_Cloud.jpg",
            ext: "jpg",
            mime: "image/jpeg",
            data: makeSampleSvgJpgBase64("Diagram Topologi Cloud", "TOPOLOGI")
          }
        ]
      },
      {
        slug: "bucket-administrasi",
        label: "Dokumen administrasi",
        description: "Bucket surat menyurat resmi, berita acara akademik, dan dokumen tata usaha.",
        folders: ["Surat_Keputusan", "Berita_Acara", "Formulir_Akademik"],
        samples: [
          {
            folder: "Surat_Keputusan",
            name: "SK_Kalender_Akademik_2026.pdf",
            ext: "pdf",
            mime: "application/pdf",
            data: makeSamplePdfBase64(
              "SURAT KEPUTUSAN KALENDER AKADEMIK",
              "Bucket: bucket-administrasi / Surat_Keputusan",
              [
                "Nomor: 045/SK-AKD/UNPAM/2026",
                "Tentang Penetapan Jadwal Perkuliahan & Ujian Akhir Semester Gasal"
              ]
            )
          },
          {
            folder: "Berita_Acara",
            name: "Berita_Acara_Pelaksanaan_UAS.docx",
            ext: "docx",
            mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            data: makeSampleTextBase64("BERITA ACARA PELAKSANAAN UJIAN AKHIR SEMESTER GASAL 2026/2027")
          },
          {
            folder: "Formulir_Akademik",
            name: "Rekap_Administrasi_Prodi.xlsx",
            ext: "xlsx",
            mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            data: makeSampleTextBase64("No,Jenis_Dokumen,Status,Tanggal\n1,SK Kalender Akademik,Disahkan,2026-09-01\n")
          }
        ]
      },
      {
        slug: "bucket-arsip",
        label: "Arsip akademik",
        description: "Bucket penyimpanan jangka panjang arsip akreditasi, alumni, dan dokumentasi kegiatan.",
        folders: ["Arsip_Akreditasi", "Arsip_Wisuda", "Dokumentasi_Kegiatan"],
        samples: [
          {
            folder: "Arsip_Akreditasi",
            name: "Borang_Akreditasi_SI_2026.pdf",
            ext: "pdf",
            mime: "application/pdf",
            data: makeSamplePdfBase64(
              "ARSIP AKREDITASI PROGRAM STUDI",
              "Bucket: bucket-arsip / Arsip_Akreditasi",
              [
                "Dokumen Evaluasi Diri & Laporan Kinerja Program Studi",
                "Disimpan Permanen pada PusatArsip Cloud Storage"
              ]
            )
          },
          {
            folder: "Arsip_Wisuda",
            name: "Data_Lulusan_Yudisium_2026.xlsx",
            ext: "xlsx",
            mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            data: makeSampleTextBase64("NIM,Nama_Lulusan,IPK,Predikat\n241011700001,Azmi Ridho Naufal,3.85,Dengan Pujian\n")
          },
          {
            folder: "Dokumentasi_Kegiatan",
            name: "Foto_Arsip_Seminar_Nasional.jpg",
            ext: "jpg",
            mime: "image/jpeg",
            data: makeSampleSvgJpgBase64("Dokumentasi Seminar", "ARSIP-IMG")
          }
        ]
      }
    ];

    for (const b of initialBuckets) {
      const insertedBucket = await sql`
        INSERT INTO buckets (slug, label, description)
        VALUES (${b.slug}, ${b.label}, ${b.description})
        RETURNING id
      `;
      const bucketId = insertedBucket[0].id;
      const folderMap = {};

      for (const folderName of b.folders) {
        const insertedFolder = await sql`
          INSERT INTO folders (bucket_id, parent_id, name)
          VALUES (${bucketId}, ${null}, ${folderName})
          RETURNING id
        `;
        folderMap[folderName] = insertedFolder[0].id;
      }

      for (const sample of b.samples) {
        const folderId = folderMap[sample.folder] || null;
        const sizeBytes = Buffer.byteLength(sample.data, "base64");
        await sql`
          INSERT INTO files (bucket_id, folder_id, name, extension, mime_type, size_bytes, file_data)
          VALUES (${bucketId}, ${folderId}, ${sample.name}, ${sample.ext}, ${sample.mime}, ${sizeBytes}, ${sample.data})
        `;
      }
    }
  }

  initialized = true;
}
