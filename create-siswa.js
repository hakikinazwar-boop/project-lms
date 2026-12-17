const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

require("dotenv").config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;
const account = {
  name: process.env.DEMO_STUDENT_NAME || "Ahmad Fakhri",
  email: (process.env.DEMO_STUDENT_EMAIL || "siswa.demo@citra.local").toLowerCase(),
  nisn: process.env.DEMO_STUDENT_NISN || "222310892",
  password: process.env.DEMO_STUDENT_PASSWORD || "Siswa#2026!!",
};
const classroomId = process.env.DEMO_STUDENT_CLASSROOM?.trim();

async function createStudentAccount() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI tidak ditemukan di .env.local");
  }
  if (account.password.length < 12 || Buffer.byteLength(account.password, "utf8") > 72) {
    throw new Error("Password akun Siswa harus memiliki 12–72 byte.");
  }
  if (classroomId && !/^[\da-f]{24}$/i.test(classroomId)) {
    throw new Error("DEMO_STUDENT_CLASSROOM harus berisi ID kelas MongoDB yang valid.");
  }

  await mongoose.connect(MONGODB_URI);
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error("Database MongoDB tidak tersedia.");
  }
  const users = database.collection("users");

  const matches = await users
    .find({ $or: [{ email: account.email }, { nisn: account.nisn }] })
    .toArray();
  if (matches.length > 1) {
    throw new Error("Email dan NISN demo Siswa sudah digunakan oleh akun yang berbeda.");
  }
  const existing = matches[0];
  if (existing && existing.role !== "Siswa") {
    throw new Error("Email atau NISN tersebut sudah digunakan role lain.");
  }
  if (
    existing &&
    (existing.email !== account.email || existing.nisn !== account.nisn)
  ) {
    throw new Error("Email dan NISN akun yang sudah ada tidak cocok dengan konfigurasi demo.");
  }

  let classroom;
  if (classroomId) {
    classroom = await database
      .collection("classrooms")
      .findOne({ _id: new mongoose.Types.ObjectId(classroomId), status: "Aktif" });
    if (!classroom) {
      throw new Error("Kelas demo tidak ditemukan atau tidak aktif.");
    }
  }

  const now = new Date();
  const userData = {
    name: account.name,
    email: account.email,
    nisn: account.nisn,
    passwordHash: await bcrypt.hash(account.password, 12),
    role: "Siswa",
    status: "Aktif",
    updatedAt: now,
  };
  if (classroom) {
    userData.classroom = classroom._id;
  }

  await users.updateOne(
    { email: account.email },
    {
      $set: userData,
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  console.log("Akun demo Siswa aktif berhasil dibuat atau diperbarui:");
  console.log(`Role: Siswa`);
  console.log(`Email: ${account.email}`);
  console.log(`NISN: ${account.nisn}`);
  console.log(`Password: ${account.password}`);
  console.log(`Kelas: ${classroom?.name ?? "Belum ditempatkan"}`);
  console.log("Gunakan password demo hanya di lingkungan lokal/pengujian.");
}

createStudentAccount()
  .catch((error) => {
    console.error("Gagal membuat akun Siswa:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
