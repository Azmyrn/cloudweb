import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { ensureDatabaseReady } from "@/lib/seed";

export async function DELETE(request, { params }) {
  try {
    await ensureDatabaseReady();
    const bucketId = Number(params.id);
    if (!bucketId) {
      return NextResponse.json({ error: "ID bucket tidak valid." }, { status: 400 });
    }

    const sql = getSql();
    await sql`DELETE FROM buckets WHERE id = ${bucketId}`;
    return NextResponse.json({ message: "Bucket berhasil dihapus." });
  } catch (error) {
    console.error("DELETE /api/buckets/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus bucket." }, { status: 500 });
  }
}
