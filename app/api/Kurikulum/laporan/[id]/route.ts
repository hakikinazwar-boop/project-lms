import { getServerSession } from "next-auth";
import { Types } from "mongoose";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongoodb";
import { CurriculumReportModel } from "@/models";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  if (!/^[\da-f]{24}$/i.test(session.user.id)) {
    return NextResponse.json({ message: "Akun Kurikulum tidak valid." }, { status: 401 });
  }
  const { id } = await context.params;
  if (!/^[\da-f]{24}$/i.test(id)) {
    return NextResponse.json({ message: "Laporan tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const report = await CurriculumReportModel.findOne({
      _id: id,
      createdBy: session.user.id,
    })
      .select("+content")
      .lean();
    if (!report) {
      return NextResponse.json({ message: "Laporan tidak ditemukan." }, { status: 404 });
    }
    return new Response(report.content, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${report._id.toString()}.csv"`,
      },
    });
  } catch (error) {
    console.error("Kurikulum gagal mengunduh laporan:", error);
    return NextResponse.json({ message: "Laporan gagal diunduh." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "Kurikulum") {
    return NextResponse.json({ message: "Akses ditolak." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.json({ message: "Laporan tidak valid." }, { status: 400 });
  }

  try {
    await connectToDatabase();
    const report = await CurriculumReportModel.findOneAndDelete({
      _id: id,
      createdBy: session.user.id,
    })
      .select("_id")
      .lean();
    if (!report) {
      return NextResponse.json({ message: "Laporan tidak ditemukan pada akun Anda." }, { status: 404 });
    }
    return NextResponse.json({ message: "Arsip laporan berhasil dihapus." });
  } catch (error) {
    console.error("Kurikulum gagal menghapus arsip laporan:", error);
    return NextResponse.json({ message: "Arsip laporan gagal dihapus." }, { status: 500 });
  }
}
