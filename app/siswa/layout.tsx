import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Bell, GraduationCap } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { StudentNavigation } from "@/components/siswa/student-navigation";
import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }
  if (session.user.role !== "Siswa") {
    redirect(
      session.user.role === "Admin"
        ? "/admin"
        : session.user.role === "Guru"
          ? "/guru"
          : session.user.role === "Kurikulum"
            ? "/kurikulum"
            : "/portal",
    );
  }

  const initials = session.user.name?.slice(0, 2).toUpperCase() ?? "SI";

  return (
    <main className="min-h-screen min-w-0 bg-[#f7f8ff] text-[#172a39]">
      <div className="flex min-h-screen min-w-0">
        <aside className="hidden w-56 shrink-0 flex-col border-r border-[#e7eaf1] bg-white p-4 print:hidden lg:flex">
          <Link href="/siswa" className="mb-8 flex items-center gap-2 px-2">
            <GraduationCap className="text-[#08745a]" size={27} />
            <span className="font-bold leading-tight text-[#183d36]">
              CitraLearn
              <span className="block text-[10px] font-medium tracking-wide text-[#718078]">LMS VOKASI</span>
            </span>
          </Link>
          <StudentNavigation />
          <div className="mt-auto">
            <div className="mb-3 rounded-xl bg-[#f1f3ff] p-3 text-xs">
              <p className="font-semibold text-[#2c3b48]">{session.user.name}</p>
              <p className="mt-1 text-[#697581]">Akun Siswa</p>
            </div>
            <SignOutButton className="w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50">
              Keluar
            </SignOutButton>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex min-h-[62px] items-center justify-between gap-3 border-b border-[#e9eaf0] bg-white px-4 print:hidden sm:px-6">
            <Link href="/siswa" className="flex items-center gap-2 font-bold text-[#183d36] lg:hidden">
              <GraduationCap size={23} className="text-[#08745a]" />
              CitraLearn
            </Link>
            <div className="hidden rounded-full bg-[#f1f2ff] px-4 py-2 text-xs font-semibold text-[#4c4a71] sm:block">
              Portal Akademik Siswa
            </div>
            <div className="flex items-center gap-3">
              <Bell size={17} className="text-[#697581]" aria-hidden="true" />
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-[#28333e]">{session.user.name}</p>
                <p className="text-[11px] text-[#77818a]">Siswa</p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#075640] text-xs font-bold text-white">
                {initials}
              </div>
            </div>
          </header>
          <div className="border-b border-[#e9eaf0] bg-white">
            <StudentNavigation mobile />
          </div>
          <div className="min-w-0 p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
