"use client";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { UserRole } from "@/models";
import {
  GraduationCap,
  UserRound,
  ShieldCheck,
  BookOpen,
  KeyRound,
  IdCard,
  Eye,
  EyeOff,
  ArrowRight,
  CircleHelp,
} from "lucide-react";

const roles = [
  {
    name: "Siswa",
    icon: GraduationCap,
  },
  {
    name: "Guru",
    icon: UserRound,
  },
  {
    name: "Admin",
    icon: ShieldCheck,
  },
  {
    name: "Kepsek",
    icon: ShieldCheck,
  },
  {
    name: "Kurikulum",
    icon: BookOpen,
  },
] as const satisfies readonly { name: UserRole; icon: typeof GraduationCap }[];

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>("Siswa");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const result = await signIn("credentials", {
        identifier,
        password,
        role,
        redirect: false,
      });

      if (!result || result.error) {
        setErrorMessage("ID, kata sandi, atau peran tidak sesuai.");
        return;
      }

      router.replace(
        role === "Admin"
          ? "/admin"
          : role === "Guru"
            ? "/guru"
            : role === "Kurikulum"
              ? "/kurikulum"
              : role === "Siswa"
                ? "/siswa"
                : role === "Kepsek"
                  ? "/kepsek"
                : "/portal",
      );
      router.refresh();
    } catch (error) {
      console.error("Login gagal menghubungi server:", error);
      setErrorMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const forgotPassword = () => {
    alert("Fitur lupa kata sandi ditekan.");
  };

  const support = () => {
    alert("Silakan hubungi IT Support sekolah.");
  };

  return (
    <main className="min-h-screen bg-[#faf8ff] lg:flex">

      {/* ================= BAGIAN KIRI ================= */}

      <section className="relative hidden min-h-screen overflow-hidden lg:flex lg:w-[42%]">

        {/* Background tanpa gambar */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#30486f] via-[#3b326d] to-[#29165d]" />

        {/* Efek lingkaran */}
        <div className="absolute -left-32 -top-32 h-[500px] w-[500px] rounded-full bg-green-400/10 blur-3xl" />

        <div className="absolute -bottom-32 -right-32 h-[600px] w-[600px] rounded-full bg-purple-900/40 blur-3xl" />

        {/* Isi kiri */}
        <div className="relative z-10 flex w-full flex-col p-12">

          {/* Logo CSS */}
          <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-yellow-300 bg-white shadow-xl">
            <div className="text-center">
              <div className="text-[9px] font-bold text-green-700">
                SMK
              </div>

              <div className="text-2xl">
                🎓
              </div>

              <div className="text-[7px] font-bold text-green-700">
                CITRA NEGARA
              </div>
            </div>
          </div>

          {/* Badge */}
          <div className="mt-10 flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 backdrop-blur-md">

            <span className="h-2 w-2 rounded-full bg-[#9cff3b]" />

            <span className="text-sm font-medium text-white">
              PORTAL AKADEMIK RESMI
            </span>

          </div>


          {/* Tulisan bawah */}
          <div className="mt-auto pb-8">

            <h1 className="text-4xl font-semibold leading-tight text-white">

              Membangun

              <br />

              <span className="text-[#a9ff3d]">
                Masa Depan
              </span>

              <br />

              Berintegritas

            </h1>


            <p className="mt-7 text-base leading-7 text-white/90">

              Sistem informasi terpadu SMK Citra Negara Depok.
              <br />

              Akses layanan akademik dengan aman dan mudah.

            </p>

          </div>

        </div>

      </section>


      {/* ================= BAGIAN KANAN ================= */}

      <section className="flex min-h-screen w-full items-center justify-center px-5 py-10 sm:px-8 lg:w-[58%] lg:px-16">

        <div className="w-full max-w-[610px]">

          {/* Header */}

          <div className="mb-8">

            <p className="text-lg font-medium text-[#493381]">
              Selamat Datang Kembali
            </p>

            <h2 className="mt-1 text-base text-gray-700">
              Silakan pilih peran dan masukkan kredensial Anda.
            </h2>

          </div>


          {/* ================= PILIH ROLE ================= */}

          <div className="mb-12 grid grid-cols-5 gap-3">

            {roles.map((item) => {

              const Icon = item.icon;

              const active = role === item.name;

              return (

                <button
                  key={item.name}
                  type="button"
                  onClick={() => setRole(item.name)}
                  className={`
                    flex min-h-[96px]
                    flex-col items-center justify-center
                    gap-2 rounded-xl border
                    transition-all duration-200

                    ${
                      active
                        ? "border-[#8cff32] bg-white shadow-md"
                        : "border-[#c9c5d0] bg-white hover:border-[#60419a]"
                    }
                  `}
                >

                  <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eeebff]">

                    <Icon
                      size={22}
                      className="text-[#4b4b55]"
                    />

                  </div>

                  <span className="text-sm font-medium text-[#292733]">
                    {item.name}
                  </span>

                </button>

              );

            })}

          </div>


          {/* ================= CARD LOGIN ================= */}

          <div className="rounded-2xl border border-[#e2def0] bg-white p-8 shadow-[0_15px_40px_rgba(63,39,117,0.08)] sm:p-12">

            <form onSubmit={handleLogin}>

              {/* USERNAME */}

              <div className="mb-8">

                <label
                  htmlFor="username"
                  className="mb-3 block text-base font-medium text-[#292733]"
                >
                  ID Pengguna / Email
                </label>

                <div className="relative">

                  <IdCard
                    size={21}
                    className="absolute left-5 top-1/2 -translate-y-1/2 text-[#c4c0cd]"
                  />

                  <input
                    id="username"
                    type="text"
                    autoComplete="username"
                    placeholder="Masukkan ID atau Email Anda"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    className="
                      h-[76px] w-full rounded-xl
                      border border-[#dcd7f0]
                      bg-[#f7f5ff]
                      pl-16 pr-5
                      outline-none
                      transition

                      placeholder:text-[#9693a1]

                      focus:border-[#6446a5]
                      focus:ring-4
                      focus:ring-[#6848aa]/10
                    "
                    required
                  />

                </div>

              </div>


              {/* PASSWORD */}

              <div className="mb-7">

                <label
                  htmlFor="password"
                  className="mb-3 block text-base font-medium text-[#292733]"
                >
                  Kata Sandi
                </label>

                <div className="relative">

                  <KeyRound
                    size={21}
                    className="absolute left-5 top-1/2 -translate-y-1/2 text-[#c4c0cd]"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="
                      h-[76px] w-full rounded-xl
                      border border-[#dcd7f0]
                      bg-[#f7f5ff]
                      pl-16 pr-14
                      outline-none
                      transition

                      placeholder:text-[#9693a1]

                      focus:border-[#6446a5]
                      focus:ring-4
                      focus:ring-[#6848aa]/10
                    "
                    required
                  />

                  {/* SHOW PASSWORD */}

                  <button
                    type="button"
                    onClick={() =>
                      setShowPassword(!showPassword)
                    }
                    className="
                      absolute right-5 top-1/2
                      -translate-y-1/2
                      text-[#aaa6b5]
                      hover:text-[#55408a]
                    "
                  >

                    {showPassword ? (
                      <EyeOff size={21} />
                    ) : (
                      <Eye size={21} />
                    )}

                  </button>

                </div>

              </div>


              {/* REMEMBER + FORGOT */}

              <div className="mb-8 flex items-center justify-between">

                <label className="flex cursor-pointer items-center gap-3">

                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) =>
                      setRemember(e.target.checked)
                    }
                    className="h-5 w-5 accent-[#54398d]"
                  />

                  <span className="text-sm text-[#55515d]">
                    Ingat Saya
                  </span>

                </label>


                <button
                  type="button"
                  onClick={forgotPassword}
                  className="
                    text-sm font-semibold
                    text-[#493080]
                    hover:underline
                  "
                >
                  Lupa Kata Sandi?
                </button>

              </div>


              {/* LOGIN */}

              {errorMessage ? (
                <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {errorMessage}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="
                  flex h-[76px] w-full
                  items-center justify-center
                  gap-3 rounded-xl

                  bg-gradient-to-r
                  from-[#40247d]
                  to-[#59419a]

                  text-base font-medium
                  text-white

                  shadow-lg
                  shadow-[#4d358c]/20

                  transition-all

                  hover:scale-[1.01]
                  hover:shadow-xl

                  active:scale-[0.99]
                  disabled:cursor-not-allowed disabled:opacity-70
                "
              >

                <span>
                  {isSubmitting ? "Memeriksa..." : "Masuk Portal"}
                </span>

                <ArrowRight size={22} />

              </button>

            </form>

          </div>


          {/* ================= SUPPORT ================= */}

          <div className="mt-8 flex items-center justify-center gap-1.5 text-sm text-[#66636d]">

            <CircleHelp size={15} />

            <span>
              Kendala akses?
            </span>

            <button
              type="button"
              onClick={support}
              className="
                font-semibold
                text-[#44317e]
                hover:underline
              "
            >
              Hubungi IT Support
            </button>

          </div>

        </div>

      </section>

    </main>
  );
}