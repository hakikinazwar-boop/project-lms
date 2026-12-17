"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  Trophy,
} from "lucide-react";

const navigation = [
  { href: "/siswa", label: "Dashboard", icon: LayoutDashboard },
  { href: "/siswa/materi", label: "Materi Belajar", icon: BookOpen },
  { href: "/siswa/tugas", label: "Tugas & Praktik", icon: ClipboardList },
  { href: "/siswa/asesmen", label: "Kuis & Ujian", icon: ClipboardCheck },
  { href: "/siswa/jadwal", label: "Jadwal Pelajaran", icon: CalendarDays },
  { href: "/siswa/nilai", label: "Transkrip Nilai", icon: Trophy },
];

export function StudentNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigasi siswa"
      className={mobile ? "flex gap-2 overflow-x-auto px-4 py-2 lg:hidden" : "space-y-1"}
    >
      {navigation.map(({ href, label, icon: Icon }) => {
        const path = href.split("#")[0];
        const active = pathname === path && !href.includes("#");
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={
              mobile
                ? `shrink-0 rounded-full px-3 py-2 text-xs font-medium ${
                    active
                      ? "bg-[#075640] text-white"
                      : "bg-[#f2f5f3] text-[#315145]"
                  }`
                : `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#075640] text-white"
                      : "text-[#35433f] hover:bg-[#eff7f3] hover:text-[#075640]"
                  }`
            }
          >
            {!mobile ? <Icon size={17} /> : null}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
