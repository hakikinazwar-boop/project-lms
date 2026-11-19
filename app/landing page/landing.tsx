import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Check,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const features = [
  {
    icon: BookOpen,
    title: "Kurikulum Terpadu",
    description:
      "Kurikulum yang menggabungkan standar nasional dengan metode belajar internasional untuk kesiapan global.",
  },
  {
    icon: GraduationCap,
    title: "Pengajar Berpengalaman",
    description:
      "Dididik oleh praktisi dan akademisi berpengalaman yang berdedikasi tinggi terhadap perkembangan siswa.",
  },
  {
    icon: ShieldCheck,
    title: "Fasilitas Modern",
    description:
      "Lingkungan belajar yang inspiratif didukung teknologi mutakhir untuk mendukung kreativitas siswa.",
  },
];

const programCards = [
  {
    title: "Sains & Teknologi",
    gradient: "from-[#d3e3ff] via-[#dfeafc] to-[#dfe8f6]",
  },
  {
    title: "Olahraga & Kemanpuan",
    gradient: "from-[#f0e5d1] via-[#e7e3c7] to-[#e6dccd]",
  },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-[#f3f2f8] text-[#1a1a1a]">
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="rounded-[28px] border border-[#d8d1eb] bg-[#f0eef5] px-5 py-4 shadow-[0_12px_30px_rgba(91,66,135,0.06)] sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7661b8] text-sm font-black text-white shadow-md">
                C
              </div>
              <span className="text-2xl font-black text-[#1d1d1d]">SMK Citra Negara</span>
            </div>

            <nav className="hidden items-center gap-8 text-sm font-medium text-[#2e2e2e] md:flex">
              <a href="#" className="transition hover:text-[#4d3a86]">Programs</a>
              <a href="#" className="transition hover:text-[#4d3a86]">Campus Life</a>
              <a href="#" className="transition hover:text-[#4d3a86]">Admissions</a>
              <a href="#" className="transition hover:text-[#4d3a86]">News</a>
            </nav>

            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl bg-[#5a3c9f] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_20px_rgba(90,60,159,0.25)] transition hover:bg-[#493285]"
            >
              Login
            </Link>
          </div>
        </header>

        <section className="mt-6 rounded-[32px] border border-[#d7d1eb] bg-[#f0eef7] px-6 py-8 shadow-[0_18px_35px_rgba(90,70,130,0.06)] sm:px-10 lg:px-14 lg:py-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr]">
            <div className="flex flex-col justify-center">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.22em] text-[#4d4d4d]">
                Terakreditasi A
              </p>

              <h1 className="text-4xl font-black leading-[1.05] text-[#1a1a1a] sm:text-5xl lg:text-6xl">
                Selamat Datang di
                <span className="block">SMK Citra Negara</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-8 text-[#4d4d4d] sm:text-lg">
                Lembaga pendidikan terkemuka yang berkomitmen pada keunggulan akademik dan
                pembentukan karakter demi mencetak generasi pemimpin masa depan yang
                berintegritas.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5a3c9f] px-6 py-3.5 text-base font-semibold text-white shadow-[0_10px_20px_rgba(90,60,159,0.22)] transition hover:bg-[#493285]"
                >
                  Masuk ke Halaman Login
                  <ArrowRight size={18} />
                </Link>
              </div>
            </div>

            <div className="relative flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-[#c9e8c3] blur-3xl opacity-80" />
              <div className="absolute h-[78%] w-[78%] rounded-full border-[14px] border-[#d4e9c9] bg-[#cfe6d5] opacity-90" />
              <div className="relative z-10 flex h-[360px] w-[360px] items-center justify-center rounded-full border-[18px] border-[#f2f1fb] bg-[#e3f0df] shadow-[0_24px_60px_rgba(86,99,70,0.18)] sm:h-[390px] sm:w-[390px]">
                <div className="flex h-[240px] w-[240px] items-center justify-center rounded-full border-[12px] border-[#f7e49c] bg-white shadow-lg sm:h-[270px] sm:w-[270px]">
                  <div className="flex h-[180px] w-[180px] flex-col items-center justify-center rounded-full border-[8px] border-[#efcf4b] bg-[#f6f7f0] text-center">
                    <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#2a7b3b]">
                      SMK Citra Negara
                    </div>
                    <div className="mt-2 text-[42px] font-black text-[#2a7b3b]">✦</div>
                    <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-[#2a7b3b]">
                      Sekolah
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-12 rounded-[32px] border border-[#d8d1eb] bg-[#f0eef6] px-4 py-8 shadow-[0_18px_35px_rgba(90,70,130,0.06)] sm:px-6 lg:px-10">
          <div className="mb-8 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#4c4c4c]">
              Keunggulan Kami
            </p>
            <h2 className="mt-3 text-3xl font-black text-[#1a1a1a] sm:text-4xl">
              Mengapa Memilih SMK Citra Negara?
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-[26px] border border-[#d4cee8] bg-[#f9f8fc] p-6 shadow-[0_12px_22px_rgba(95,77,153,0.06)]"
              >
                <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#e7f7e5] text-[#2d7a38]">
                  <Icon size={26} />
                </div>
                <h3 className="mb-3 text-2xl font-bold text-[#1d1d1d]">{title}</h3>
                <p className="text-base leading-7 text-[#4d4d4d]">{description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12 rounded-[32px] border border-[#d8d1eb] bg-[#f0eef6] px-4 py-8 shadow-[0_18px_35px_rgba(90,70,130,0.06)] sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="px-1 lg:pr-8">
              <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[#4c4c4c]">
                Fasilitas & Program
              </p>
              <h2 className="mt-3 text-4xl font-black leading-tight text-[#1a1a1a]">
                Program Akademik &
                <span className="block">Pengembangan Diri</span>
              </h2>

              <p className="mt-5 text-base leading-8 text-[#4d4d4d]">
                Kami menyediakan ekosistem belajar yang holistik. Dari sains, teknologi, seni,
                hingga pengembangan karakter, semua disiapkan agar setiap siswa tumbuh menjadi
                pribadi yang siap menghadapi masa depan.
              </p>

              <Link
                href="/login"
                className="mt-7 inline-flex items-center gap-2 text-base font-semibold text-[#45317d] transition hover:text-[#2d1d57]"
              >
                Lihat Semua Program
                <ArrowRight size={18} />
              </Link>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {programCards.map(({ title, gradient }) => (
                <div
                  key={title}
                  className={`group relative overflow-hidden rounded-[26px] border border-[#d4cee8] bg-gradient-to-br ${gradient} p-5 shadow-[0_16px_28px_rgba(90,70,130,0.08)]`}
                >
                  <div className="mb-16 flex h-44 items-end justify-between rounded-[18px] border border-white/50 bg-white/10 p-4 backdrop-blur-sm">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/80 text-[#3d2d72] shadow-sm">
                      <Sparkles size={24} />
                    </div>
                    <div className="rounded-full bg-[#efefef]/70 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#3d2d72]">
                      Active
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="text-lg font-bold text-[#1d1d1d]">{title}</p>
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/70 text-[#3d2d72] shadow-sm transition group-hover:translate-x-1">
                      <ArrowRight size={18} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-12 rounded-[32px] bg-[#4c3c82] px-5 py-8 text-center shadow-[0_22px_40px_rgba(76,60,130,0.3)] sm:px-8 lg:px-12">
          <div className="flex flex-col items-center justify-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-white shadow-inner">
              <Check size={28} />
            </div>
            <h3 className="text-2xl font-black text-white sm:text-3xl">
              Siap Memulai Perjalanan Akademik?
            </h3>
            <p className="max-w-3xl text-base leading-7 text-[#f0ebff]">
              Akses portal akademik untuk informasi pendidikan, jadwal, dan panduan lengkap bagi
              calon siswa, siswa, orang tua, dan guru.
            </p>
            <Link
              href="/login"
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-base font-semibold text-[#4c3c82] shadow-lg transition hover:bg-[#efeafe]"
            >
              Masuk Portal
              <ArrowRight size={18} />
            </Link>
          </div>
        </section>

        <footer className="mt-10 rounded-[28px] border border-[#d8d1eb] bg-[#f0eef6] px-5 py-8 shadow-[0_18px_35px_rgba(90,70,130,0.06)] sm:px-8 lg:px-10">
          <div className="grid gap-8 md:grid-cols-[1.2fr_0.8fr_0.8fr]">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7661b8] text-sm font-black text-white">
                  C
                </div>
                <span className="text-2xl font-black text-[#1d1d1d]">SMK Citra Negara</span>
              </div>
              <p className="mt-4 text-base text-[#4d4d4d]">
                © 2026 SMK Citra Negara. Cultivating Academic Vitality.
              </p>
            </div>

            <div>
              <h4 className="text-lg font-bold text-[#1d1d1d]">Tetuan</h4>
              <ul className="mt-3 space-y-2 text-base text-[#4d4d4d]">
                <li>Academic Portal</li>
                <li>Curriculum</li>
                <li>Extracurriculars</li>
              </ul>
            </div>

            <div>
              <h4 className="text-lg font-bold text-[#1d1d1d]">Bantuan</h4>
              <ul className="mt-3 space-y-2 text-base text-[#4d4d4d]">
                <li>Contact Us</li>
                <li>Privacy Policy</li>
              </ul>
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
