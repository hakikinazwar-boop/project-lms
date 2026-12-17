import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/sign-out-button";
import { authOptions } from "@/lib/auth";

const roleDescriptions = {
  Guru: "Portal guru akan menampilkan kelas, jadwal mengajar, dan penilaian.",
  Kepsek: "Portal kepala sekolah akan menampilkan ringkasan akademik dan laporan.",
  Kurikulum: "Portal kurikulum akan menampilkan pengaturan mapel dan jadwal.",
} as const;

export default async function PortalPage() {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }
  if (session.user.role === "Admin") {
    redirect("/admin");
  }
  if (session.user.role === "Guru") {
    redirect("/guru");
  }
  if (session.user.role === "Kurikulum") {
    redirect("/kurikulum");
  }
  if (session.user.role === "Kepsek") {
    redirect("/kepsek");
  }
  if (session.user.role === "Siswa") {
    redirect("/siswa");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#edf1ee] px-5 py-10">
      <section className="w-full max-w-xl rounded-2xl border border-[#d7ddd8] bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#2f8d51]">
          Portal {session.user.role}
        </p>
        <h1 className="mt-2 text-3xl font-bold text-[#1b1b1b]">
          Selamat datang, {session.user.name}
        </h1>
        <p className="mt-4 leading-7 text-[#4d4d4d]">
          Login berhasil. {roleDescriptions[session.user.role]}
        </p>
        <p className="mt-3 text-sm text-[#6a6a6a]">
          Halaman fitur untuk peran ini belum tersedia. Akun dan sesi Anda sudah aktif.
        </p>
        <SignOutButton className="mt-6 rounded-xl bg-[#2f8d51] px-5 py-3 font-semibold text-white" />
      </section>
    </main>
  );
}
