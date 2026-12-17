"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, CalendarDays, FileSpreadsheet, GraduationCap, LayoutDashboard, Users } from "lucide-react";
import { SignOutButton } from "@/components/sign-out-button";

const navItems = [
  { href: "/kurikulum", label: "Dashboard", icon: LayoutDashboard },
  { href: "/kurikulum/guru", label: "Daftar Guru", icon: Users },
  { href: "/kurikulum/generate-nilai", label: "Generate Nilai", icon: FileSpreadsheet },
  { href: "/kurikulum#grades", label: "Rekap Nilai", icon: GraduationCap },
  { href: "/kurikulum#schedule", label: "Jadwal Akademik", icon: CalendarDays },
];

export function KurikulumSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 flex h-screen w-[220px] shrink-0 flex-col border-r border-[#e9e5f7] bg-white print:hidden">
      <div className="flex items-center gap-3 border-b border-[#eeeaf8] px-4 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4122bd] text-white">
          <BookOpenCheck size={21} />
        </div>
        <div>
          <div className="text-lg font-bold leading-tight text-[#281581]">Citra Negara</div>
          <div className="text-[11px] text-[#77728e]">Academic 2024/2025</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = href === "/kurikulum"
            ? pathname === href
            : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-[#4022c4] text-white shadow-[0_8px_18px_rgba(64,34,196,0.2)]"
                  : "text-[#514c65] hover:bg-[#f3f0ff]"
              }`}
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#eeeaf8] p-3">
        <SignOutButton className="w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#514c65] hover:bg-[#f3f0ff]">
          Keluar
        </SignOutButton>
      </div>
    </aside>
  );
}
