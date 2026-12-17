import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Bell, CircleHelp, Search } from "lucide-react";
import { KurikulumSidebar } from "@/components/kurikulum-sidebar";
import { authOptions } from "@/lib/auth";

export default async function KurikulumLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }
  if (session.user.role !== "Kurikulum") {
    redirect(
      session.user.role === "Admin"
        ? "/admin"
        : session.user.role === "Guru"
          ? "/guru"
          : "/portal",
    );
  }

  return (
    <main className="min-h-screen min-w-0 bg-[#f7f8ff] text-[#1b1740]">
      <div className="flex min-h-screen min-w-0">
        <KurikulumSidebar />
        <div className="min-w-0 flex-1">
          <header className="flex items-center justify-between gap-4 border-b border-[#e9e5f7] bg-white px-5 py-3 print:hidden">
            <div className="relative w-[min(320px,40vw)]">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#79748d]" size={17} />
              <input
                type="search"
                aria-label="Cari aktivitas"
                placeholder="Cari aktivitas..."
                className="h-10 w-full rounded-full bg-[#f1f2ff] pl-10 pr-4 text-sm text-[#282344] placeholder:text-[#858198]"
              />
            </div>
            <div className="flex items-center gap-3">
              <button aria-label="Notifikasi" className="rounded-full p-2 text-[#5b5670] hover:bg-[#f3f0ff]">
                <Bell size={18} />
              </button>
              <button aria-label="Bantuan" className="rounded-full p-2 text-[#5b5670] hover:bg-[#f3f0ff]">
                <CircleHelp size={18} />
              </button>
              <div className="hidden text-right sm:block">
                <div className="text-xs font-semibold text-[#282344]">{session.user.name}</div>
                <div className="text-[11px] text-[#79748d]">Kurikulum</div>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8e1ff] text-sm font-bold text-[#4022c4]">
                {session.user.name?.slice(0, 2).toUpperCase() ?? "KU"}
              </div>
            </div>
          </header>
          <div className="min-w-0 p-4 sm:p-6">{children}</div>
        </div>
      </div>
    </main>
  );
}
