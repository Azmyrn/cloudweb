import { unstable_noStore as noStore } from "next/cache";
import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { ensureDatabaseReady } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
  "Pragma": "no-cache",
  "Expires": "0"
};

const ALLOWED_EXTENSIONS = ["pdf", "docx", "xlsx", "jpg", "jpeg"];
const MAX_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(request) {
  noStore();
  try {
    await ensureDatabaseReady();
    const formData = await request.formData();
    const file = formData.get("file");
    const bucketId = Number(formData.get("bucketId"));
    const folderIdRaw = formData.get("folderId");
    const folderId = folderIdRaw && folderIdRaw !== "null" && folderIdRaw !== "" ? Number(folderIdRaw) : null;

    if (!file || typeof file === "string") {
      return NextResponse.json(
        { error: "Berkas tidak ditemukan." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    if (!bucketId) {
      return NextResponse.json(
        { error: "Bucket tujuan wajib dipilih." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const fileName = file.name || "dokumen";
    const ext = fileName.split(".").pop()?.toLowerCase() || "";

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return NextResponse.json(
        { error: "Format file tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    if (file.size > MAX_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file melebihi batas maksimal 8 MB." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");
    const normalizedExt = ext === "jpeg" ? "jpg" : ext;
    const mimeType = file.type || "application/octet-stream";

    const sql = getSql();
    const inserted = await sql`
      INSERT INTO files (bucket_id, folder_id, name, extension, mime_type, size_bytes, file_data)
      VALUES (${bucketId}, ${folderId}, ${fileName}, ${normalizedExt}, ${mimeType}, ${file.size}, ${base64Data})
      RETURNING id, bucket_id, folder_id, name, extension, mime_type, size_bytes, created_at
    `;

    return NextResponse.json(
      { file: inserted[0] },
      { status: 201, headers: NO_CACHE_HEADERS }
    );
  } catch (error) {
    console.error("POST /api/files error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah file ke bucket." },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}