
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mail,
  ShieldCheck,
  Calendar,
  LockKeyhole,
  RefreshCw,
  AlertCircle,
  UserRound,
  CheckCircle2,
  X,
  Fingerprint,
  Smartphone,
  User,
  Clock,
  ShieldAlert,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";

const API_ORIGIN = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/api\/?$/, "")
  .replace(/\/$/, "");

const API_URL = `${API_ORIGIN}/api`;

const PROFILE_CACHE_KEY = "organizer_settings_cache";

const easePremium = [0.22, 1, 0.36, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
      delay: i * 0.05,
      ease: easePremium,
    },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.05,
    },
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

const formatDate = (date) => {
  if (!date) return "-";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "-";

  return parsed.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const getPhotoUrl = (photo) => {
  if (!photo) return "";

  if (
    photo.startsWith("http://") ||
    photo.startsWith("https://") ||
    photo.startsWith("blob:") ||
    photo.startsWith("data:")
  ) {
    return photo;
  }

  return `${API_ORIGIN}/${photo.replace(/^\/+/, "")}`;
};

function readCache(key) {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(key);

    if (!raw) return null;

    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  if (typeof window === "undefined") return;

  try {
    if (!value) {
      localStorage.removeItem(key);
      return;
    }

    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Cache tidak wajib tersedia.
  }
}

function normalizeProfileData(data) {
  return {
    fullname: data?.fullname || "",
    username: data?.username || "",
    email: data?.email || "",
    phone: data?.phone || "",
    gender: data?.gender || "",
    birth_date: data?.birth_date
      ? String(data.birth_date).slice(0, 10)
      : "",
    photo: data?.photo || data?.avatar || "",
    role: data?.role || "event_organizer",
    created_at: data?.created_at || "",
  };
}

const initialPasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export default function OrganizerSettingsPage() {
  const router = useRouter();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // State ubah password
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState({
    type: "",
    text: "",
  });

  const [passwordForm, setPasswordForm] = useState(
    initialPasswordForm
  );

  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false,
  });

  const loadProfile = async (options = {}) => {
    const { silent = false } = options;

    if (!silent) {
      if (profile?.email) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");
    }

    try {
      const token = getToken();

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/organizer/profile`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          cache: "no-store",
        }
      );

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("access_token");

        router.replace("/login");
        return;
      }

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal mengambil profil."
        );
      }

      const formatted = normalizeProfileData(
        result.data || {}
      );

      setProfile(formatted);
      writeCache(PROFILE_CACHE_KEY, formatted);
    } catch (err) {
      console.error("LOAD PROFILE:", err);

      if (!silent) {
        setError(err.message || "Gagal memuat profil.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    const cached = readCache(PROFILE_CACHE_KEY);

    if (cached && cached.email) {
      setProfile(cached);
      setLoading(false);
      loadProfile({ silent: true });
    } else {
      loadProfile();
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openPasswordModal = () => {
    setPasswordForm({ ...initialPasswordForm });
    setPasswordMessage({
      type: "",
      text: "",
    });
    setShowPasswords({
      current: false,
      new: false,
      confirm: false,
    });
    setShowPasswordModal(true);
  };

  const closePasswordModal = () => {
    if (passwordLoading) return;

    setShowPasswordModal(false);
    setPasswordForm({ ...initialPasswordForm });
    setPasswordMessage({
      type: "",
      text: "",
    });
  };

  const handlePasswordChange = (field, value) => {
    setPasswordForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setPasswordMessage({
      type: "",
      text: "",
    });
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords((previous) => ({
      ...previous,
      [field]: !previous[field],
    }));
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();

    if (passwordLoading) return;

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = passwordForm;

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordMessage({
        type: "error",
        text: "Semua kolom password wajib diisi.",
      });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordMessage({
        type: "error",
        text: "Password baru minimal 8 karakter.",
      });
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordMessage({
        type: "error",
        text: "Password baru harus berbeda dari password lama.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        type: "error",
        text: "Konfirmasi password tidak cocok.",
      });
      return;
    }

    try {
      setPasswordLoading(true);

      setPasswordMessage({
        type: "",
        text: "",
      });

      const token = getToken();

      if (!token) {
        router.replace("/login");
        return;
      }

      const response = await fetch(
        `${API_URL}/organizer/change-password`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        }
      );

      const result = await response.json();

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("access_token");

        router.replace("/login");
        return;
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal mengubah password."
        );
      }

      setPasswordForm({ ...initialPasswordForm });

      setPasswordMessage({
        type: "success",
        text: result.message || "Password berhasil diperbarui.",
      });
    } catch (err) {
      console.error("CHANGE PASSWORD:", err);

      setPasswordMessage({
        type: "error",
        text: err.message || "Terjadi kesalahan saat mengubah password.",
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
            <RefreshCw
              size={24}
              className="animate-spin text-[#294A78]"
            />
          </div>

          <p className="mt-4 text-sm font-semibold text-slate-700">
            Memuat pengaturan akun
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Menghubungkan ke server TicketVerse...
          </p>
        </motion.div>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <AlertCircle size={22} />
        </div>

        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Pengaturan tidak dapat dimuat
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {error}
        </p>

        <button
          type="button"
          onClick={() => loadProfile()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#10233D] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193556]"
        >
          <RefreshCw size={16} />
          Coba Lagi
        </button>
      </motion.div>
    );
  }

  return (
    <>
      <motion.div
        initial="hidden"
        animate="visible"
        variants={staggerContainer}
        className="w-full min-w-0 space-y-6 pb-10"
      >
        {/* HERO HEADER */}
        <motion.div
          variants={fadeUp}
          className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7"
        >
          <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

          <div
            className="pointer-events-none absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />

          <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9EB4D1]">
                <span>Organizer</span>
                <span className="text-[#5275A5]/60">/</span>
                <span className="text-[#A9C7F7]">
                  Pengaturan
                </span>
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                Pengaturan Akun
              </h1>

              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#9EB4D1]">
                Informasi identitas dan keamanan akun Event Organizer kamu.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => loadProfile()}
                disabled={refreshing}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
              >
                <RefreshCw
                  size={15}
                  className={refreshing ? "animate-spin" : ""}
                />
                {refreshing ? "Memuat..." : "Refresh Data"}
              </button>
            </div>
          </div>
        </motion.div>

        {/* ERROR BANNER */}
        <AnimatePresence>
          {error && profile && (
            <motion.div
              initial={{ opacity: 0, y: -8, height: 0 }}
              animate={{ opacity: 1, y: 0, height: "auto" }}
              exit={{ opacity: 0, y: -8, height: 0 }}
              className="flex items-start gap-3 overflow-hidden rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-[12.5px] text-slate-700"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0" />

              <p className="flex-1">{error}</p>

              <button
                type="button"
                onClick={() => setError("")}
                className="text-current opacity-60 transition hover:opacity-100"
              >
                <X size={15} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* SIDEBAR PROFIL */}
          <motion.aside
            variants={fadeUp}
            className="space-y-4"
          >
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

              <div className="relative h-28 overflow-hidden bg-gradient-to-br from-[#10233D] via-[#193556] to-[#294A78]">
                <motion.div
                  animate={{
                    scale: [1, 1.15, 1],
                    opacity: [0.2, 0.35, 0.2],
                  }}
                  transition={{
                    duration: 8,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-[#8AB4F8]/20 blur-2xl"
                />

                <div
                  className="pointer-events-none absolute inset-0 opacity-[0.06]"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
                    backgroundSize: "24px 24px",
                  }}
                />
              </div>

              <div className="px-5 pb-6">
                <div className="-mt-14 flex flex-col items-center text-center">
                  <div className="relative">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-slate-100 shadow-lg ring-1 ring-slate-200">
                      {profile?.photo ? (
                        <img
                          src={getPhotoUrl(profile.photo)}
                          alt="Foto profil organizer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <UserRound
                          size={36}
                          className="text-slate-400"
                        />
                      )}
                    </div>

                    <div className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 shadow-sm">
                      <CheckCircle2
                        size={12}
                        className="text-white"
                      />
                    </div>
                  </div>

                  <h3 className="mt-4 text-[16px] font-bold text-[#10233D]">
                    {profile?.fullname || "Event Organizer"}
                  </h3>

                  <p className="mt-1 break-all text-[12px] font-medium text-slate-500">
                    {profile?.email || "-"}
                  </p>

                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#5275A5]/20 bg-[#193556]/[0.06] px-3 py-1 text-[11px] font-bold text-[#294A78]">
                    <ShieldCheck size={13} />
                    Event Organizer
                  </div>
                </div>
              </div>
            </div>

            {/* INFO TAMBAHAN SIDEBAR */}
            <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                  <Fingerprint size={15} />
                </div>

                <h3 className="text-[13px] font-bold text-[#10233D]">
                  ID Organizer
                </h3>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Username
                </p>

                <p className="mt-1 truncate text-[13px] font-bold text-[#10233D]">
                  {profile?.username || "-"}
                </p>
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Username unik ini digunakan sebagai identitas kamu di platform TicketVerse.
              </p>
            </div>
          </motion.aside>

          {/* KONTEN INFORMASI AKUN */}
          <div className="min-w-0 space-y-6">
            <motion.div
              variants={fadeUp}
              className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_20px_rgba(15,23,42,0.05)] sm:p-7"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

              <div className="mb-6 border-b border-slate-100 pb-5">
                <h2 className="text-[16px] font-bold text-[#10233D]">
                  Detail Identitas
                </h2>

                <p className="mt-1 text-[12px] text-slate-500">
                  Data profil yang terdaftar pada sistem TicketVerse.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AccountRow
                  icon={<Mail size={16} />}
                  label="Email Terdaftar"
                  value={profile?.email || "-"}
                />

                <AccountRow
                  icon={<Smartphone size={16} />}
                  label="Nomor Telepon"
                  value={profile?.phone || "Belum diatur"}
                />

                <AccountRow
                  icon={<User size={16} />}
                  label="Jenis Kelamin"
                  value={profile?.gender || "Belum diatur"}
                />

                <AccountRow
                  icon={<Calendar size={16} />}
                  label="Tanggal Lahir"
                  value={
                    profile?.birth_date
                      ? formatDate(profile.birth_date)
                      : "Belum diatur"
                  }
                />
              </div>

              <div className="mt-8 border-b border-slate-100 pb-5">
                <h2 className="text-[16px] font-bold text-[#10233D]">
                  Informasi Sistem
                </h2>

                <p className="mt-1 text-[12px] text-slate-500">
                  Status dan hak akses akun kamu di platform.
                </p>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AccountRow
                  icon={<ShieldCheck size={16} />}
                  label="Role Akses"
                  value="Event Organizer"
                  trailing={
                    <span className="flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                      <CheckCircle2 size={10} />
                      Aktif
                    </span>
                  }
                />

                <AccountRow
                  icon={<Clock size={16} />}
                  label="Bergabung Sejak"
                  value={formatDate(profile?.created_at)}
                />
              </div>
            </motion.div>

            {/* BAGIAN KEAMANAN */}
            <motion.div
              variants={fadeUp}
              className="relative overflow-hidden rounded-2xl border border-[#5275A5]/25 bg-gradient-to-br from-[#193556]/[0.06] via-white to-[#193556]/[0.03] p-6 shadow-[0_4px_20px_rgba(15,23,42,0.05)]"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#5275A5]/10 blur-2xl" />

              <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white text-[#294A78] shadow-sm">
                  <LockKeyhole size={24} />
                </div>

                <div className="flex-1">
                  <h3 className="text-[15px] font-bold text-[#10233D]">
                    Keamanan Akun
                  </h3>

                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-slate-600">
                    Pastikan kamu tidak pernah membagikan password atau kode OTP kepada siapa pun. Pihak TicketVerse tidak akan pernah meminta informasi rahasia tersebut.
                  </p>
                </div>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={openPasswordModal}
                    className="flex items-center gap-2 rounded-xl bg-[#10233D] px-4 py-2.5 text-[12px] font-bold text-white shadow-md transition hover:bg-[#193556]"
                  >
                    <KeyRound size={15} />
                    Ubah Password
                  </button>
                </div>
              </div>

              <div className="relative mt-5 flex items-start gap-3 rounded-xl border border-amber-200/60 bg-amber-50/50 p-4">
                <ShieldAlert
                  size={18}
                  className="mt-0.5 shrink-0 text-amber-600"
                />

                <p className="text-[11.5px] leading-relaxed text-amber-800">
                  Jaga kerahasiaan password akun kamu. Gunakan password yang kuat dan jangan gunakan password yang sama dengan akun lain.
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>

      {/* MODAL UBAH PASSWORD */}
      <AnimatePresence>
        {showPasswordModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-[#091626]/65 p-4 backdrop-blur-sm"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closePasswordModal();
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 25, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.97 }}
              transition={{ duration: 0.25, ease: easePremium }}
              className="my-auto w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            >
              {/* HEADER MODAL */}
              <div className="relative overflow-hidden bg-gradient-to-r from-[#10233D] to-[#294A78] px-6 py-5">
                <div className="pointer-events-none absolute -right-8 -top-10 h-32 w-32 rounded-full bg-[#8AB4F8]/15 blur-2xl" />

                <div className="relative flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white">
                      <KeyRound size={21} />
                    </div>

                    <div>
                      <h2 className="text-[16px] font-bold text-white">
                        Ubah Password
                      </h2>

                      <p className="mt-1 text-[11px] text-[#C1D1E5]">
                        Perbarui keamanan akun organizer kamu.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={closePasswordModal}
                    disabled={passwordLoading}
                    className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                  >
                    <X size={19} />
                  </button>
                </div>
              </div>

              {/* FORM MODAL */}
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 p-6"
              >
                <PasswordInput
                  label="Password Lama"
                  placeholder="Masukkan password lama"
                  value={passwordForm.currentPassword}
                  onChange={(value) =>
                    handlePasswordChange("currentPassword", value)
                  }
                  visible={showPasswords.current}
                  onToggle={() =>
                    togglePasswordVisibility("current")
                  }
                  disabled={passwordLoading || passwordMessage.type === "success"}
                />

                <PasswordInput
                  label="Password Baru"
                  placeholder="Masukkan password baru"
                  value={passwordForm.newPassword}
                  onChange={(value) =>
                    handlePasswordChange("newPassword", value)
                  }
                  visible={showPasswords.new}
                  onToggle={() =>
                    togglePasswordVisibility("new")
                  }
                  disabled={passwordLoading || passwordMessage.type === "success"}
                />

                <PasswordInput
                  label="Konfirmasi Password Baru"
                  placeholder="Ulangi password baru"
                  value={passwordForm.confirmPassword}
                  onChange={(value) =>
                    handlePasswordChange("confirmPassword", value)
                  }
                  visible={showPasswords.confirm}
                  onToggle={() =>
                    togglePasswordVisibility("confirm")
                  }
                  disabled={passwordLoading || passwordMessage.type === "success"}
                />

                <p className="text-[11px] leading-relaxed text-slate-400">
                  Password baru harus terdiri dari minimal 8 karakter.
                </p>

                {/* PESAN BERHASIL / GAGAL */}
                <AnimatePresence>
                  {passwordMessage.text && (
                    <motion.div
                      initial={{ opacity: 0, y: -5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -5 }}
                      className={`flex items-start gap-2 rounded-xl border p-3 text-[12px] leading-relaxed ${
                        passwordMessage.type === "success"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-red-200 bg-red-50 text-red-600"
                      }`}
                    >
                      {passwordMessage.type === "success" ? (
                        <CheckCircle2
                          size={16}
                          className="mt-0.5 shrink-0"
                        />
                      ) : (
                        <AlertCircle
                          size={16}
                          className="mt-0.5 shrink-0"
                        />
                      )}

                      <span>{passwordMessage.text}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* ACTION BUTTON */}
                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={closePasswordModal}
                    disabled={passwordLoading}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-[12px] font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    {passwordMessage.type === "success"
                      ? "Tutup"
                      : "Batal"}
                  </button>

                  {passwordMessage.type !== "success" && (
                    <button
                      type="submit"
                      disabled={passwordLoading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#10233D] px-5 py-2.5 text-[12px] font-bold text-white shadow-md transition hover:bg-[#193556] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {passwordLoading ? (
                        <>
                          <RefreshCw
                            size={14}
                            className="animate-spin"
                          />
                          Menyimpan...
                        </>
                      ) : (
                        <>
                          <ShieldCheck size={15} />
                          Simpan Password
                        </>
                      )}
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function PasswordInput({
  label,
  placeholder,
  value,
  onChange,
  visible,
  onToggle,
  disabled,
}) {
  return (
    <div>
      <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.06em] text-slate-600">
        {label}
      </label>

      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-12 text-[13px] font-medium text-[#10233D] outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-[#5275A5] focus:bg-white focus:ring-4 focus:ring-[#5275A5]/10 disabled:cursor-not-allowed disabled:opacity-60"
        />

        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-[#294A78] disabled:opacity-40"
          aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
        >
          {visible ? (
            <EyeOff size={17} />
          ) : (
            <Eye size={17} />
          )}
        </button>
      </div>
    </div>
  );
}

function AccountRow({ icon, label, value, trailing }) {
  return (
    <div className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-4 transition-all duration-300 hover:border-[#5275A5]/30 hover:shadow-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">
          {label}
        </p>

        <p className="mt-0.5 break-all text-[13px] font-bold text-[#10233D]">
          {value}
        </p>
      </div>

      {trailing}
    </div>
  );
}
