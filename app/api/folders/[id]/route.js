import { NextResponse } from "next/server";
import { getSql } from "@/lib/db";
import { ensureDatabaseReady } from "@/lib/seed";

export async function DELETE(request, { params }) {
  try {
    await ensureDatabaseReady();
    const folderId = Number(params.id);
    if (!folderId) {
      return NextResponse.json({ error: "ID folder tidak valid." }, { status: 400 });
    }

    const sql = getSql();
    await sql`DELETE FROM folders WHERE id = ${folderId}`;
    return NextResponse.json({ message: "Folder berhasil dihapus." });
  } catch (error) {
    console.error("DELETE /api/folders/[id] error:", error);
    return NextResponse.json({ error: "Gagal menghapus folder." }, { status: 500 });
  }
}
