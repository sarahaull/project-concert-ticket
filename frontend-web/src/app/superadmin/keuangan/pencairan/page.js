"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet,
  ArrowDownToLine,
  TrendingUp,
  Clock3,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Search,
  Filter,
  Eye,
  FileText,
  Settings2,
  UserRound,
  AlertCircle,
  Loader2,
  ChevronDown,
  X,
  Landmark,
  ReceiptText,
  ArrowUpRight,
  Info,
} from "lucide-react";

const normalizeApiBase = (url) => {
  let base = String(url || "http://localhost:5000").trim().replace(/\/+$/, "");

  if (!base.endsWith("/api")) {
    base += "/api";
  }

  return base;
};

const API_BASE = normalizeApiBase(process.env.NEXT_PUBLIC_API_URL);
const API_PREFIX = "/sadmin";

const easePremium = [0.22, 1, 0.36, 1];

const fadeUp = {
  hidden: { opacity: 0, y: 16 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay: i * 0.06, ease: easePremium },
  }),
};

const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.05 } },
};

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getAuthToken = () => {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    localStorage.getItem("ticketverse_token") ||
    ""
  );
};

const getStatus = (status) => {
  const value = String(status || "").toUpperCase();
  const statuses = {
    PENDING: {
      label: "Menunggu Review",
      className: "border-amber-200 bg-amber-50 text-amber-700",
      icon: Clock3,
    },
    APPROVED: {
      label: "Disetujui",
      className: "border-[#5275A5]/30 bg-[#193556]/[0.08] text-[#294A78]",
      icon: CheckCircle2,
    },
    PROCESSING: {
      label: "Sedang Diproses",
      className: "border-violet-200 bg-violet-50 text-violet-700",
      icon: RefreshCw,
    },
    PAID: {
      label: "Berhasil Dibayar",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      icon: CheckCircle2,
    },
    REJECTED: {
      label: "Ditolak",
      className: "border-rose-200 bg-rose-50 text-rose-700",
      icon: XCircle,
    },
  };
  return (
    statuses[value] || {
      label: value || "Tidak diketahui",
      className: "border-slate-200 bg-slate-100 text-slate-600",
      icon: AlertCircle,
    }
  );
};

const getAvailableActions = (status) => {
  switch (String(status || "").toUpperCase()) {
    case "PENDING":
      return [
        { label: "Setujui", status: "APPROVED" },
        { label: "Tolak", status: "REJECTED" },
      ];
    case "APPROVED":
      return [
        { label: "Proses", status: "PROCESSING" },
        { label: "Tandai Dibayar", status: "PAID" },
        { label: "Tolak", status: "REJECTED" },
      ];
    case "PROCESSING":
      return [
        { label: "Tandai Dibayar", status: "PAID" },
        { label: "Tolak", status: "REJECTED" },
      ];
    default:
      return [];
  }
};

const EMPTY_REVIEW = {
  status: "",
  rejection_reason: "",
  transfer_reference: "",
  proof_file: "",
};

const normalizeArray = (value) => (Array.isArray(value) ? value : []);

export default function SuperAdminPencairanPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [commissionSaving, setCommissionSaving] = useState(false);

  const [wallet, setWallet] = useState({
    available_balance: 0,
    held_balance: 0,
  });

  const [summary, setSummary] = useState([]);
  const [payouts, setPayouts] = useState([]);

  const [commission, setCommission] = useState("10");
  const [totalCommission, setTotalCommission] = useState(0);

  const [showCommissionSettings, setShowCommissionSettings] = useState(false);

  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ALL");

  const [selectedPayout, setSelectedPayout] = useState(null);
  const [reviewForm, setReviewForm] = useState(EMPTY_REVIEW);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const request = useCallback(async (endpoint, options = {}) => {
    const token = getAuthToken();
    if (!token) {
      throw new Error("Token login tidak ditemukan. Silakan login kembali.");
    }

    const normalizedEndpoint = endpoint.startsWith("/")
      ? endpoint
      : `/${endpoint}`;
    const url = `${API_BASE}${API_PREFIX}${normalizedEndpoint}`;

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (response.status === 401) {
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }
      if (response.status === 403) {
        throw new Error(
          result.message || "Akses ditolak. Akun ini bukan Super Admin."
        );
      }
      if (response.status === 404) {
        throw new Error(
          `Endpoint tidak ditemukan: ${url}. Periksa route backend.`
        );
      }
      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || "Terjadi kesalahan saat menghubungi server."
        );
      }
      return result;
    } catch (err) {
      console.error("PAYOUT API ERROR:", err);
      throw err;
    }
  }, []);

  const loadData = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);
      else setRefreshing(true);
      setError("");

      try {
        const [walletResult, payoutResult, summaryResult] = await Promise.all([
          request("/payout/wallet"),
          request("/payout/requests"),
          request("/payout/summary"),
        ]);

        const walletData =
          walletResult.wallet || walletResult.data || walletResult;
        const payoutData =
          payoutResult.payouts || payoutResult.data || [];
        const summaryData =
          summaryResult.payout_summary || summaryResult.summary || [];

        setWallet({
          available_balance: Number(walletData.available_balance || 0),
          held_balance: Number(walletData.held_balance || 0),
        });

        setPayouts(normalizeArray(payoutData));
        setSummary(normalizeArray(summaryData));

        setCommission(String(summaryResult.commission_percent ?? 10));

        setTotalCommission(
          Number(
            summaryResult.total_commission ??
              summaryResult.commission_total ??
              walletData.total_commission ??
              walletData.commission_total ??
              0
          )
        );
      } catch (err) {
        console.error("LOAD SUPERADMIN PAYOUT:", err);
        setError(err.message || "Gagal memuat data pencairan.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [request]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summaryMap = useMemo(() => {
    const result = {};
    summary.forEach((item) => {
      result[String(item.status || "").toUpperCase()] = {
        count: Number(item.total_requests || 0),
        amount: Number(item.total_amount || 0),
      };
    });
    return result;
  }, [summary]);

  const totalRequests = useMemo(
    () =>
      summary.reduce(
        (total, item) => total + Number(item.total_requests || 0),
        0
      ),
    [summary]
  );

  const totalPayoutAmount = useMemo(
    () =>
      summary.reduce(
        (total, item) => total + Number(item.total_amount || 0),
        0
      ),
    [summary]
  );

  const filteredPayouts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return payouts.filter((item) => {
      const matchesStatus =
        filterStatus === "ALL" ||
        String(item.status || "").toUpperCase() === filterStatus;
      const matchesSearch =
        !keyword ||
        String(item.request_code || "").toLowerCase().includes(keyword) ||
        String(item.organizer_name || "").toLowerCase().includes(keyword) ||
        String(item.organizer_email || "").toLowerCase().includes(keyword) ||
        String(item.account_number || "").toLowerCase().includes(keyword) ||
        String(item.bank_name || "").toLowerCase().includes(keyword);
      return matchesStatus && matchesSearch;
    });
  }, [payouts, search, filterStatus]);

  const openReview = (payout, status = "") => {
    setSelectedPayout(payout);
    setReviewForm({
      status,
      rejection_reason: "",
      transfer_reference: payout.transfer_reference || "",
      proof_file: payout.proof_file || "",
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const closeReview = () => {
    if (saving) return;
    setSelectedPayout(null);
    setReviewForm(EMPTY_REVIEW);
  };

  const handleReview = async (event) => {
    event.preventDefault();

    if (!selectedPayout || !reviewForm.status) {
      setError("Pilih tindakan terlebih dahulu.");
      return;
    }
    if (
      reviewForm.status === "REJECTED" &&
      !reviewForm.rejection_reason.trim()
    ) {
      setError("Alasan penolakan wajib diisi.");
      return;
    }
    if (
      reviewForm.status === "PAID" &&
      !reviewForm.transfer_reference.trim() &&
      !reviewForm.proof_file.trim()
    ) {
      setError("Isi nomor referensi transfer atau URL bukti transfer.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await request(
        `/payout/requests/${selectedPayout.id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: reviewForm.status,
            rejection_reason: reviewForm.rejection_reason,
            transfer_reference: reviewForm.transfer_reference,
            proof_file: reviewForm.proof_file,
          }),
        }
      );

      setSelectedPayout(null);
      setReviewForm(EMPTY_REVIEW);
      setSuccess(result.message || "Status pencairan berhasil diperbarui.");
      await loadData(false);
    } catch (err) {
      console.error("REVIEW PAYOUT:", err);
      setError(err.message || "Gagal memperbarui pengajuan.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCommission = async (event) => {
    event.preventDefault();
    const value = Number(commission);

    if (!Number.isFinite(value) || value < 0 || value > 100) {
      setError("Komisi harus berada di antara 0 sampai 100 persen.");
      return;
    }

    setCommissionSaving(true);
    setError("");
    setSuccess("");

    try {
      const result = await request("/payout/commission", {
        method: "PUT",
        body: JSON.stringify({ commission_percent: value }),
      });

      setCommission(String(result.commission_percent ?? value));
      setSuccess(result.message || "Komisi berhasil diperbarui.");
      setShowCommissionSettings(false);
      await loadData(false);
    } catch (err) {
      console.error("UPDATE COMMISSION:", err);
      setError(err.message || "Gagal memperbarui komisi.");
    } finally {
      setCommissionSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
            <RefreshCw size={24} className="animate-spin text-[#294A78]" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-700">
            Memuat data pencairan dana
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Menghubungkan ke server TicketVerse...
          </p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      variants={staggerContainer}
      className="w-full min-w-0 space-y-6"
    >
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9EB4D1]">
              <span>Super Admin</span>
              <span className="text-[#5275A5]/60">/</span>
              <span className="text-[#A9C7F7]">Keuangan</span>
            </div>

            <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[30px]">
              Pencairan Dana
            </h1>

            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#9EB4D1]">
              Pantau saldo platform, tinjau pengajuan pencairan Event Organizer,
              dan kelola komisi TicketVerse.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(false)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Perbarui
            </button>

            <button
              type="button"
              onClick={() =>
                setShowCommissionSettings(!showCommissionSettings)
              }
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#10233D] shadow-lg transition hover:bg-slate-100"
            >
              <Settings2 size={15} />
              Pengaturan Komisi
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            className="flex items-start gap-3 overflow-hidden rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-[12.5px] text-rose-700"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p className="flex-1">{error}</p>
            <button type="button" onClick={() => setError("")} className="shrink-0">
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {success && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            className="flex items-start gap-3 overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-[12.5px] text-emerald-700"
          >
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            <p className="flex-1">{success}</p>
            <button
              type="button"
              onClick={() => setSuccess("")}
              className="shrink-0"
            >
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCommissionSettings && (
          <motion.section
            initial={{ opacity: 0, y: -12, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -12, height: 0 }}
            className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

            <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                    <Settings2 size={17} />
                  </div>
                  <div>
                    <h2 className="text-[13px] font-bold text-[#10233D]">
                      Pengaturan Komisi Platform
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Atur persentase komisi dari transaksi tiket.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowCommissionSettings(false)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="p-5">
              <form
                onSubmit={handleUpdateCommission}
                className="flex flex-col gap-4 sm:flex-row sm:items-end"
              >
                <div className="w-full max-w-xs">
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Persentase Komisi (%)
                  </label>

                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={commission}
                      onChange={(event) => setCommission(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-[13px] font-semibold text-[#10233D] outline-none transition focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15"
                      required
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] font-bold text-slate-400">
                      %
                    </span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={commissionSaving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-5 py-3 text-[12.5px] font-bold text-white shadow-md transition hover:from-[#193556] hover:to-[#294A78] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {commissionSaving ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  Simpan Komisi
                </button>
              </form>

              <p className="mt-4 rounded-xl border border-[#5275A5]/15 bg-[#193556]/[0.035] p-3 text-[11px] leading-relaxed text-slate-500">
                Perubahan komisi berlaku sesuai mekanisme backend untuk
                transaksi berikutnya.
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <motion.div
          variants={fadeUp}
          custom={0}
          className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-br from-[#10233D] to-[#193556] p-5 text-white shadow-[0_5px_16px_rgba(16,35,61,0.12)]"
        >
          <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-[#8AB4F8]/10 blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white">
                Saldo Tersedia Platform
              </p>
              <h2 className="mt-3 break-all text-2xl font-black tracking-tight">
                {formatRupiah(wallet.available_balance)}
              </h2>
            </div>
            <div className="rounded-xl border border-[#8AB4F8]/20 bg-white/10 p-3">
              <Wallet size={20} />
            </div>
          </div>
          <p className="relative mt-3 text-[10.5px] text-[#A9C7F7]">
            Saldo wallet platform yang tersedia
          </p>
        </motion.div>

        <motion.div
          variants={fadeUp}
          custom={1}
          className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Saldo Ditahan
              </p>
              <h2 className="mt-3 break-all text-2xl font-black text-[#10233D]">
                {formatRupiah(wallet.held_balance)}
              </h2>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-600">
              <Clock3 size={20} />
            </div>
          </div>
          <p className="relative mt-3 text-[10.5px] text-slate-400">
            Saldo yang belum tersedia untuk digunakan
          </p>
        </motion.div>

        <motion.div
          variants={fadeUp}
          custom={2}
          className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Total Komisi Platform
              </p>
              <h2 className="mt-3 break-all text-2xl font-black text-[#10233D]">
                {formatRupiah(totalCommission)}
              </h2>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-600">
              <TrendingUp size={20} />
            </div>
          </div>
          <p className="relative mt-3 text-[10.5px] text-slate-400">
            Total komisi berdasarkan data backend
          </p>
        </motion.div>

        <motion.div
          variants={fadeUp}
          custom={3}
          className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />
          <div className="relative flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                Total Pengajuan
              </p>
              <h2 className="mt-3 text-2xl font-black text-[#10233D]">
                {totalRequests}
              </h2>
            </div>
            <div className="rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] p-3 text-[#294A78]">
              <ArrowDownToLine size={20} />
            </div>
          </div>
          <p className="relative mt-3 text-[10.5px] text-slate-400">
            {formatRupiah(totalPayoutAmount)} total nominal pengajuan
          </p>
        </motion.div>
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          {
            status: "PENDING",
            title: "Menunggu",
            color: "text-amber-600",
            icon: Clock3,
          },
          {
            status: "APPROVED",
            title: "Disetujui",
            color: "text-[#294A78]",
            icon: CheckCircle2,
          },
          {
            status: "PROCESSING",
            title: "Diproses",
            color: "text-violet-600",
            icon: RefreshCw,
          },
          {
            status: "PAID",
            title: "Dibayar",
            color: "text-emerald-600",
            icon: CheckCircle2,
          },
          {
            status: "REJECTED",
            title: "Ditolak",
            color: "text-rose-600",
            icon: XCircle,
          },
        ].map((item, idx) => {
          const Icon = item.icon;
          const count = summaryMap[item.status]?.count || 0;
          const isActive = filterStatus === item.status;

          return (
            <motion.button
              key={item.status}
              variants={fadeUp}
              custom={idx}
              type="button"
              onClick={() =>
                setFilterStatus(isActive ? "ALL" : item.status)
              }
              className={`relative overflow-hidden rounded-xl border bg-white p-4 text-left shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(15,23,42,0.08)] ${
                isActive
                  ? "border-[#5275A5]/50 ring-2 ring-[#5275A5]/15"
                  : "border-slate-200/80"
              }`}
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/30 to-transparent" />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                  {item.title}
                </span>
                <Icon size={16} className={item.color} />
              </div>
              <p className="mt-3 text-2xl font-black text-[#10233D]">{count}</p>
              <p className="mt-0.5 text-[10.5px] text-slate-400">Pengajuan</p>
            </motion.button>
          );
        })}
      </section>

      <AnimatePresence>
        {selectedPayout && (
          <motion.section
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/50 to-transparent" />

            <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                    <Eye size={18} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#294A78]">
                      Tinjau Pengajuan
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-[#10233D]">
                      {selectedPayout.request_code}
                    </h2>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {selectedPayout.organizer_name || "Event Organizer"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeReview}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11.5px] font-semibold text-slate-600 shadow-sm transition hover:border-[#5275A5]/40 hover:text-[#10233D] disabled:opacity-50"
                >
                  <X size={14} />
                  Tutup
                </button>
              </div>
            </div>

            <div className="p-5">
              <div className="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-[#5275A5]/15 bg-[#193556]/[0.03] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nominal Pencairan
                  </p>
                  <p className="mt-1 break-all text-sm font-black text-[#10233D]">
                    {formatRupiah(selectedPayout.amount)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Bank Tujuan
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#10233D]">
                    {selectedPayout.bank_name || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nomor Rekening
                  </p>
                  <p className="mt-1 break-all text-sm font-bold text-[#10233D]">
                    {selectedPayout.account_number || "-"}
                  </p>
                </div>
              </div>

              <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nama Pemilik Rekening
                  </p>
                  <p className="mt-1 text-[12.5px] font-semibold text-slate-800">
                    {selectedPayout.account_holder || "-"}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Email Organizer
                  </p>
                  <p className="mt-1 break-all text-[12.5px] font-semibold text-slate-800">
                    {selectedPayout.organizer_email || "-"}
                  </p>
                </div>
              </div>

              <form onSubmit={handleReview} className="space-y-4">
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    Tindakan
                  </label>

                  <div className="flex flex-wrap gap-2">
                    {getAvailableActions(selectedPayout.status).map(
                      (action) => (
                        <button
                          key={action.status}
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            setReviewForm((current) => ({
                              ...current,
                              status: action.status,
                            }))
                          }
                          className={`rounded-xl border px-4 py-2.5 text-[12px] font-bold transition ${
                            reviewForm.status === action.status
                              ? "border-[#294A78] bg-gradient-to-b from-[#10233D] to-[#193556] text-white shadow-md"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#5275A5]/40 hover:bg-slate-50"
                          }`}
                        >
                          {action.label}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {reviewForm.status === "REJECTED" && (
                  <div>
                    <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                      Alasan Penolakan
                    </label>
                    <textarea
                      rows={3}
                      value={reviewForm.rejection_reason}
                      onChange={(event) =>
                        setReviewForm((current) => ({
                          ...current,
                          rejection_reason: event.target.value,
                        }))
                      }
                      placeholder="Tuliskan alasan penolakan pengajuan..."
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15"
                      required
                    />
                  </div>
                )}

                {reviewForm.status === "PAID" && (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Referensi Transfer
                      </label>
                      <input
                        type="text"
                        value={reviewForm.transfer_reference}
                        onChange={(event) =>
                          setReviewForm((current) => ({
                            ...current,
                            transfer_reference: event.target.value,
                          }))
                        }
                        placeholder="Nomor referensi transfer"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                        Bukti Transfer (URL)
                      </label>
                      <input
                        type="url"
                        value={reviewForm.proof_file}
                        onChange={(event) =>
                          setReviewForm((current) => ({
                            ...current,
                            proof_file: event.target.value,
                          }))
                        }
                        placeholder="https://..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-[12.5px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15"
                      />
                    </div>
                  </div>
                )}

                {reviewForm.status && (
                  <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={closeReview}
                      disabled={saving}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-[12px] font-semibold text-slate-600 transition hover:bg-slate-50"
                    >
                      Batal
                    </button>

                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-5 py-2.5 text-[12px] font-bold text-white shadow-md transition hover:from-[#193556] hover:to-[#294A78] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {saving ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      Simpan Perubahan
                    </button>
                  </div>
                )}
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                <ReceiptText size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#10233D]">
                  Daftar Pengajuan Pencairan
                </h2>
                <p className="mt-0.5 text-[11.5px] text-slate-500">
                  Seluruh permintaan pencairan dana dari Event Organizer.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Cari kode, EO, bank..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15 sm:w-64"
                />
              </div>

              <div className="relative">
                <Filter
                  size={13}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <select
                  value={filterStatus}
                  onChange={(event) => setFilterStatus(event.target.value)}
                  className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-[12px] font-medium text-slate-600 outline-none transition focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15 sm:w-48"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="PENDING">Menunggu Review</option>
                  <option value="APPROVED">Disetujui</option>
                  <option value="PROCESSING">Diproses</option>
                  <option value="PAID">Dibayar</option>
                  <option value="REJECTED">Ditolak</option>
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>
          </div>
        </div>

        {filteredPayouts.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
              <FileText size={24} />
            </div>
            <h3 className="mt-4 text-[13.5px] font-semibold text-[#10233D]">
              Tidak ada pengajuan ditemukan
            </h3>
            <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-slate-400">
              Coba ubah kata kunci pencarian atau filter status.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[1050px]">
                <thead>
                  <tr className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    <th className="px-5 py-4">Pengajuan</th>
                    <th className="px-5 py-4">Event Organizer</th>
                    <th className="px-5 py-4">Rekening Tujuan</th>
                    <th className="px-5 py-4">Nominal</th>
                    <th className="px-5 py-4">Tanggal</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-right">Tindakan</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredPayouts.map((item) => {
                    const status = getStatus(item.status);
                    const StatusIcon = status.icon;
                    const actions = getAvailableActions(item.status);

                    return (
                      <tr
                        key={item.id}
                        className="text-[12px] transition hover:bg-[#193556]/[0.02]"
                      >
                        <td className="px-5 py-4">
                          <p className="font-bold text-[#10233D]">
                            {item.request_code || "-"}
                          </p>
                          <p className="mt-1 text-[10.5px] text-slate-400">
                            ID #{item.id}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                              <UserRound size={16} />
                            </div>
                            <div className="min-w-0">
                              <p className="max-w-[180px] truncate font-semibold text-[#10233D]">
                                {item.organizer_name || "-"}
                              </p>
                              <p className="max-w-[180px] truncate text-[10.5px] text-slate-400">
                                {item.organizer_email || "-"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-semibold text-[#10233D]">
                            {item.bank_name || "-"}
                          </p>
                          <p className="mt-1 text-[10.5px] text-slate-500">
                            {item.account_number || "-"}
                          </p>
                          <p className="mt-0.5 text-[10.5px] text-slate-400">
                            {item.account_holder || "-"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="whitespace-nowrap font-bold text-[#10233D]">
                            {formatRupiah(item.amount)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="whitespace-nowrap text-[11px] text-slate-600">
                            {formatDate(item.requested_at)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                          >
                            <StatusIcon size={12} />
                            {status.label}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openReview(item)}
                              title="Lihat detail"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-[#5275A5]/40 hover:bg-[#193556]/[0.04] hover:text-[#294A78]"
                            >
                              <Eye size={15} />
                            </button>

                            {actions.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  openReview(item, actions[0].status)
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-b from-[#10233D] to-[#193556] px-3 py-2 text-[10.5px] font-bold text-white shadow-sm transition hover:from-[#193556] hover:to-[#294A78]"
                              >
                                Tinjau
                                <ArrowUpRight size={11} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 lg:hidden">
              {filteredPayouts.map((item) => {
                const status = getStatus(item.status);
                const StatusIcon = status.icon;
                const actions = getAvailableActions(item.status);

                return (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-bold text-[#10233D]">
                          {item.request_code || "-"}
                        </p>
                        <p className="mt-1 truncate text-[11px] text-slate-500">
                          {item.organizer_name || "-"}
                        </p>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[9.5px] font-bold ${status.className}`}
                      >
                        <StatusIcon size={11} />
                        {status.label}
                      </span>
                    </div>

                    <div className="rounded-xl border border-[#5275A5]/15 bg-[#193556]/[0.03] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Nominal pencairan
                      </p>
                      <p className="mt-1 break-all text-lg font-black text-[#10233D]">
                        {formatRupiah(item.amount)}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-[10px] text-slate-400">Bank</p>
                          <p className="mt-1 text-[11px] font-semibold text-[#10233D]">
                            {item.bank_name || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">
                            Nomor Rekening
                          </p>
                          <p className="mt-1 break-all text-[11px] font-semibold text-[#10233D]">
                            {item.account_number || "-"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <p className="text-[10.5px] text-slate-400">
                        {formatDate(item.requested_at)}
                      </p>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openReview(item)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-[10.5px] font-semibold text-slate-600"
                        >
                          Detail
                        </button>

                        {actions.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              openReview(item, actions[0].status)
                            }
                            className="rounded-lg bg-gradient-to-b from-[#10233D] to-[#193556] px-3 py-2 text-[10.5px] font-bold text-white"
                          >
                            Tinjau
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center">
          <p>
            Menampilkan{" "}
            <span className="font-bold text-[#10233D]">
              {filteredPayouts.length}
            </span>{" "}
            dari{" "}
            <span className="font-bold text-[#10233D]">
              {payouts.length}
            </span>{" "}
            pengajuan
          </p>
          <p>Data dibatasi maksimal 300 pengajuan sesuai backend.</p>
        </div>
      </section>

      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/20 bg-gradient-to-br from-[#193556]/[0.05] via-white to-[#193556]/[0.03] p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#5275A5]/10 blur-2xl" />

        <div className="relative flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#5275A5]/30 bg-[#193556]/[0.08] text-[#294A78]">
            <Info size={16} />
          </div>
          <div>
            <p className="text-[12px] font-bold text-[#10233D]">
              Informasi Pengelolaan Pencairan
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
              Pengajuan yang ditolak akan mengembalikan saldo yang sebelumnya
              ditahan sesuai mekanisme backend. Status dibayar hanya boleh
              diberikan setelah proses transfer dilakukan dan nomor referensi
              atau bukti transfer diisi.
            </p>
          </div>
        </div>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-4 flex justify-center px-4">
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-[#5275A5]/20 bg-white/95 px-3.5 py-2 text-[10.5px] font-semibold text-slate-500 shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-b from-[#294A78] to-[#8AB4F8]" />
          TicketVerse · Super Admin Keuangan
        </div>
      </div>
    </motion.div>
  );
}