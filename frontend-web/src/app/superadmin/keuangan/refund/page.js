"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  XCircle,
  Banknote,
  ChevronDown,
} from "lucide-react";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000")
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");
const REFUND_API = `${API_BASE}/api/refunds`;

const STATUS_META = {
  PENDING: {
    label: "Menunggu Review",
    badge: "bg-[#EAF1FB] text-[#1E3A6E] border-[#C7D8F0]",
    dot: "bg-[#3B6FB6]",
  },
  APPROVED: {
    label: "Disetujui",
    badge: "bg-[#E6EFFA] text-[#1B3B6F] border-[#B9CDEB]",
    dot: "bg-[#2F5C9E]",
  },
  REJECTED: {
    label: "Ditolak",
    badge: "bg-[#E8EDF5] text-[#334A6B] border-[#C2CEDF]",
    dot: "bg-[#5B7295]",
  },
  REFUNDED: {
    label: "Dana Dikembalikan",
    badge: "bg-[#E3ECF8] text-[#12315F] border-[#AFC6E7]",
    dot: "bg-[#183E76]",
  },
};

const rupiah = (v) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(v) || 0);

const dateText = (v) =>
  v
    ? new Date(v).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";

export default function SuperAdminRefundPage() {
  const [rows, setRows] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [refundReference, setRefundReference] = useState("");

  const getToken = () =>
    typeof window !== "undefined"
      ? localStorage.getItem("token") || localStorage.getItem("accessToken")
      : null;

  const loadRefunds = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const token = getToken();
      if (!token)
        throw new Error(
          "Sesi login tidak ditemukan. Silakan login sebagai Super Admin."
        );
      const url =
        filter === "ALL"
          ? REFUND_API
          : `${REFUND_API}?status=${encodeURIComponent(filter)}`;
      const response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401)
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      if (!response.ok || data.success === false)
        throw new Error(data.message || "Gagal mengambil daftar refund.");
      setRows(Array.isArray(data.refunds) ? data.refunds : []);
    } catch (err) {
      setError(err.message || "Gagal memuat data refund.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    loadRefunds();
  }, [loadRefunds]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      pending: rows.filter((x) => x.status === "PENDING").length,
      approved: rows.filter((x) => x.status === "APPROVED").length,
      refunded: rows.filter((x) => x.status === "REFUNDED").length,
      amount: rows.reduce((sum, x) => sum + Number(x.amount || 0), 0),
    }),
    [rows]
  );

  const visibleRows = useMemo(
    () =>
      rows.filter((row) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          [
            row.order_code,
            row.customer_name,
            row.customer_email,
            row.event_name,
          ].some((v) => String(v || "").toLowerCase().includes(q))
        );
      }),
    [rows, search]
  );

  const review = async (id, status) => {
    if (status === "REJECTED" && rejectReason.trim().length < 5) {
      setError("Alasan penolakan minimal 5 karakter.");
      return;
    }
    try {
      setBusyId(id);
      setError("");
      setSuccess("");
      const response = await fetch(`${REFUND_API}/${id}/review`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          rejection_reason:
            status === "REJECTED" ? rejectReason.trim() : "",
          admin_note: adminNote.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false)
        throw new Error(data.message || "Gagal memproses refund.");
      setSuccess(data.message || "Pengajuan berhasil diperbarui.");
      setRejectReason("");
      setAdminNote("");
      setExpandedId(null);
      await loadRefunds();
    } catch (err) {
      setError(err.message || "Gagal memproses refund.");
    } finally {
      setBusyId(null);
    }
  };

  const complete = async (id) => {
    if (!refundReference.trim()) {
      setError("Nomor referensi pengembalian dana wajib diisi.");
      return;
    }
    try {
      setBusyId(id);
      setError("");
      setSuccess("");
      const response = await fetch(`${REFUND_API}/${id}/complete`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${getToken()}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ refund_reference: refundReference.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false)
        throw new Error(data.message || "Gagal menyelesaikan refund.");
      setSuccess(data.message || "Refund selesai dicatat.");
      setRefundReference("");
      setExpandedId(null);
      await loadRefunds();
    } catch (err) {
      setError(err.message || "Gagal menyelesaikan refund.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="w-full space-y-6 text-[#0F2A55]">
      <header className="flex flex-col gap-4 rounded-[22px] border border-[#C9D6EA] bg-gradient-to-br from-[#0B2545] via-[#123662] to-[#1A4A82] p-6 text-white shadow-[0_10px_40px_rgba(11,37,69,0.25)] sm:flex-row sm:items-center sm:justify-between sm:p-7">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#CFE0F6]">
            <ShieldCheck size={13} />
            Manajemen Transaksi
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight sm:text-3xl">
            Pengelolaan Refund
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[#BBD0EA]">
            Periksa pengajuan, berikan keputusan, dan catat pengembalian dana
            customer dengan rapi.
          </p>
        </div>
        <button
          onClick={loadRefunds}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Perbarui Data
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-[#BFD0E8] bg-[#EAF1FB] px-4 py-3 text-sm text-[#1E3A6E]">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-[#B9CDEB] bg-[#E6EFFA] px-4 py-3 text-sm text-[#12315F]">
          <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
          {success}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard title="Total Pengajuan" value={stats.total} icon={FileText} />
        <StatCard title="Menunggu Review" value={stats.pending} icon={Clock3} />
        <StatCard title="Disetujui" value={stats.approved} icon={CheckCircle2} />
        <StatCard
          title="Dana Dikembalikan"
          value={stats.refunded}
          icon={RotateCcw}
        />
        <StatCard
          title="Total Nominal"
          value={rupiah(stats.amount)}
          icon={Banknote}
          compact
        />
      </section>

      <section className="overflow-hidden rounded-[22px] border border-[#C9D6EA] bg-white shadow-[0_8px_30px_rgba(15,42,85,0.06)]">
        <div className="flex flex-col gap-3 border-b border-[#E2E9F3] bg-[#F5F8FC] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-extrabold text-[#0F2A55]">
              Daftar Pengajuan Refund
            </h2>
            <p className="mt-1 text-xs text-[#5B7295]">
              Pilih pengajuan untuk melihat detail dan tindakan.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8FA4C4]"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode / customer..."
                className="h-10 w-full rounded-xl border border-[#C9D6EA] bg-white pl-9 pr-3 text-sm text-[#0F2A55] outline-none focus:border-[#1A4A82] sm:w-60"
              />
            </div>
            <div className="relative">
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-[#C9D6EA] bg-white pl-3 pr-9 text-sm font-semibold text-[#0F2A55] outline-none focus:border-[#1A4A82] sm:w-48"
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">Menunggu Review</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Ditolak</option>
                <option value="REFUNDED">Dana Dikembalikan</option>
              </select>
              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#8FA4C4]"
              />
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-[#5B7295]">
            <Loader2 size={18} className="animate-spin" /> Memuat pengajuan
            refund...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3F9] text-[#1A4A82]">
              <FileText size={24} />
            </div>
            <h3 className="mt-4 font-bold text-[#0F2A55]">
              Belum ada pengajuan refund
            </h3>
            <p className="mt-1 text-sm text-[#5B7295]">
              Pengajuan dari customer akan tampil di bagian ini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E9F3]">
            {visibleRows.map((row) => {
              const meta = STATUS_META[row.status] || STATUS_META.PENDING;
              const open = expandedId === row.id;
              return (
                <article key={row.id} className="p-4 sm:p-5">
                  <button
                    type="button"
                    onClick={() => {
                      setExpandedId(open ? null : row.id);
                      setError("");
                    }}
                    className="grid w-full gap-3 text-left md:grid-cols-[1.2fr_1fr_1fr_auto] md:items-center"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8FA4C4]">
                        Kode Pesanan
                      </p>
                      <p className="mt-1 truncate text-sm font-extrabold text-[#0F2A55]">
                        {row.order_code || `Order #${row.order_id}`}
                      </p>
                      <p className="mt-1 truncate text-xs text-[#5B7295]">
                        {row.event_name || "Nama acara tidak tersedia"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8FA4C4]">
                        Customer
                      </p>
                      <p className="mt-1 truncate text-sm font-bold text-[#0F2A55]">
                        {row.customer_name || "Customer"}
                      </p>
                      <p className="truncate text-xs text-[#5B7295]">
                        {row.customer_email || "-"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#8FA4C4]">
                        Nominal Refund
                      </p>
                      <p className="mt-1 text-sm font-extrabold text-[#0F2A55]">
                        {rupiah(row.amount)}
                      </p>
                      <span
                        className={`mt-1 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${meta.badge}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 md:justify-end">
                      <span className="text-xs text-[#8FA4C4]">
                        {dateText(row.requested_at)}
                      </span>
                      <ChevronDown
                        size={17}
                        className={`text-[#8FA4C4] transition ${
                          open ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {open && (
                    <div className="mt-4 rounded-2xl border border-[#D6E1F0] bg-[#F5F8FC] p-4 sm:p-5">
                      <div className="grid gap-4 md:grid-cols-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8FA4C4]">
                            Alasan Customer
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#0F2A55]">
                            {row.reason}
                          </p>
                          <p className="mt-3 text-xs text-[#5B7295]">
                            Diajukan: {dateText(row.requested_at)}
                          </p>
                          {row.reviewed_at && (
                            <p className="mt-1 text-xs text-[#5B7295]">
                              Ditinjau: {dateText(row.reviewed_at)}
                            </p>
                          )}
                        </div>
                        <div className="rounded-xl border border-[#D6E1F0] bg-white p-4">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#8FA4C4]">
                            Ringkasan Pengembalian
                          </p>
                          <p className="mt-1 text-xl font-black text-[#0F2A55]">
                            {rupiah(row.amount)}
                          </p>
                          <p className="mt-1 text-xs text-[#5B7295]">
                            Status: {meta.label}
                          </p>
                          {row.refund_reference && (
                            <p className="mt-2 break-all text-xs text-[#5B7295]">
                              Referensi:{" "}
                              <b className="text-[#0F2A55]">
                                {row.refund_reference}
                              </b>
                            </p>
                          )}
                          {row.rejection_reason && (
                            <p className="mt-2 text-xs text-[#334A6B]">
                              Alasan ditolak: {row.rejection_reason}
                            </p>
                          )}
                          {row.admin_note && (
                            <p className="mt-2 text-xs text-[#5B7295]">
                              Catatan: {row.admin_note}
                            </p>
                          )}
                        </div>
                      </div>

                      {row.status === "PENDING" && (
                        <div className="mt-4 space-y-3 border-t border-[#D6E1F0] pt-4">
                          <label className="block">
                            <span className="mb-1 block text-xs font-bold text-[#0F2A55]">
                              Catatan Super Admin (opsional)
                            </span>
                            <textarea
                              value={adminNote}
                              onChange={(e) => setAdminNote(e.target.value)}
                              rows={2}
                              className="w-full rounded-xl border border-[#C9D6EA] bg-white px-3 py-2.5 text-sm text-[#0F2A55] outline-none focus:border-[#1A4A82]"
                              placeholder="Catatan pemeriksaan..."
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1 block text-xs font-bold text-[#0F2A55]">
                              Alasan penolakan (wajib jika ditolak)
                            </span>
                            <textarea
                              value={rejectReason}
                              onChange={(e) => setRejectReason(e.target.value)}
                              rows={2}
                              className="w-full rounded-xl border border-[#C9D6EA] bg-white px-3 py-2.5 text-sm text-[#0F2A55] outline-none focus:border-[#1A4A82]"
                              placeholder="Tuliskan alasan jika pengajuan ditolak..."
                            />
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                            <button
                              disabled={busyId === row.id}
                              onClick={() => review(row.id, "REJECTED")}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#B9CDEB] bg-white px-4 py-2.5 text-sm font-bold text-[#1B3B6F] transition hover:bg-[#E6EFFA] disabled:opacity-50"
                            >
                              <XCircle size={16} /> Tolak Pengajuan
                            </button>
                            <button
                              disabled={busyId === row.id}
                              onClick={() => review(row.id, "APPROVED")}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2A55] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A4A82] disabled:opacity-50"
                            >
                              {busyId === row.id ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={16} />
                              )}{" "}
                              Setujui Refund
                            </button>
                          </div>
                        </div>
                      )}

                      {row.status === "APPROVED" && (
                        <div className="mt-4 space-y-3 border-t border-[#D6E1F0] pt-4">
                          <div className="rounded-xl border border-[#B9CDEB] bg-[#E6EFFA] p-3 text-xs leading-relaxed text-[#1B3B6F]">
                            Pengajuan telah disetujui. Lakukan pengembalian dana
                            melalui metode pembayaran/transfer secara manual
                            terlebih dahulu. Setelah dana benar-benar diterima
                            customer, catat nomor referensinya di bawah.
                          </div>
                          <label className="block">
                            <span className="mb-1 block text-xs font-bold text-[#0F2A55]">
                              Nomor Referensi Pengembalian Dana
                            </span>
                            <input
                              value={refundReference}
                              onChange={(e) =>
                                setRefundReference(e.target.value)
                              }
                              placeholder="Contoh: REFUND-BANK-2026-001"
                              className="h-11 w-full rounded-xl border border-[#C9D6EA] bg-white px-3 text-sm text-[#0F2A55] outline-none focus:border-[#1A4A82]"
                            />
                          </label>
                          <div className="flex justify-end">
                            <button
                              disabled={busyId === row.id}
                              onClick={() => complete(row.id)}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F2A55] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A4A82] disabled:opacity-50"
                            >
                              {busyId === row.id ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={16} />
                              )}{" "}
                              Tandai Dana Sudah Dikembalikan
                            </button>
                          </div>
                        </div>
                      )}

                      {row.status === "REFUNDED" && (
                        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#AFC6E7] bg-[#E3ECF8] p-3 text-xs font-semibold text-[#12315F]">
                          <CheckCircle2 size={16} /> Refund telah selesai
                          dicatat.
                        </div>
                      )}

                      {row.status === "REJECTED" && (
                        <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#C2CEDF] bg-[#E8EDF5] p-3 text-xs font-semibold text-[#334A6B]">
                          <XCircle size={16} /> Pengajuan ini telah ditolak.
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <p className="pb-2 text-center text-[11px] leading-relaxed text-[#8FA4C4]">
        Pastikan dana benar-benar sudah dikembalikan sebelum menandai status
        sebagai Dana Dikembalikan.
      </p>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, compact = false }) {
  return (
    <div className="rounded-2xl border border-[#C9D6EA] bg-white p-4 shadow-[0_4px_18px_rgba(15,42,85,0.04)] transition hover:border-[#AFC6E7]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5B7295]">{title}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF1FB] text-[#1A4A82]">
          <Icon size={17} />
        </span>
      </div>
      <p
        className={`mt-3 font-black tracking-tight text-[#0F2A55] ${
          compact ? "text-lg" : "text-2xl"
        }`}
      >
        {value}
      </p>
    </div>
  );
}