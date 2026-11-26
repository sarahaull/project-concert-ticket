"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  LockKeyhole,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Save,
  ShieldCheck,
  ShieldAlert,
  Check,
  Fingerprint,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const fadeUp = {
  hidden: { opacity: 0, y: 15 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45 },
  },
};

const getToken = () => {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("access_token")
  );
};

const clearToken = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("accessToken");
  localStorage.removeItem("access_token");
};

export default function SuperAdminSettingsPage() {
  const router = useRouter();
  const [checkingAuth, setCheckingAuth] = useState(true);
  
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [savingPassword, setSavingPassword] = useState(false);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    setCheckingAuth(false);
  }, [router]);

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const { currentPassword, newPassword, confirmPassword } = passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Semua kolom password wajib diisi.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password baru minimal 8 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Konfirmasi password baru tidak cocok.");
      return;
    }

    if (currentPassword === newPassword) {
      setError("Password baru harus berbeda dari password lama.");
      return;
    }

    try {
      setSavingPassword(true);
      const token = getToken();

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(`${API_BASE}/superadmin/settings/change-password`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) {
          clearToken();
          router.replace("/login");
          return;
        }
        throw new Error(result.message || "Gagal mengubah password.");
      }

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setSuccess(result.message || "Password berhasil diperbarui.");
    } catch (err) {
      console.error("CHANGE PASSWORD ERROR:", err);
      setError(err.message || "Gagal mengubah password.");
    } finally {
      setSavingPassword(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
            <RefreshCw size={26} className="animate-spin text-[#294A78]" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-600">
            Memverifikasi sesi...
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      className="w-full min-w-0 max-w-5xl mx-auto space-y-6 pb-10"
    >
      {/* HEADER BANNER */}
      <motion.div
        variants={fadeUp}
        className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-7 shadow-[0_10px_30px_rgba(7,18,35,0.25)] md:px-8"
      >
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#9EB4D1]">
              <span>Super Admin</span>
              <span className="text-[#5275A5]/60">/</span>
              <span className="text-[#A9C7F7]">Pengaturan</span>
            </div>

            <h1 className="text-2xl font-bold text-white sm:text-3xl">
              Pengaturan Keamanan
            </h1>

            <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-[#9EB4D1]">
              Perbarui kata sandi akun administrator Anda secara berkala untuk menjaga keamanan platform TicketVerse.
            </p>
          </div>

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm">
            <ShieldCheck size={24} className="text-[#A9C7F7]" />
          </div>
        </div>
      </motion.div>

      {/* NOTIFICATION */}
      <AnimatePresence>
        {(error || success) && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            className={`flex items-start gap-3 overflow-hidden rounded-xl border p-4 text-[12.5px] font-medium shadow-sm ${
              error
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {error ? (
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
            ) : (
              <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            )}

            <p className="flex-1">{error || success}</p>

            <button
              onClick={() => {
                setError("");
                setSuccess("");
              }}
              className="opacity-60 transition hover:opacity-100"
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MAIN CONTENT - SPLIT LAYOUT (KIRI-KANAN) */}
      <motion.div
        variants={fadeUp}
        className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_25px_rgba(15,23,42,0.06)]"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr]">
          
          {/* KOLOM KIRI: Info & Edukasi Keamanan (Diberi Warna Latar) */}
          <div className="relative overflow-hidden bg-gradient-to-br from-[#193556]/[0.04] to-[#193556]/[0.01] p-8 sm:p-10 border-b lg:border-b-0 lg:border-r border-slate-200/60">
            <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-[#8AB4F8]/10 blur-2xl" />
            
            <div className="relative z-10">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white text-[#294A78] shadow-sm mb-6">
                <LockKeyhole size={32} />
              </div>
              
              <h2 className="text-xl font-bold text-[#10233D] mb-3">
                Keamanan Akun Anda
              </h2>
              <p className="text-[13px] leading-relaxed text-slate-600 mb-8">
                Akun Super Admin memiliki akses penuh ke seluruh sistem. Pastikan Anda menggunakan password yang kuat dan tidak menggunakannya di platform lain.
              </p>

              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mt-0.5">
                    <Check size={14} strokeWidth={3} />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#10233D]">Minimal 8 Karakter</p>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">Semakin panjang, semakin sulit ditebak.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mt-0.5">
                    <Check size={14} strokeWidth={3} />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#10233D]">Kombinasi Karakter</p>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">Gunakan huruf besar, kecil, angka, dan simbol.</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 mt-0.5">
                    <Check size={14} strokeWidth={3} />
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#10233D]">Hindari Informasi Pribadi</p>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">Jangan gunakan tanggal lahir atau nama tengah.</p>
                  </div>
                </div>
              </div>

              <div className="mt-10 border-t border-slate-200/60 pt-6">
                <div className="flex items-start gap-3 rounded-xl bg-amber-50 p-4 border border-amber-200/50">
                  <ShieldAlert size={18} className="shrink-0 text-amber-600" />
                  <p className="text-[11.5px] leading-relaxed text-amber-800">
                    Jika Anda mencurigai adanya aktivitas mencurigakan pada akun, segera ubah password dan hubungi tim IT Support.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN: Form Ubah Password */}
          <div className="p-8 sm:p-10">
            <div className="mb-8">
              <h3 className="text-lg font-bold text-[#10233D]">
                Perbarui Kata Sandi
              </h3>
              <p className="text-[12.5px] text-slate-500 mt-1">
                Masukkan password saat ini untuk mengonfirmasi perubahan.
              </p>
            </div>

            <form onSubmit={submitPassword} className="space-y-5">
              <PasswordInput
                label="Password Saat Ini"
                name="currentPassword"
                value={passwordForm.currentPassword}
                onChange={handlePasswordChange}
                visible={showCurrent}
                onToggle={() => setShowCurrent(!showCurrent)}
                placeholder="Ketik password lama..."
              />

              <div className="h-px w-full bg-slate-100 my-2" />

              <PasswordInput
                label="Password Baru"
                name="newPassword"
                value={passwordForm.newPassword}
                onChange={handlePasswordChange}
                visible={showNew}
                onToggle={() => setShowNew(!showNew)}
                placeholder="Buat password baru..."
              />

              <PasswordInput
                label="Konfirmasi Password Baru"
                name="confirmPassword"
                value={passwordForm.confirmPassword}
                onChange={handlePasswordChange}
                visible={showConfirm}
                onToggle={() => setShowConfirm(!showConfirm)}
                placeholder="Ulangi password baru..."
              />

              <div className="pt-4 flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="w-full sm:w-auto inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-6 text-[13px] font-bold text-white shadow-[0_4px_15px_rgba(16,35,61,0.2)] transition hover:from-[#193556] hover:to-[#294A78] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingPassword ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Save size={16} />
                  )}
                  {savingPassword ? "Menyimpan..." : "Simpan Password"}
                </button>
                
                <button
                  type="button"
                  onClick={() => {
                    setPasswordForm({
                      currentPassword: "",
                      newPassword: "",
                      confirmPassword: "",
                    });
                    setError("");
                    setSuccess("");
                  }}
                  disabled={savingPassword}
                  className="w-full sm:w-auto inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-[13px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Bersihkan
                </button>
              </div>

            </form>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ==========================================
// COMPONENT: PASSWORD INPUT (Bentuk Input Bergaris Bawah/Underlined)
// ==========================================
function PasswordInput({
  label,
  name,
  value,
  onChange,
  visible,
  onToggle,
  placeholder,
}) {
  return (
    <div>
      <label className="mb-2 block text-[12px] font-bold text-[#10233D]">
        {label}
      </label>

      <div className="relative">
        <div className="absolute left-0 top-1/2 -translate-y-1/2 text-slate-400 pl-4">
          <Fingerprint size={18} />
        </div>
        <input
          type={visible ? "text" : "password"}
          name={name}
          value={value}
          onChange={onChange}
          autoComplete="new-password"
          required
          className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-12 pr-12 py-3.5 text-[13px] font-medium text-[#10233D] outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:bg-white focus:ring-4 focus:ring-[#5275A5]/10"
          placeholder={placeholder}
        />

        <button
          type="button"
          onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-[#294A78]"
          aria-label={
            visible ? "Sembunyikan password" : "Tampilkan password"
          }
        >
          {visible ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
    </div>
  );
}