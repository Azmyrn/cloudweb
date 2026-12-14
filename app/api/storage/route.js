import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { ensureDatabaseReady } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    await ensureDatabaseReady();
    const { searchParams } = new URL(request.url);
    const bucketId = Number(searchParams.get("bucketId"));
    const parentIdParam = searchParams.get("parentId");
    const query = (searchParams.get("q") || "").trim();

    const sql = getSql();

    // Global / bucket-wide search mode when query is provided
    if (query.length > 0) {
      const pattern = `%${query}%`;
      const files = bucketId
        ? await sql`
            SELECT
              f.id, f.bucket_id, f.folder_id, f.name, f.extension, f.mime_type, f.size_bytes, f.created_at,
              b.slug AS bucket_slug,
              fo.name AS folder_name
            FROM files f
            JOIN buckets b ON b.id = f.bucket_id
            LEFT JOIN folders fo ON fo.id = f.folder_id
            WHERE f.bucket_id = ${bucketId}
              AND (f.name ILIKE ${pattern} OR COALESCE(fo.name, '') ILIKE ${pattern})
            ORDER BY f.created_at DESC
          `
        : await sql`
            SELECT
              f.id, f.bucket_id, f.folder_id, f.name, f.extension, f.mime_type, f.size_bytes, f.created_at,
              b.slug AS bucket_slug,
              fo.name AS folder_name
            FROM files f
            JOIN buckets b ON b.id = f.bucket_id
            LEFT JOIN folders fo ON fo.id = f.folder_id
            WHERE f.name ILIKE ${pattern} OR COALESCE(fo.name, '') ILIKE ${pattern} OR b.slug ILIKE ${pattern}
            ORDER BY f.created_at DESC
          `;

      const folders = bucketId
        ? await sql`
            SELECT
              fo.id, fo.bucket_id, fo.parent_id, fo.name, fo.created_at,
              COALESCE((SELECT COUNT(*)::int FROM files fi WHERE fi.folder_id = fo.id), 0) AS file_count
            FROM folders fo
            WHERE fo.bucket_id = ${bucketId} AND fo.name ILIKE ${pattern}
            ORDER BY fo.name ASC
          `
        : [];

      return NextResponse.json(
      { folders, files, isSearch: true },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0"
        }
      }
    );
    }

    if (!bucketId) {
      return NextResponse.json({ folders: [], files: [], isSearch: false });
    }

    const parentId = parentIdParam && parentIdParam !== "null" ? Number(parentIdParam) : null;

    const folders = parentId
      ? await sql`
          SELECT
            fo.id, fo.bucket_id, fo.parent_id, fo.name, fo.created_at,
            COALESCE((SELECT COUNT(*)::int FROM files fi WHERE fi.folder_id = fo.id), 0) AS file_count
          FROM folders fo
          WHERE fo.bucket_id = ${bucketId} AND fo.parent_id = ${parentId}
          ORDER BY fo.name ASC
        `
      : await sql`
          SELECT
            fo.id, fo.bucket_id, fo.parent_id, fo.name, fo.created_at,
            COALESCE((SELECT COUNT(*)::int FROM files fi WHERE fi.folder_id = fo.id), 0) AS file_count
          FROM folders fo
          WHERE fo.bucket_id = ${bucketId} AND fo.parent_id IS NULL
          ORDER BY fo.name ASC
        `;

    const files = parentId
      ? await sql`
          SELECT
            f.id, f.bucket_id, f.folder_id, f.name, f.extension, f.mime_type, f.size_bytes, f.created_at,
            b.slug AS bucket_slug,
            fo.name AS folder_name
          FROM files f
          JOIN buckets b ON b.id = f.bucket_id
          LEFT JOIN folders fo ON fo.id = f.folder_id
          WHERE f.bucket_id = ${bucketId} AND f.folder_id = ${parentId}
          ORDER BY f.created_at DESC
        `
      : await sql`
          SELECT
            f.id, f.bucket_id, f.folder_id, f.name, f.extension, f.mime_type, f.size_bytes, f.created_at,
            b.slug AS bucket_slug,
            fo.name AS folder_name
          FROM files f
          JOIN buckets b ON b.id = f.bucket_id
          LEFT JOIN folders fo ON fo.id = f.folder_id
          WHERE f.bucket_id = ${bucketId} AND f.folder_id IS NULL
          ORDER BY f.created_at DESC
        `;

    return NextResponse.json(
      { folders, files, isSearch: false },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0"
        }
      }
    );
  } catch (error) {
    console.error("GET /api/storage error:", error);
    return NextResponse.json({ error: "Gagal memuat isi bucket." }, { status: 500 });
  }
}
