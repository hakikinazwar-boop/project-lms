"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Archive,
  GraduationCap,
  LayoutDashboard,
  Trophy,
  Users,
} from "lucide-react";

const navigation = [
  { href: "/kepsek", label: "Dashboard", icon: LayoutDashboard },
  { href: "/kepsek/laporan-guru", label: "Laporan Guru", icon: Users },
  { href: "/kepsek/laporan-siswa", label: "Laporan Siswa", icon: GraduationCap },
  { href: "/kepsek#prestasi", label: "Prestasi", icon: Trophy },
  { href: "/kepsek/monitoring", label: "Monitoring", icon: Activity },
  { href: "/kepsek#arsip", label: "Arsip Digital", icon: Archive },
];

export function PrincipalNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const className = mobile
    ? "flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-medium"
    : "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium";

  return (
    <nav
      aria-label={mobile ? "Navigasi Kepsek seluler" : "Navigasi Kepsek"}
      className={mobile ? "flex gap-2 overflow-x-auto" : "flex-1 space-y-1 px-3 py-5"}
    >
      {navigation.map(({ href, label, icon: Icon }) => {
        const path = href.split("#")[0];
        const active = path === pathname && (href === path || path !== "/kepsek");
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`${className} ${
              active
                ? "bg-[#4b9f2d] text-white"
                : mobile
                  ? "bg-[#f2f6f1] text-[#4c5c50] hover:bg-[#eff6ed]"
                  : "text-[#515d53] hover:bg-[#eff6ed] hover:text-[#388a27]"
            }`}
          >
            <Icon size={17} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
