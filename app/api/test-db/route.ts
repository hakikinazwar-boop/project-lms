import {  connectToDatabase } from "@/lib/mongoodb";
import { NextResponse } from "next/server";

export async function GET() {   
    try {
        await connectToDatabase();
        return NextResponse.json({
            success: true,
             message: "MONGODB terhubung",
             });
    } catch (error) {
        console.error("Mongodb Error:", error);
        return NextResponse.json({
            success: false,
            message: "Gagal terhubung ke MONGODB"
        }, { status: 500 });
    }
}
