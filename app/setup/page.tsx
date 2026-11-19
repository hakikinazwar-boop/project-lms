"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

export default function SetupPage() {
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [credentials, setCredentials] = useState({ username: "", email: "", password: "" });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/setup/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          username: formData.get("username"),
          password: formData.get("password"),
          setupToken: formData.get("setupToken"),
        }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "Akun admin gagal dibuat.");
        return;
      }

      setCredentials({
        username: String(formData.get("username") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
      });
      setCreated(true);
      setMessage("Akun admin berhasil dibuat. Silakan masuk menggunakan ID/email dan kata sandi Anda.");
    } catch (error) {
      console.error("Setup admin gagal menghubungi server:", error);
      setMessage("Tidak dapat menghubungi server. Periksa koneksi dan coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf8ff] px-5 py-10">
      <section className="w-full max-w-lg rounded-2xl border border-[#e2def0] bg-white p-8 shadow-[0_15px_40px_rgba(63,39,117,0.08)] sm:p-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#493381]">
          Setup awal
        </p>
        <h1 className="mt-2 text-3xl font-bold text-[#292733]">Buat akun Admin</h1>
        <p className="mt-3 text-sm leading-6 text-[#55515d]">
          Form ini hanya dapat digunakan sekali, selama database belum memiliki akun.
          Masukkan token setup yang dibuat di konfigurasi server. ID dan kata sandi admin utama
          tidak dapat diubah, jadi pastikan kredensial yang dibuat disimpan dengan aman.
        </p>

        {created ? (
          <div className="mt-6">
            <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">
              {message}
            </p>
            <dl className="mt-5 space-y-4 rounded-xl border border-[#e2def0] bg-[#f7f5ff] p-4 text-sm">
              <div>
                <dt className="font-medium text-[#55515d]">ID Admin</dt>
                <dd className="mt-1 break-all font-semibold text-[#292733]">{credentials.username}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#55515d]">Email</dt>
                <dd className="mt-1 break-all font-semibold text-[#292733]">{credentials.email}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#55515d]">Kata sandi</dt>
                <dd className="mt-1 flex items-center justify-between gap-3">
                  <span className="break-all font-semibold text-[#292733]">
                    {showPassword ? credentials.password : "•".repeat(credentials.password.length)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"}
                    className="shrink-0 rounded-md p-2 text-[#493381] hover:bg-white"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs leading-5 text-[#6b6674]">
              Simpan kredensial ini di tempat yang aman. Kata sandi tidak dapat dilihat kembali atau diubah setelah meninggalkan halaman ini.
            </p>
            <Link
              href="/login"
              className="mt-5 inline-flex rounded-xl bg-[#493381] px-5 py-3 font-semibold text-white"
            >
              Ke halaman login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <label className="block text-sm font-medium text-[#292733]">
              Nama
              <input
                name="name"
                required
                minLength={2}
                maxLength={100}
                autoComplete="name"
                className="mt-2 h-12 w-full rounded-xl border border-[#dcd7f0] bg-[#f7f5ff] px-4 outline-none focus:border-[#6446a5]"
              />
            </label>
            <label className="block text-sm font-medium text-[#292733]">
              Admin ID (untuk login)
              <input
                name="username"
                required
                minLength={3}
                maxLength={50}
                pattern="[a-zA-Z0-9._-]+"
                autoComplete="username"
                className="mt-2 h-12 w-full rounded-xl border border-[#dcd7f0] bg-[#f7f5ff] px-4 outline-none focus:border-[#6446a5]"
              />
            </label>
            <label className="block text-sm font-medium text-[#292733]">
              Admin@gmail.com (untuk login)
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="mt-2 h-12 w-full rounded-xl border border-[#dcd7f0] bg-[#f7f5ff] px-4 outline-none focus:border-[#6446a5]"
              />
            </label>
            <label className="block text-sm font-medium text-[#292733]">
              Adminpassword (minimal 12 karakter)
              <input
                name="password"
                type="password"
                required
                minLength={12}
                autoComplete="new-password"
                className="mt-2 h-12 w-full rounded-xl border border-[#dcd7f0] bg-[#f7f5ff] px-4 outline-none focus:border-[#6446a5]"
              />
            </label>
            <label className="block text-sm font-medium text-[#292733]">
              Token setup
              <input
                name="setupToken"
                type="password"
                required
                autoComplete="off"
                className="mt-2 h-12 w-full rounded-xl border border-[#dcd7f0] bg-[#f7f5ff] px-4 outline-none focus:border-[#6446a5]"
              />
            </label>
            {message ? (
              <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {message}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-[#493381] px-5 py-3 font-semibold text-white disabled:opacity-70"
            >
              {isSubmitting ? "Membuat akun..." : "Buat akun admin"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
