"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  BookOpenText,
  FileText,
  GraduationCap,
  LayoutGrid,
  Settings,
  Users,
} from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

const navItems = [
  { href: "/admin", label: "Dashboard", icon: LayoutGrid },
  { href: "/admin/materi", label: "Materi", icon: BookOpen },
  { href: "/admin/pengguna", label: "Pengguna", icon: Users },
  { href: "/admin/kelas-siswa", label: "Kelas & Siswa", icon: Users },
  { href: "/admin/guru-mapel", label: "Guru & Mata Pelajaran", icon: BookOpenText },
  { href: "/admin/monitoring", label: "Monitoring Aktivitas", icon: Activity },
  { href: "/admin/laporan", label: "Laporan", icon: FileText },
  { href: "/admin/tugas", label: "Tugas", icon: BookOpen },
  { href: "/admin/nilai", label: "Nilai", icon: GraduationCap },
  { href: "/admin/jadwal", label: "Jadwal", icon: FileText },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-[240px] shrink-0 flex-col border-r border-[#d7ddd8] bg-[#f4f6f3]">
      <div className="flex shrink-0 items-center gap-3 border-b border-[#d7ddd8] px-4 py-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#2d8a4f] text-sm font-black text-white shadow-md">
          SM
        </div>
        <div>
          <div className="text-[24px] font-black leading-none text-[#1d1d1d]">
            SMK Citra
          </div>
          <div className="text-[24px] font-black leading-none text-[#1d1d1d]">
            Negara
          </div>
          <div className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#4c4c4c]">
            Portal Admin
          </div>
        </div>
      </div>

      <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = href === "/admin" ? pathname === href : pathname.startsWith(href);

          return (
            <Link
              key={href}
              href={href}
              aria-current={isActive ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition ${
                isActive
                  ? "bg-[#2f8d51] text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]"
                  : "text-[#2a2a2a] hover:bg-[#e8ece8]"
              }`}
            >
              <div className="flex h-8 w-8 items-center justify-center">
                <Icon size={20} />
              </div>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-[#d7ddd8] px-3 py-3">
        <Link
          href="/admin/pengaturan"
          className={`mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium transition ${
            pathname.startsWith("/admin/pengaturan")
              ? "bg-[#2f8d51] text-white"
              : "text-[#2a2a2a] hover:bg-[#e8ece8]"
          }`}
        >
          <div className="flex h-8 w-8 items-center justify-center">
            <Settings size={20} />
          </div>
          <span>Pengaturan</span>
        </Link>
        <SignOutButton className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-base font-medium text-[#d34f4f] transition hover:bg-[#f2e2e2]" />
      </div>
    </aside>
  );
}
