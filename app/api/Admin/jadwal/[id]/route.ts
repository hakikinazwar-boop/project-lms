import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { ScheduleModel } from "@/models";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Admin") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }

  const { id } = await params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "ID jadwal tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const schedule = await ScheduleModel.findByIdAndDelete(id);
    if (!schedule) {
      return NextResponse.json({ message: "Jadwal tidak ditemukan." }, { status: 404 });
    }

    return NextResponse.json({ message: "Jadwal berhasil dihapus." });
  } catch (error) {
    console.error("Gagal menghapus jadwal:", error);
    return NextResponse.json({ message: "Gagal menghapus jadwal." }, { status: 500 });
  }
}
