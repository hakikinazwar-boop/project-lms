import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { getPrincipalMonitoringData } from "@/lib/principal-monitoring";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kepsek") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  try {
    return NextResponse.json(await getPrincipalMonitoringData(), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Kepsek gagal memuat monitoring aktivitas:", error);
    return NextResponse.json(
      { message: "Monitoring aktivitas gagal dimuat." },
      { status: 500 },
    );
  }
}
