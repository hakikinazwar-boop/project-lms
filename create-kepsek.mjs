import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const MONGODB_URI = process.env.MONGODB_URI;
const account = {
  name: process.env.DEMO_PRINCIPAL_NAME || "Budi Santoso",
  username: (process.env.DEMO_PRINCIPAL_USERNAME || "kepsek.demo").toLowerCase(),
  email: (process.env.DEMO_PRINCIPAL_EMAIL || "kepsek.demo@citra.local").toLowerCase(),
  password: process.env.DEMO_PRINCIPAL_PASSWORD || "Kepsek#2026!!",
};

async function createPrincipalAccount() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI tidak ditemukan di .env.local");
  }
  if (account.password.length < 12 || Buffer.byteLength(account.password, "utf8") > 72) {
    throw new Error("Password akun Kepsek harus memiliki 12–72 byte.");
  }

  await mongoose.connect(MONGODB_URI);
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error("Database MongoDB tidak tersedia.");
  }
  const users = database.collection("users");
  const matches = await users
    .find({ $or: [{ email: account.email }, { username: account.username }] })
    .toArray();
  if (matches.length > 1) {
    throw new Error("Email dan username demo Kepsek sudah digunakan akun yang berbeda.");
  }

  const existing = matches[0];
  if (
    existing &&
    (existing.email !== account.email ||
      (existing.username && existing.username !== account.username))
  ) {
    throw new Error("Email atau username akun Kepsek sudah digunakan akun lain.");
  }
  if (existing && existing.role !== "Kepsek") {
    throw new Error("Email atau username tersebut sudah digunakan role lain.");
  }

  const now = new Date();
  const passwordHash = await bcrypt.hash(account.password, 12);
  await users.updateOne(
    existing ? { _id: existing._id } : { email: account.email },
    {
      $set: {
        name: account.name,
        username: account.username,
        email: account.email,
        passwordHash,
        role: "Kepsek",
        status: "Aktif",
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );

  console.log("Akun demo Kepsek aktif berhasil dibuat atau diperbarui:");
  console.log(`Role: Kepsek`);
  console.log(`Email: ${account.email}`);
  console.log(`Username: ${account.username}`);
  console.log(`Password: ${account.password}`);
  console.log("Gunakan kredensial demo hanya di lingkungan lokal/pengujian.");
}

createPrincipalAccount()
  .catch((error) => {
    console.error("Gagal membuat akun Kepsek:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
