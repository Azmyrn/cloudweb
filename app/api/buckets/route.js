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

export async function GET() {
  noStore();
  try {
    await ensureDatabaseReady();
    const sql = getSql();

    const buckets = await sql`
      SELECT
        b.id,
        b.slug,
        b.label,
        b.description,
        b.created_at,
        COALESCE((SELECT COUNT(*)::int FROM folders fo WHERE fo.bucket_id = b.id), 0) AS folder_count,
        COALESCE((SELECT COUNT(*)::int FROM files fi WHERE fi.bucket_id = b.id), 0) AS file_count,
        COALESCE((SELECT SUM(fi.size_bytes)::bigint FROM files fi WHERE fi.bucket_id = b.id), 0) AS total_bytes
      FROM buckets b
      ORDER BY b.id ASC
    `;

    return NextResponse.json({ buckets }, { headers: NO_CACHE_HEADERS });
  } catch (error) {
    console.error("GET /api/buckets error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar bucket." },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(request) {
  noStore();
  try {
    await ensureDatabaseReady();
    const body = await request.json();
    let rawName = (body.name || "").toLowerCase().trim();
    const label = (body.label || "").trim() || "Penyimpanan dokumen akademik";
    const description = (body.description || "").trim();

    if (!rawName) {
      return NextResponse.json(
        { error: "Nama bucket wajib diisi." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    // Format otomatis menjadi bucket-<nama>
    rawName = rawName.replace(/^bucket-+/, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "");
    if (!rawName) {
      return NextResponse.json(
        { error: "Nama bucket tidak valid." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }
    const slug = `bucket-${rawName}`;

    const sql = getSql();
    const existing = await sql`SELECT id FROM buckets WHERE slug = ${slug} LIMIT 1`;
    if (existing.length > 0) {
      return NextResponse.json(
        { error: `Bucket '${slug}' sudah ada.` },
        { status: 409, headers: NO_CACHE_HEADERS }
      );
    }

    const inserted = await sql`
      INSERT INTO buckets (slug, label, description)
      VALUES (${slug}, ${label}, ${description})
      RETURNING id, slug, label, description, created_at
    `;

    return NextResponse.json(
      { bucket: inserted[0] },
      { status: 201, headers: NO_CACHE_HEADERS }
    );
  } catch (error) {
    console.error("POST /api/buckets error:", error);
    return NextResponse.json(
      { error: "Gagal membuat bucket baru." },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}