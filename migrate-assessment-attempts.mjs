import mongoose from "mongoose";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

async function migrateAssessmentAttempts() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI tidak ditemukan di .env.local.");
  }

  await mongoose.connect(uri);
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error("Database MongoDB tidak tersedia.");
  }

  const assessments = database.collection("onlineassessments");
  await assessments.updateMany(
    { questions: { $elemMatch: { type: { $exists: false } } } },
    { $set: { "questions.$[question].type": "Pilihan Ganda" } },
    { arrayFilters: [{ "question.type": { $exists: false } }] },
  );

  const attempts = database.collection("onlineassessmentattempts");
  await attempts.updateMany(
    { $or: [{ attemptNumber: { $exists: false } }, { attemptNumber: null }] },
    { $set: { attemptNumber: 1 } },
  );

  let indexes = await attempts.listIndexes().toArray();
  const hasAttemptIndex = indexes.some((index) => {
    const keys = Object.keys(index.key ?? {}).sort();
    return (
      index.unique &&
      keys.length === 3 &&
      keys[0] === "assessment" &&
      keys[1] === "attemptNumber" &&
      keys[2] === "student"
    );
  });
  if (!hasAttemptIndex) {
    await attempts.createIndex(
      { assessment: 1, student: 1, attemptNumber: 1 },
      { unique: true },
    );
  }

  for (const index of indexes) {
    const keys = Object.keys(index.key ?? {}).sort();
    if (
      index.unique &&
      keys.length === 2 &&
      keys[0] === "assessment" &&
      keys[1] === "student"
    ) {
      await attempts.dropIndex(index.name);
    }
  }

  indexes = await attempts.listIndexes().toArray();
  const oldUniqueIndexRemains = indexes.some((index) => {
    const keys = Object.keys(index.key ?? {}).sort();
    return (
      index.unique &&
      keys.length === 2 &&
      keys[0] === "assessment" &&
      keys[1] === "student"
    );
  });
  if (oldUniqueIndexRemains) {
    throw new Error("Indeks unik percobaan lama masih ada setelah migrasi.");
  }

  console.log("Migrasi asesmen selesai: tipe soal lama ditandai pilihan ganda dan percobaan ulang diaktifkan.");
}

migrateAssessmentAttempts()
  .catch((error) => {
    console.error("Migrasi asesmen gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
