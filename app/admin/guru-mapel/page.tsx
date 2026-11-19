import { Search, Plus, Pencil, Trash2, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { connectToDatabase } from "@/lib/mongoodb";
import { SubjectModel, TeachingAssignmentModel, UserModel } from "@/models";

export default async function GuruMapelPage() {
  await connectToDatabase();
  const [teachers, assignments, subjects] = await Promise.all([
    UserModel.find({ role: "Guru" })
      .select("name email nip status")
      .sort({ name: 1 })
      .lean(),
    TeachingAssignmentModel.find()
      .select("teacher subject classroom")
      .lean(),
    SubjectModel.find().select("name").lean(),
  ]);
  const subjectNames = new Map(subjects.map((item) => [item._id.toString(), item.name]));
  const subjectsByTeacher = new Map<string, Set<string>>();
  for (const assignment of assignments) {
    const teacherId = assignment.teacher.toString();
    const subjectName = subjectNames.get(assignment.subject.toString());
    if (!subjectName) continue;
    const teacherSubjects = subjectsByTeacher.get(teacherId) ?? new Set<string>();
    teacherSubjects.add(subjectName);
    subjectsByTeacher.set(teacherId, teacherSubjects);
  }

  const demoPasswords = new Map([
    [process.env.DEMO_TEACHER_1_EMAIL || "siti.aminah.guru.demo@gmail.com", process.env.DEMO_TEACHER_1_PASSWORD || "SitiGuru#2026!"],
    [process.env.DEMO_TEACHER_2_EMAIL || "budi.santoso.guru.demo@gmail.com", process.env.DEMO_TEACHER_2_PASSWORD || "BudiGuru#2026!"],
  ]);

  const guruList = teachers.map((teacher) => {
    const initials = teacher.name
      .split(" ")
      .map((word: string) => word[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    return {
      name: teacher.name,
      nip: teacher.nip ?? "-",
      gmail: teacher.email,
      password: demoPasswords.get(teacher.email) ?? "Dikelola admin",
      mapel: [...(subjectsByTeacher.get(teacher._id.toString()) ?? [])],
      status: teacher.status,
      statusColor: teacher.status === "Aktif"
        ? "bg-[#dff7e8] text-[#2d8a4f]"
        : "bg-[#fff3c9] text-[#8a6400]",
      avatar: initials,
      avatarColor: "bg-[#dff7e8] text-[#2d8a4f]",
    };
  });

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[18px] font-medium text-[#4d4d4d]">Academic Portal</div>
          <h1 className="mt-3 text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px] 2xl:text-[52px]">Guru &amp; Mata Pelajaran</h1>
        </div>

        <div className="flex gap-3">
          <button className="rounded-xl bg-[#2f8d51] px-5 py-3 text-base font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
            + Tambah Mapel
          </button>
          <button className="rounded-xl bg-[#2f8d51] px-5 py-3 text-base font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
            + Tambah Guru
          </button>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between gap-4">
        <div className="flex gap-4 text-[18px] font-semibold text-[#4d4d4d]">
          <button className="border-b-2 border-[#2f8d51] pb-2 text-[#1b1b1b]">Daftar Guru</button>
          <button className="pb-2">Daftar Mapel</button>
        </div>

        <div className="relative w-[340px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={18} />
          <input
            type="text"
            placeholder="Cari guru..."
            className="h-[52px] w-full rounded-full border border-[#d7ddd8] bg-[#f0f4f1] pl-11 pr-4 text-base text-[#222] placeholder:text-[#6a6a6a] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-8 grid gap-5 2xl:grid-cols-2">
        {guruList.map((guru) => (
          <div key={guru.name} className="rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${guru.avatarColor}`}>
                  {guru.avatar}
                </div>
                <div>
                  <div className="text-[28px] font-black text-[#1b1b1b]">{guru.name}</div>
                  <div className="mt-1 text-[16px] text-[#4d4d4d]">{guru.nip}</div>
                  <div className="mt-2 break-all text-sm text-[#4d4d4d]">Gmail: {guru.gmail}</div>
                  <div className="mt-1 break-all text-sm text-[#4d4d4d]">
                    Kata sandi sementara: <span className="font-semibold">{guru.password}</span>
                  </div>
                </div>
              </div>

              <button className="flex h-10 w-10 items-center justify-center rounded-md border border-[#d7ddd8] bg-[#f0f4f1] text-[#2a2a2a]">
                <Pencil size={18} />
              </button>
            </div>

            <div className="mt-6">
              <div className="text-[14px] font-bold uppercase tracking-[0.18em] text-[#5c5c5c]">Mata Pelajaran Diampu</div>
              <div className="mt-3 flex flex-wrap gap-2">
                {guru.mapel.map((item) => (
                  <span key={item} className="rounded-full bg-[#edf2fb] px-3 py-1.5 text-sm font-medium text-[#1b1b1b]">
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <div className={`rounded-full px-3 py-1.5 text-sm font-semibold ${guru.statusColor}`}>
                {guru.status}
              </div>
              <button className="inline-flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-2 text-sm font-semibold text-[#2a2a2a]">
                Lihat Profil
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 rounded-[24px] border border-[#d7ddd8] bg-white p-5 shadow-[0_10px_20px_rgba(33,43,38,0.04)]">
        <div className="flex items-center justify-between">
          <div className="text-[28px] font-black text-[#1b1b1b]">Ikhtisar Cepat Mapel</div>
          <button className="flex items-center gap-2 rounded-xl border border-[#d7ddd8] bg-[#f0f4f1] px-4 py-2 text-base font-semibold text-[#2a2a2a]">
            <Plus size={18} />
            Tambah Mapel
          </button>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { name: "Mapel STEM", value: 12 },
            { name: "Ilmu Sosial", value: 8 },
            { name: "Bahasa", value: 10 },
            { name: "Seni Budaya", value: 4 },
          ].map((item) => (
            <div key={item.name} className="rounded-[18px] border border-[#d7ddd8] bg-[#f5f8f7] p-4">
              <div className="flex items-center justify-between">
                <div className="text-[18px] font-semibold text-[#1b1b1b]">{item.name}</div>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e3f4ea] text-[#2d8a4f]">
                  <ArrowRight size={16} />
                </div>
              </div>
              <div className="mt-4 text-[34px] font-black leading-none text-[#1b1b1b]">{item.value}</div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
