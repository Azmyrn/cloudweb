import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { getSql } from "@/lib/db";
import { ensureDatabaseReady } from "@/lib/seed";
import { SESSION_COOKIE, signSession } from "@/lib/auth";

export async function POST(request) {
  try {
    await ensureDatabaseReady();
    const body = await request.json();
    const identifier = (body.email || "").toLowerCase().trim();
    const password = body.password || "";

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email/username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const sql = getSql();
    const admins = await sql`
      SELECT id, email, password_hash, name
      FROM admins
      WHERE LOWER(email) = ${identifier} OR LOWER(SPLIT_PART(email, '@', 1)) = ${identifier}
      LIMIT 1
    `;

    if (admins.length === 0) {
      return NextResponse.json(
        { error: "Kredensial administrator tidak ditemukan." },
        { status: 401 }
      );
    }

    const admin = admins[0];
    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return NextResponse.json(
        { error: "Password yang Anda masukkan salah." },
        { status: 401 }
      );
    }

    const token = await signSession({
      id: admin.id,
      email: admin.email,
      name: admin.name
    });

    const response = NextResponse.json({
      message: "Login berhasil",
      admin: { id: admin.id, email: admin.email, name: admin.name }
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat proses autentikasi." },
      { status: 500 }
    );
  }
}
