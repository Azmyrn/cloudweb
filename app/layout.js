import "./globals.css";

export const metadata = {
  title: "PusatArsip — Sistem Penyimpanan Cloud Akademik",
  description: "Infrastruktur Bucket Storage berbasis web untuk pengelolaan dokumen akademik institusi pendidikan."
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F8FAFC] text-slate-900">
        {children}
      </body>
    </html>
  );
}
