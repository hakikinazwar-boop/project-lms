"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Search, Trash2, Users, X } from "lucide-react";

type UserRole = "Siswa" | "Guru" | "Admin" | "Kepsek" | "Kurikulum";
type RecordStatus = "Aktif" | "Tidak Aktif";

type Account = {
  _id: string;
  name: string;
  email: string;
  username?: string;
  role: UserRole;
  status: RecordStatus;
  nisn?: string;
  nip?: string;
  classroom?: string;
  isProtected?: boolean;
};

type Classroom = {
  id: string;
  name: string;
  academicYear: string;
  status: RecordStatus;
};

type AccountForm = {
  name: string;
  email: string;
  username: string;
  password: string;
  role: UserRole;
  nisn: string;
  nip: string;
  classroomId: string;
  status: RecordStatus;
};

const roles: UserRole[] = ["Siswa", "Guru", "Admin", "Kepsek", "Kurikulum"];
const emptyForm: AccountForm = {
  name: "",
  email: "",
  username: "",
  password: "",
  role: "Siswa",
  nisn: "",
  nip: "",
  classroomId: "",
  status: "Aktif",
};

export function UserManagement() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("Semua Role");
  const [statusFilter, setStatusFilter] = useState("Semua Status");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountForm>(emptyForm);

  async function loadData() {
    const response = await fetch("/api/Admin/users");
    const result = await response.json() as {
      users?: Account[];
      classrooms?: Classroom[];
      message?: string;
    };
    if (!response.ok || !result.users || !result.classrooms) {
      throw new Error(result.message ?? "Data akun gagal dimuat.");
    }
    setAccounts(result.users);
    setClassrooms(result.classrooms);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/Admin/users")
      .then(async (response) => {
        const result = await response.json() as {
          users?: Account[];
          classrooms?: Classroom[];
          message?: string;
        };
        if (!response.ok || !result.users || !result.classrooms) {
          throw new Error(result.message ?? "Data akun gagal dimuat.");
        }
        if (active) {
          setAccounts(result.users);
          setClassrooms(result.classrooms);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Data akun gagal dimuat.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const classroomById = useMemo(
    () => new Map(classrooms.map((classroom) => [classroom.id, classroom])),
    [classrooms],
  );
  const filteredAccounts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("id");
    return accounts
      .filter((account) => {
        const matchesSearch = `${account.name} ${account.email} ${account.username ?? ""} ${account.nisn ?? ""} ${account.nip ?? ""}`
          .toLocaleLowerCase("id")
          .includes(query);
        return matchesSearch &&
          (roleFilter === "Semua Role" || account.role === roleFilter) &&
          (statusFilter === "Semua Status" || account.status === statusFilter);
      })
      .sort((left, right) => left.name.localeCompare(right.name, "id"));
  }, [accounts, search, roleFilter, statusFilter]);

  function openCreate() {
    setSelectedAccount(null);
    setForm({ ...emptyForm, classroomId: classrooms.find((item) => item.status === "Aktif")?.id ?? "" });
    setError("");
    setModalOpen(true);
  }

  function openEdit(account: Account) {
    setSelectedAccount(account);
    setForm({
      name: account.name,
      email: account.email,
      username: account.username ?? "",
      password: "",
      role: account.role,
      nisn: account.nisn ?? "",
      nip: account.nip ?? "",
      classroomId: account.classroom ?? "",
      status: account.status,
    });
    setError("");
    setModalOpen(true);
  }

  async function saveAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    setNotice("");

    const payload: Record<string, string | null> = {
      name: form.name,
      email: form.email,
    };
    if (selectedAccount) {
      payload.username = form.username.trim() || null;
      payload.status = form.status;
      if (form.password) payload.password = form.password;
      if (form.role === "Siswa") {
        payload.nisn = form.nisn;
        payload.classroomId = form.classroomId || null;
      } else if (form.role === "Guru") {
        payload.nip = form.nip;
      }
    } else {
      payload.password = form.password;
      payload.role = form.role;
      if (form.username.trim()) payload.username = form.username.trim();
      if (form.role === "Siswa") {
        payload.nisn = form.nisn;
        if (form.classroomId) payload.classroom = form.classroomId;
      } else if (form.role === "Guru") {
        payload.nip = form.nip;
      }
    }

    try {
      const response = await fetch(
        selectedAccount ? `/api/Admin/users/${selectedAccount._id}` : "/api/Admin/users",
        {
          method: selectedAccount ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Data akun gagal disimpan.");
      await loadData();
      setModalOpen(false);
      setNotice(result.message ?? "Data akun berhasil disimpan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data akun gagal disimpan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function deactivateAccount(account: Account) {
    if (!window.confirm(`Nonaktifkan akun ${account.name}? Riwayat terkait tetap disimpan.`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/Admin/users/${account._id}`, { method: "DELETE" });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message ?? "Akun gagal dinonaktifkan.");
      await loadData();
      setNotice(result.message ?? "Akun dinonaktifkan.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun gagal dinonaktifkan.");
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[18px] font-medium text-[#4d4d4d]">Dashboard &gt; Pengguna</p>
          <h1 className="mt-3 text-3xl font-black leading-tight text-[#1b1b1b] xl:text-[44px]">Kelola Pengguna</h1>
          <p className="mt-2 text-sm text-[#626c65]">Kelola akun Siswa, Guru, Admin, Kepsek, dan Kurikulum. Akun dinonaktifkan tetap menyimpan riwayatnya.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl bg-[#2f8d51] px-5 py-3 font-semibold text-white shadow-[0_10px_20px_rgba(47,141,81,0.22)]">
          <Plus size={18} /> Tambah Pengguna
        </button>
      </div>

      {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p> : null}

      <section className="mt-8 min-w-0 rounded-2xl border border-[#d7ddd8] bg-[#f7f8f7] p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6a6a6a]" size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} type="search" placeholder="Cari nama, email, NISN, atau NIP" className="h-11 w-full rounded-lg border border-[#d7ddd8] bg-white pl-10 pr-3 text-sm outline-none focus:border-[#2f8d51]" />
          </label>
          <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)} aria-label="Filter role pengguna" className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3 text-sm">
            <option>Semua Role</option>{roles.map((role) => <option key={role}>{role}</option>)}
          </select>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter status pengguna" className="h-11 rounded-lg border border-[#d7ddd8] bg-white px-3 text-sm">
            <option>Semua Status</option><option>Aktif</option><option>Tidak Aktif</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#d7ddd8] bg-white">
          <table className="w-full min-w-[760px] text-left">
            <thead className="bg-[#f2f4f2] text-xs font-semibold uppercase tracking-wide text-[#5a5a5a]">
              <tr><th className="px-4 py-3">Nama / Email</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Identitas</th><th className="px-4 py-3">Kelas</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Aksi</th></tr>
            </thead>
            <tbody>
              {isLoading ? <tr><td colSpan={6} className="px-4 py-8 text-center text-sm">Memuat data...</td></tr> : null}
              {!isLoading && filteredAccounts.map((account) => (
                <tr key={account._id} className="border-t border-[#e5e7e6]">
                  <td className="px-4 py-3"><p className="font-medium text-[#1b1b1b]">{account.name}</p><p className="text-xs text-[#737b75]">{account.email}</p></td>
                  <td className="px-4 py-3 text-sm text-[#4d4d4d]">{account.role}</td>
                  <td className="px-4 py-3 text-sm text-[#4d4d4d]">{account.nisn ? `NISN ${account.nisn}` : account.nip ? `NIP ${account.nip}` : account.username ?? "-"}</td>
                  <td className="px-4 py-3 text-sm text-[#4d4d4d]">{account.classroom ? classroomById.get(account.classroom)?.name ?? "Kelas tidak tersedia" : "-"}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${account.status === "Aktif" ? "bg-[#dff7e8] text-[#2d8a4f]" : "bg-[#f2f2f2] text-[#5d5d5d]"}`}>{account.status}</span></td>
                  <td className="px-4 py-3"><div className="flex justify-end gap-2">
                    {account.isProtected ? <span className="px-2 py-1 text-xs text-[#737b75]">Terlindungi</span> : (
                      <>
                        <button type="button" onClick={() => openEdit(account)} aria-label={`Ubah ${account.name}`} className="rounded-md border border-[#d7ddd8] bg-[#f0f4f1] p-2 text-[#2f8d51]"><Pencil size={15} /></button>
                        {account.status === "Aktif" ? <button type="button" onClick={() => void deactivateAccount(account)} aria-label={`Nonaktifkan ${account.name}`} className="rounded-md border border-red-100 bg-white p-2 text-red-600 hover:bg-red-50"><Trash2 size={15} /></button> : null}
                      </>
                    )}
                  </div></td>
                </tr>
              ))}
              {!isLoading && !filteredAccounts.length ? <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-[#737b75]">Pengguna tidak ditemukan.</td></tr> : null}
            </tbody>
          </table>
        </div>
        <p className="mt-3 inline-flex items-center gap-2 text-xs text-[#626c65]"><Users size={14} /> {filteredAccounts.length} pengguna ditampilkan.</p>
      </section>

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="account-form-title" className="my-auto w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="account-form-title" className="text-xl font-bold">{selectedAccount ? "Ubah Akun" : "Tambah Pengguna"}</h2><p className="mt-1 text-sm text-[#737b75]">Role akun tidak dapat diubah setelah dibuat.</p></div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Tutup form" className="rounded-lg p-2 text-[#737b75] hover:bg-gray-100"><X size={18} /></button>
            </div>
            <form onSubmit={saveAccount} className="mt-5 space-y-3">
              {!selectedAccount ? (
                <label className="block text-sm font-medium">Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as UserRole, nisn: "", nip: "", classroomId: "" })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] bg-white px-3">{roles.map((role) => <option key={role}>{role}</option>)}</select></label>
              ) : (
                <p className="rounded-lg bg-[#f2f4f2] px-3 py-2 text-sm">Role: <strong>{form.role}</strong></p>
              )}
              <label className="block text-sm font-medium">Nama<input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              <label className="block text-sm font-medium">Email<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              <label className="block text-sm font-medium">Username (opsional)<input minLength={3} maxLength={50} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
              {form.role === "Siswa" ? (
                <>
                  <label className="block text-sm font-medium">NISN<input required maxLength={50} value={form.nisn} onChange={(event) => setForm({ ...form, nisn: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label>
                  <label className="block text-sm font-medium">Kelas<select value={form.classroomId} onChange={(event) => setForm({ ...form, classroomId: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] bg-white px-3"><option value="">Belum ditempatkan</option>{classrooms.filter((item) => item.status === "Aktif" || item.id === form.classroomId).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.academicYear}</option>)}</select></label>
                </>
              ) : null}
              {form.role === "Guru" ? <label className="block text-sm font-medium">NIP<input required maxLength={50} value={form.nip} onChange={(event) => setForm({ ...form, nip: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" /></label> : null}
              <label className="block text-sm font-medium">{selectedAccount ? "Kata sandi baru (opsional)" : "Kata sandi awal"}<input required={!selectedAccount} type="password" minLength={12} autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] px-3" />{!selectedAccount ? <span className="text-xs text-[#737b75]">Minimal 12 karakter.</span> : null}</label>
              {selectedAccount ? <label className="block text-sm font-medium">Status<select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value as RecordStatus })} className="mt-1 h-10 w-full rounded-lg border border-[#d7ddd8] bg-white px-3"><option>Aktif</option><option>Tidak Aktif</option></select></label> : null}
              {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
              <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#d7ddd8] px-4 py-2 text-sm">Batal</button><button type="submit" disabled={isSaving} className="rounded-lg bg-[#2f8d51] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{isSaving ? "Menyimpan..." : "Simpan"}</button></div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}
