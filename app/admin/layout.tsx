import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { Bell, HelpCircle, Search } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin-sidebar";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await getServerSession(authOptions);
  if (!session) {
    redirect("/login");
  }
  if (session.user.role !== "Admin") {
    redirect("/portal");
  }

  return (
      <main className="min-h-screen min-w-0 bg-[#edf1ee] text-[#1b1b1b]">
        <div className="flex min-h-screen min-w-0">
          <AdminSidebar />

          <div className="min-w-0 flex-1">
            <header className="flex items-center justify-between gap-4 border-b border-[#d7ddd8] bg-[#f4f6f3] px-5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="relative w-[min(320px,32vw)]">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
                  <input
                    type="text"
                    placeholder="Cari siswa..."
                    className="h-12 w-full rounded-full border border-[#d7ddd8] bg-[#f0f4f1] pl-11 pr-4 text-[15px] text-[#222] placeholder:text-[#6a6a6a] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d7ddd8] bg-[#f0f4f1] text-[#2a2a2a]">
                  <Bell size={18} />
                </button>
                <button className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d7ddd8] bg-[#f0f4f1] text-[#2a2a2a]">
                  <HelpCircle size={18} />
                </button>
                <div className="flex items-center gap-3 rounded-full border border-[#d7ddd8] bg-[#f0f4f1] px-2 py-1.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#dbe7de] text-xs font-bold text-[#2f8d51]">
                    {session.user.name?.slice(0, 2).toUpperCase() ?? "AD"}
                  </div>
                  <div className="pr-1 text-sm font-semibold text-[#2a2a2a]">
                    {session.user.name}
                  </div>
                </div>
              </div>
            </header>

            <div className="min-w-0 p-5 xl:p-6 2xl:p-8">{children}</div>
          </div>
        </div>
      </main>
  );
}
