import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  FileText,
  Search,
  ShieldCheck,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";
import { PrincipalNavigation } from "@/components/kepsek/principal-navigation";
import { authOptions } from "@/lib/auth";
import { getServerSession } from "next-auth";

export default async function PrincipalLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login");
  if (session.user.role !== "Kepsek") {
    redirect(
      session.user.role === "Admin"
        ? "/admin"
        : session.user.role === "Guru"
          ? "/guru"
          : session.user.role === "Kurikulum"
            ? "/kurikulum"
            : session.user.role === "Siswa"
              ? "/siswa"
              : "/portal",
    );
  }

  const initials = session.user.name?.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() ?? "KS";

  return (
    <main className="min-h-screen min-w-0 bg-[#f7f9f7] text-[#202923] print:bg-white">
      <div className="flex min-h-screen min-w-0">
        <aside className="sticky top-0 hidden h-screen w-[218px] shrink-0 flex-col border-r border-[#e1e8e1] bg-white lg:flex print:hidden">
          <Link href="/kepsek" className="flex items-center gap-3 border-b border-[#e8eee8] px-5 py-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#edf6e9] text-[#438e2c]">
              <ShieldCheck size={23} />
            </span>
            <span className="font-bold leading-tight text-[#278438]">
              SMK Citra Negara
              <span className="mt-1 block text-[10px] font-medium text-[#748076]">Portal Kepsek</span>
            </span>
          </Link>
          <PrincipalNavigation />
          <div className="border-t border-[#e8eee8] p-3">
            <SignOutButton className="w-full rounded-xl px-3 py-3 text-left text-sm font-semibold text-[#d64b4b] hover:bg-red-50" />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex min-h-[62px] items-center justify-between gap-4 border-b border-[#e1e8e1] bg-white px-4 sm:px-7 print:hidden">
            <Link href="/kepsek" className="flex items-center gap-2 font-semibold text-[#388a27] lg:hidden">
              <ShieldCheck size={21} /> Portal Kepsek
            </Link>
            <div className="relative hidden w-[min(280px,35vw)] sm:block">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7b867d]" />
              <span className="sr-only">Pencarian laporan tersedia pada dashboard</span>
              <div className="h-10 rounded-full border border-[#e1e8e1] bg-[#fbfcfb] pl-9 pr-4 text-xs leading-10 text-[#929a94]">
                Pantau data sekolah
              </div>
            </div>
            <div className="flex items-center gap-3">
              <FileText size={17} className="hidden text-[#7b867d] sm:block" />
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold">{session.user.name}</p>
                <p className="text-[10px] text-[#7b867d]">Kepala Sekolah</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eaf5e6] text-xs font-bold text-[#3d8d27]">
                {initials}
              </span>
            </div>
          </header>
          <div className="border-b border-[#e1e8e1] bg-white px-3 py-2 lg:hidden print:hidden">
            <PrincipalNavigation mobile />
          </div>
          <div className="min-w-0 p-4 sm:p-7">{children}</div>
        </div>
      </div>
    </main>
  );
}
