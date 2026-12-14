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

export async function POST(request) {
  noStore();
  try {
    await ensureDatabaseReady();
    const body = await request.json();
    const bucketId = Number(body.bucketId);
    const parentId = body.parentId ? Number(body.parentId) : null;
    const rawName = (body.name || "").trim();

    if (!bucketId || !rawName) {
      return NextResponse.json(
        { error: "Bucket dan nama folder wajib diisi." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const cleanName = rawName.replace(/[\\/:*?"<>|]/g, "_");
    const sql = getSql();

    const duplicate = parentId
      ? await sql`
          SELECT id FROM folders
          WHERE bucket_id = ${bucketId} AND parent_id = ${parentId} AND LOWER(name) = LOWER(${cleanName})
          LIMIT 1
        `
      : await sql`
          SELECT id FROM folders
          WHERE bucket_id = ${bucketId} AND parent_id IS NULL AND LOWER(name) = LOWER(${cleanName})
          LIMIT 1
        `;

    if (duplicate.length > 0) {
      return NextResponse.json(
        { error: `Folder '${cleanName}' sudah ada di lokasi ini.` },
        { status: 409, headers: NO_CACHE_HEADERS }
      );
    }

    const inserted = await sql`
      INSERT INTO folders (bucket_id, parent_id, name)
      VALUES (${bucketId}, ${parentId}, ${cleanName})
      RETURNING id, bucket_id, parent_id, name, created_at
    `;

    return NextResponse.json(
      { folder: inserted[0] },
      { status: 201, headers: NO_CACHE_HEADERS }
    );
  } catch (error) {
    console.error("POST /api/folders error:", error);
    return NextResponse.json(
      { error: "Gagal membuat folder baru." },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}