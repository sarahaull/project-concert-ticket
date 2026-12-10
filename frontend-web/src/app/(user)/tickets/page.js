"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  Ticket,
  CalendarDays,
  Clock10,
  MapPin,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Eye,
  Download,
  Loader2,
  AlertCircle,
  RefreshCw,
  ChevronRight,
  TicketCheck,
  TicketX,
  Sparkles,
  ImageOff,
  Armchair,
  Hash,
  Music2,
  Copy,
  Check,
  RotateCcw,
  Wallet,
  FileText,
  X,
  Info,
  Receipt,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

const TICKETS_ENDPOINT = `${API_BASE}/api/tickets`;
const REFUNDS_ENDPOINT = `${API_BASE}/api/refunds`;

const formatRupiah = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));

const formatDate = (date) => {
  if (!date) return "-";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(parsedDate);
};

const formatShortDate = (date) => {
  if (!date) return "-";
  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(parsedDate);
};

const formatTime = (time) => {
  if (!time) return "-";
  const value = String(time);
  return value.length >= 5 ? value.substring(0, 5) : value;
};

const normalizeStatus = (status) =>
  String(status || "").trim().toUpperCase();

const getTicketStatus = (ticket) => {
  const paymentStatus = String(ticket.payment_status || "")
    .trim()
    .toLowerCase();

  const checkIn = String(ticket.check_in || "")
    .trim()
    .toLowerCase();

  if (["cancelled", "canceled", "failed", "deny"].includes(paymentStatus)) {
    return "cancelled";
  }

  if (paymentStatus === "expired") return "expired";

  if (["paid", "success", "settlement"].includes(paymentStatus)) {
    return checkIn === "sudah" ? "used" : "active";
  }

  if (paymentStatus === "pending") return "pending";

  return "unknown";
};

const getPosterUrl = (ticket) => {
  const candidates = [
    ticket.poster,
    ticket.event_poster,
    ticket.event_image,
    ticket.image,
    ticket.poster_url,
    ticket.event_poster_url,
    ticket.cover,
    ticket.cover_url,
    ticket.banner,
    ticket.banner_url,
    ticket.thumbnail,
    ticket.event_thumbnail,
  ];

  const found = candidates.find(
    (value) => typeof value === "string" && value.trim() !== ""
  );

  if (!found) return null;

  const value = found.trim();

  if (/^https?:\/\//i.test(value) || value.startsWith("data:")) {
    return value;
  }

  if (value.startsWith("/")) {
    return `${API_BASE}${value}`;
  }

  const filename = value.replace(/^uploads[\\/]/i, "");
  return `${API_BASE}/uploads/${filename}`;
};

const getSeatLabel = (ticket) => {
  const section = ticket.section_name || ticket.section_code || "";
  const row = ticket.seat_row || "";
  const number = ticket.seat_number || "";

  if (!section && !row && !number) return null;

  return {
    section: section || "Section tidak tersedia",
    row: row || "-",
    number: number || "-",
  };
};

const getTicketPrice = (ticket) => {
  const price = Number(ticket.price || 0);
  if (price > 0) return price;

  const subtotal = Number(ticket.subtotal || 0);
  const quantity = Number(ticket.quantity || 1);

  if (subtotal > 0 && quantity > 0) {
    return subtotal / quantity;
  }

  return 0;
};

const getRefundOrderId = (ticket) =>
  ticket.order_id || ticket.orderId || ticket.order?.id || null;

const getRefundStatus = (refund) =>
  normalizeStatus(refund?.status || refund?.refund_status);

const getRefundStatusConfig = (status) => {
  const configs = {
    PENDING: {
      label: "Menunggu Review",
      bg: "bg-amber-50",
      text: "text-amber-700",
      border: "border-amber-200",
      icon: Clock,
    },
    APPROVED: {
      label: "Disetujui",
      bg: "bg-blue-50",
      text: "text-blue-700",
      border: "border-blue-200",
      icon: CheckCircle2,
    },
    PROCESSING: {
      label: "Pengembalian Diproses",
      bg: "bg-indigo-50",
      text: "text-indigo-700",
      border: "border-indigo-200",
      icon: RefreshCw,
    },
    REFUNDED: {
      label: "Dana Dikembalikan",
      bg: "bg-emerald-50",
      text: "text-emerald-700",
      border: "border-emerald-200",
      icon: CheckCircle2,
    },
    REJECTED: {
      label: "Pengajuan Ditolak",
      bg: "bg-rose-50",
      text: "text-rose-700",
      border: "border-rose-200",
      icon: XCircle,
    },
  };

  return configs[status] || {
    label: status || "Status Tidak Tersedia",
    bg: "bg-slate-50",
    text: "text-slate-600",
    border: "border-slate-200",
    icon: AlertCircle,
  };
};

const isEventNotPassed = (ticket) => {
  if (!ticket.event_date) return false;
  const date = new Date(ticket.event_date);
  if (Number.isNaN(date.getTime())) return false;

  const time = String(ticket.event_time || "23:59:59");
  const parts = time.split(":");

  date.setHours(
    Number(parts[0] || 23),
    Number(parts[1] || 59),
    Number(parts[2] || 59),
    0
  );

  return date.getTime() > Date.now();
};

const getRefundEligibility = (ticket, refund) => {
  if (refund) {
    return {
      allowed: false,
      reason: "Pesanan ini sudah memiliki pengajuan refund.",
    };
  }

  if (!getRefundOrderId(ticket)) {
    return { allowed: false, reason: "ID pesanan tidak tersedia." };
  }

  if (getTicketStatus(ticket) !== "active") {
    return {
      allowed: false,
      reason: "Tiket harus sudah dibayar dan belum digunakan.",
    };
  }

  if (!isEventNotPassed(ticket)) {
    return {
      allowed: false,
      reason: "Refund hanya tersedia sebelum acara berlangsung.",
    };
  }

  return { allowed: true, reason: "" };
};

const StatusBadge = ({ status }) => {
  const statusMap = {
    active: { label: "Aktif", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200", icon: CheckCircle2 },
    used: { label: "Sudah Digunakan", bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200", icon: TicketCheck },
    expired: { label: "Kadaluarsa", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200", icon: XCircle },
    cancelled: { label: "Dibatalkan", bg: "bg-slate-50", text: "text-slate-600", border: "border-slate-200", icon: XCircle },
    pending: { label: "Menunggu Pembayaran", bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200", icon: Clock },
    unknown: { label: "Status Tidak Tersedia", bg: "bg-slate-50", text: "text-slate-600", border: "border-slate-200", icon: AlertCircle },
  };

  const config = statusMap[status] || statusMap.unknown;
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${config.bg} ${config.text} ${config.border}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
};

const RefundStatusBadge = ({ status }) => {
  const config = getRefundStatusConfig(status);
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${config.bg} ${config.text} ${config.border}`}>
      <Icon className="h-3 w-3" />
      {config.label}
    </span>
  );
};

const PosterImage = ({ ticket }) => {
  const [imageError, setImageError] = useState(false);
  const posterUrl = getPosterUrl(ticket);

  if (!posterUrl || imageError) {
    return (
      <div className="absolute inset-0 bg-gradient-to-br from-[#112250] via-[#3B507D] to-[#112250]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.15),transparent_40%)]" />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 backdrop-blur-md">
            <ImageOff className="h-5 w-5 text-white" />
          </div>
          <p className="line-clamp-2 text-xs font-bold text-white">
            {ticket.event_name || "Event"}
          </p>
          <p className="mt-1 text-[9px] font-medium uppercase tracking-widest text-white/60">
            TicketVerse
          </p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={posterUrl}
      alt={ticket.event_name || "Poster Event"}
      className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
      onError={() => setImageError(true)}
    />
  );
};

const SeatInformation = ({ ticket }) => {
  const seat = getSeatLabel(ticket);

  return (
    <div className="rounded-xl border border-[#E5C27A]/40 bg-gradient-to-br from-[#FFFDF7] to-[#F8F5EC] p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-[#112250] text-white">
            <Armchair className="h-3 w-3" />
          </div>
          <div>
            <p className="text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">
              Posisi Tempat Duduk
            </p>
            <p className="text-xs font-bold text-[#112250]">
              {seat ? "Kursi Anda" : "Informasi kursi"}
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#E5C27A]/50 bg-white px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#92713A]">
          {seat ? "Terdaftar" : "General"}
        </span>
      </div>

      {seat ? (
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded border border-[#E5C27A]/30 bg-white p-2">
            <p className="text-[8px] font-bold uppercase tracking-wider text-[#9B907F]">Section</p>
            <p className="mt-0.5 truncate text-xs font-black text-[#112250]">{seat.section}</p>
          </div>
          <div className="rounded border border-[#E5C27A]/30 bg-white p-2">
            <p className="text-[8px] font-bold uppercase tracking-wider text-[#9B907F]">Baris</p>
            <p className="mt-0.5 text-xs font-black text-[#112250]">{seat.row}</p>
          </div>
          <div className="rounded border border-[#E5C27A]/30 bg-white p-2">
            <p className="text-[8px] font-bold uppercase tracking-wider text-[#9B907F]">Nomor</p>
            <p className="mt-0.5 text-xs font-black text-[#112250]">{seat.number}</p>
          </div>
        </div>
      ) : (
        <div className="rounded border border-dashed border-[#D8D0C4] bg-white/70 px-2.5 py-2">
          <p className="text-[11px] font-semibold text-[#3B507D]">
            Tiket ini tidak memiliki nomor kursi khusus.
          </p>
          <p className="mt-0.5 text-[9px] leading-4 text-[#9B907F]">
            Kemungkinan tiket menggunakan area berdiri atau tempat duduk bebas.
          </p>
        </div>
      )}
    </div>
  );
};

const RefundInformation = ({ refund }) => {
  if (!refund) return null;

  const status = getRefundStatus(refund);
  const amount = refund.refund_amount ?? refund.amount ?? refund.total_refund ?? refund.total_amount ?? refund.order?.total_price ?? 0;
  const reason = refund.reason || refund.refund_reason || "-";
  const rejectionReason = refund.rejection_reason || refund.admin_note || refund.review_note || "";
  const reference = refund.refund_reference || refund.reference_number || refund.reference || "";
  const createdAt = refund.created_at || refund.requested_at;
  const updatedAt = refund.updated_at || refund.completed_at;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-[#D8D0C4]/50 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8D0C4]/40 bg-[#F7F8FA] px-3 py-2">
        <div className="flex items-center gap-1.5">
          <div className="flex h-6 w-6 items-center justify-center rounded bg-[#112250] text-white">
            <RotateCcw className="h-3 w-3" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-[#112250]">Informasi Refund</p>
            <p className="text-[9px] text-[#9B907F]">Riwayat pengembalian dana</p>
          </div>
        </div>
        <RefundStatusBadge status={status} />
      </div>

      <div className="space-y-2 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-[#9B907F]">Nominal pengembalian</span>
          <span className="text-xs font-black text-[#112250]">{formatRupiah(amount)}</span>
        </div>

        <div className="flex items-start justify-between gap-2">
          <span className="text-[10px] text-[#9B907F]">Tanggal pengajuan</span>
          <span className="text-right text-[10px] font-semibold text-[#3B507D]">{formatDate(createdAt)}</span>
        </div>

        <div>
          <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">Alasan Refund</p>
          <p className="rounded bg-[#F7F8FA] p-2 text-[10px] leading-4 text-[#3B507D]">{reason}</p>
        </div>

        {status === "REJECTED" && rejectionReason && (
          <div className="rounded border border-rose-200 bg-rose-50 p-2">
            <div className="mb-1 flex items-center gap-1 text-rose-700">
              <AlertCircle className="h-3 w-3" />
              <span className="text-[9px] font-bold uppercase tracking-wider">Alasan Penolakan</span>
            </div>
            <p className="text-[10px] leading-4 text-rose-700">{rejectionReason}</p>
          </div>
        )}

        {reference && (
          <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
            <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-700">Nomor Referensi</p>
            <p className="mt-0.5 break-all font-mono text-[10px] font-bold text-emerald-800">{reference}</p>
          </div>
        )}
      </div>
    </div>
  );
};

const RefundForm = ({ ticket, refund, onSubmit, submitting, onCancel }) => {
  const [reason, setReason] = useState("");
  const eligibility = getRefundEligibility(ticket, refund);
  const orderId = getRefundOrderId(ticket);

  const orderAmount = Number(
    ticket.order_total_price || ticket.total_price || ticket.order?.total_price || ticket.subtotal || getTicketPrice(ticket)
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    if (reason.trim().length < 5) {
      alert("Alasan refund minimal 5 karakter.");
      return;
    }
    onSubmit({ orderId, reason: reason.trim() });
  };

  if (!eligibility.allowed) {
    return (
      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <div className="flex items-start gap-2">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <p className="text-[10px] leading-4 text-amber-800">{eligibility.reason}</p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 rounded-xl border border-[#E5C27A]/50 bg-[#FFFDF7] p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <div className="flex h-7 w-7 items-center justify-center rounded bg-[#112250] text-white">
            <RotateCcw className="h-3.5 w-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#112250]">Ajukan Pengembalian Dana</h4>
            <p className="text-[9px] text-[#9B907F]">Formulir permohonan refund</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="flex h-6 w-6 items-center justify-center rounded text-[#9B907F] transition hover:bg-white hover:text-[#112250]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-3 rounded border border-[#E5C27A]/40 bg-white p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Wallet className="h-3.5 w-3.5 text-[#92713A]" />
            <span className="text-[10px] font-semibold text-[#3B507D]">Estimasi pengembalian</span>
          </div>
          <span className="text-xs font-black text-[#112250]">{formatRupiah(orderAmount)}</span>
        </div>
        <p className="mt-1 text-[9px] leading-4 text-[#9B907F]">Nominal final mengikuti total pesanan yang diverifikasi.</p>
      </div>

      <label className="mb-1 block text-[10px] font-bold text-[#112250]">Alasan Pengajuan Refund</label>
      <textarea
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={3}
        maxLength={1000}
        placeholder="Tuliskan alasan pengajuan pengembalian dana..."
        disabled={submitting}
        className="w-full resize-none rounded border border-[#D8D0C4]/60 bg-white px-3 py-2 text-[11px] text-[#112250] outline-none transition placeholder:text-[#9B907F] focus:border-[#112250] focus:ring-2 focus:ring-[#112250]/10 disabled:opacity-60"
      />

      <div className="mt-1 flex items-center justify-between">
        <p className="text-[9px] text-[#9B907F]">Minimal 5 karakter</p>
        <p className="text-[9px] text-[#9B907F]">{reason.length}/1000</p>
      </div>

      <div className="mt-3 flex items-start gap-1.5 rounded border border-amber-200 bg-amber-50 p-2">
        <Info className="mt-0.5 h-3 w-3 shrink-0 text-amber-600" />
        <p className="text-[9px] leading-4 text-amber-800">
          Setelah diajukan, permohonan akan diperiksa oleh Super Admin.
        </p>
      </div>

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="rounded border border-[#D8D0C4]/60 bg-white px-3 py-1.5 text-[10px] font-bold text-[#3B507D] transition hover:bg-[#F7F8FA] disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          disabled={submitting || reason.trim().length < 5}
          className="inline-flex items-center gap-1.5 rounded bg-gradient-to-r from-[#112250] to-[#3B507D] px-3 py-1.5 text-[10px] font-bold text-white transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-3 w-3 animate-spin" /> : <RotateCcw className="h-3 w-3" />}
          Kirim Pengajuan
        </button>
      </div>
    </form>
  );
};

const TicketCard = ({ ticket, refund, onRequestRefund, submittingRefund }) => {
  const status = getTicketStatus(ticket);
  const price = getTicketPrice(ticket);

  const [copied, setCopied] = useState(false);
  const [showRefundForm, setShowRefundForm] = useState(false);

  const refundStatus = getRefundStatus(refund);
  const refunded = refundStatus === "REFUNDED";

  const handleDownload = () => {
    if (refunded || (status !== "active" && status !== "used")) return;
    const qrValue = ticket.qr_code || ticket.ticket_code;
    if (!qrValue) {
      alert("QR Code tiket belum tersedia.");
      return;
    }
    const qrUrl = "https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=" + encodeURIComponent(qrValue);
    window.open(qrUrl, "_blank", "noopener,noreferrer");
  };

  const handleCopyCode = async () => {
    if (!ticket.ticket_code) return;
    try {
      await navigator.clipboard.writeText(ticket.ticket_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Gagal menyalin kode tiket:", error);
    }
  };

  const handleRefundSubmit = async (payload) => {
    const success = await onRequestRefund(payload);
    if (success) setShowRefundForm(false);
  };

  return (
    <article className="group relative w-full overflow-hidden rounded-xl border border-[#D8D0C4]/40 bg-white shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#112250]/20 hover:shadow-md">
      <div className="flex flex-col sm:flex-row">
        
        {/* POSTER EVENT - Lebih ramping */}
        <div className="relative h-40 flex-shrink-0 overflow-hidden sm:min-h-[220px] sm:h-auto sm:w-[28%] lg:w-[25%]">
          <PosterImage ticket={ticket} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent sm:bg-gradient-to-r sm:from-black/40 sm:via-transparent sm:to-transparent" />
          
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            <span className="rounded-full border border-white/20 bg-black/50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
              {ticket.category_name || "Event"}
            </span>
            {refunded ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold text-emerald-700">
                <CheckCircle2 className="h-2.5 w-2.5" /> Refund Selesai
              </span>
            ) : (
              <StatusBadge status={status} />
            )}
          </div>

          <div className="absolute bottom-3 left-3 right-3 sm:hidden">
            <h3 className="line-clamp-1 text-sm font-bold text-white">{ticket.event_name || "Event"}</h3>
            <div className="mt-1 flex items-center gap-2 text-[10px] text-white/90">
              <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatShortDate(ticket.event_date)}</span>
              <span className="flex items-center gap-1"><Clock10 className="h-3 w-3" />{formatTime(ticket.event_time)} WIB</span>
            </div>
          </div>
        </div>

        {/* PERFORATED EDGE */}
        <div className="relative hidden w-6 flex-shrink-0 items-center justify-center bg-white sm:flex">
          <div className="absolute bottom-0 left-1/2 top-0 border-l border-dashed border-[#D8D0C4]/60" />
          <div className="absolute left-1/2 top-3 h-3 w-3 -translate-x-1/2 rounded-full border border-[#D8D0C4]/60 bg-[#F0F4F8]" />
          <div className="absolute bottom-3 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full border border-[#D8D0C4]/60 bg-[#F0F4F8]" />
        </div>

        {/* TICKET DETAILS */}
        <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="hidden line-clamp-1 text-base font-bold text-[#112250] transition group-hover:text-[#3B507D] sm:block">
                  {ticket.event_name || "Event"}
                </h3>
                <p className="mt-0.5 hidden text-[10px] text-[#9B907F] sm:block">
                  {ticket.artist_name || "TicketVerse Event"}
                </p>
              </div>
              <span className="hidden max-w-[120px] shrink-0 truncate rounded border border-[#D8D0C4]/40 bg-[#F7F8FA] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#3B507D] sm:inline-block">
                {ticket.order_code || "-"}
              </span>
            </div>

            {/* EVENT INFORMATION */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span>{formatDate(ticket.event_date)}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <Clock10 className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span>{formatTime(ticket.event_time)} WIB</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span className="line-clamp-1">{ticket.venue_name || ticket.city || "Lokasi event"}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <Ticket className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span>{ticket.category_name || "Kategori tiket"}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <Music2 className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span className="truncate">{ticket.artist_name || "Artis tidak tersedia"}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-medium text-[#3B507D]/80">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-[#3B507D]" />
                  <span className="truncate font-mono text-[10px]">{ticket.ticket_code || `Tiket #${ticket.id}`}</span>
                </div>
              </div>
            </div>

            {/* SEAT & TICKET CODE INFO COMPACT */}
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-stretch">
              <div className="flex-1">
                <SeatInformation ticket={ticket} />
              </div>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#D8D0C4]/40 bg-[#F7F8FA] px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">Kode Tiket</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] font-bold text-[#112250]">{ticket.ticket_code || "-"}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  disabled={!ticket.ticket_code || refunded}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-[#D8D0C4]/50 bg-white text-[#3B507D] transition hover:border-[#112250] hover:text-[#112250] disabled:opacity-40"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {/* REFUND INFO & FORM */}
            {refund && <RefundInformation refund={refund} />}
            {showRefundForm && !refund && (
              <RefundForm
                ticket={ticket}
                refund={refund}
                submitting={submittingRefund}
                onCancel={() => setShowRefundForm(false)}
                onSubmit={handleRefundSubmit}
              />
            )}

            {!refund && getTicketStatus(ticket) === "active" && !showRefundForm && (
              <div className="mt-3">
                <button
                  type="button"
                  onClick={() => setShowRefundForm(true)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#E5C27A]/70 bg-[#FFFDF7] px-3 py-1.5 text-[10px] font-bold text-[#92713A] transition hover:border-[#92713A] hover:bg-[#F8F5EC]"
                >
                  <RotateCcw className="h-3 w-3" /> Ajukan Refund
                </button>
              </div>
            )}
          </div>

          {/* PRICE AND ACTIONS */}
          <div className="mt-3 flex flex-wrap items-end justify-between gap-2 border-t border-[#D8D0C4]/40 pt-3">
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">Harga Tiket</p>
              <p className="mt-0.5 text-base font-black tracking-tight text-[#112250]">{formatRupiah(price)}</p>
            </div>

            <div className="flex items-center gap-1.5">
              <Link
                href={`/tickets/${ticket.id}`}
                title="Lihat tiket"
                className="flex h-7 w-7 items-center justify-center rounded border border-[#D8D0C4]/50 bg-white text-[#3B507D] transition hover:border-[#112250] hover:bg-[#112250]/5 hover:text-[#112250]"
              >
                <Eye className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                title="Download QR"
                onClick={handleDownload}
                disabled={refunded || (status !== "active" && status !== "used")}
                className="flex h-7 w-7 items-center justify-center rounded border border-[#D8D0C4]/50 bg-white text-[#3B507D] transition hover:border-[#112250] hover:bg-[#112250]/5 hover:text-[#112250] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
              <Link
                href={`/tickets/${ticket.id}`}
                className="inline-flex h-7 items-center gap-1 rounded bg-gradient-to-r from-[#112250] to-[#3B507D] px-3 text-[10px] font-bold text-white transition hover:-translate-y-0.5 hover:shadow-md"
              >
                Detail <ChevronRight className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
};

export default function TicketsPage() {
  const router = useRouter();
  const [tickets, setTickets] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [refundError, setRefundError] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);
  const requestInProgress = useRef(false);

  const getToken = useCallback(() => localStorage.getItem("token"), []);

  const fetchTickets = useCallback(
    async (showLoading = true) => {
      if (requestInProgress.current) return;
      requestInProgress.current = true;

      try {
        if (showLoading) setLoading(true);
        else setRefreshing(true);

        setError("");
        const token = getToken();
        if (!token) { router.replace("/login"); return; }

        const response = await fetch(TICKETS_ENDPOINT, {
          method: "GET",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          cache: "no-store",
        });

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          router.replace("/login");
          return;
        }

        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data?.success) {
          throw new Error(data?.message || `Gagal mengambil tiket. HTTP ${response.status}`);
        }

        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
      } catch (err) {
        console.error("GET TICKETS ERROR:", err);
        setError(err?.message || "Terjadi kesalahan saat mengambil data tiket.");
      } finally {
        requestInProgress.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [getToken, router]
  );

  const fetchRefunds = useCallback(async () => {
    try {
      const token = getToken();
      if (!token) return;

      const response = await fetch(`${REFUNDS_ENDPOINT}/my`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store",
      });

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/login");
        return;
      }

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data?.success === false) {
        throw new Error(data?.message || "Gagal mengambil riwayat refund.");
      }

      const refundRows = Array.isArray(data.refunds) ? data.refunds : Array.isArray(data.data) ? data.data : Array.isArray(data.requests) ? data.requests : [];
      setRefunds(refundRows);
      setRefundError("");
    } catch (err) {
      console.error("GET REFUNDS ERROR:", err);
      setRefundError(err?.message || "Gagal mengambil informasi refund.");
    }
  }, [getToken, router]);

  const refreshAll = useCallback(
    async (showLoading = false) => {
      await Promise.all([fetchTickets(showLoading), fetchRefunds()]);
    },
    [fetchTickets, fetchRefunds]
  );

  const handleRequestRefund = useCallback(
    async ({ orderId, reason }) => {
      if (!orderId) { alert("ID pesanan tidak ditemukan."); return false; }
      if (!reason || reason.trim().length < 5) { alert("Alasan refund minimal 5 karakter."); return false; }
      if (submittingRefund) return false;

      const confirmed = window.confirm("Apakah kamu yakin ingin mengajukan refund untuk pesanan ini?");
      if (!confirmed) return false;

      try {
        setSubmittingRefund(true);
        setRefundError("");
        const token = getToken();
        if (!token) { router.replace("/login"); return false; }

        const response = await fetch(`${REFUNDS_ENDPOINT}/orders/${encodeURIComponent(orderId)}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify({ reason: reason.trim() }),
        });

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          router.replace("/login");
          return false;
        }

        if (!response.ok || data?.success === false) {
          throw new Error(data?.message || `Gagal mengajukan refund. HTTP ${response.status}`);
        }

        alert(data?.message || "Pengajuan refund berhasil dikirim. Silakan pantau statusnya.");
        await Promise.all([fetchTickets(false), fetchRefunds()]);
        return true;
      } catch (err) {
        console.error("REQUEST REFUND ERROR:", err);
        alert(err?.message || "Terjadi kesalahan saat mengajukan refund.");
        return false;
      } finally {
        setSubmittingRefund(false);
      }
    },
    [fetchRefunds, fetchTickets, getToken, router, submittingRefund]
  );

  useEffect(() => {
    refreshAll(true);
    const interval = setInterval(() => { refreshAll(false); }, 15000);
    return () => clearInterval(interval);
  }, [refreshAll]);

  const refundByOrder = useMemo(() => {
    const map = new Map();
    refunds.forEach((refund) => {
      const orderId = refund.order_id || refund.orderId || refund.order?.id;
      if (orderId !== undefined && orderId !== null) {
        map.set(String(orderId), refund);
      }
    });
    return map;
  }, [refunds]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const orderId = getRefundOrderId(ticket);
      const refund = orderId ? refundByOrder.get(String(orderId)) : null;
      const status = getTicketStatus(ticket);

      if (filter !== "all" && status !== filter) return false;

      if (search.trim()) {
        const keyword = search.trim().toLowerCase();
        const seat = getSeatLabel(ticket);
        const searchableText = [
          ticket.event_name, ticket.category_name, ticket.order_code, ticket.ticket_code,
          ticket.venue_name, ticket.city, ticket.artist_name, ticket.section_name,
          ticket.section_code, ticket.seat_row, ticket.seat_number, seat?.section,
          refund?.status, refund?.refund_status, refund?.refund_reference,
        ].filter(Boolean).join(" ").toLowerCase();

        if (!searchableText.includes(keyword)) return false;
      }
      return true;
    });
  }, [tickets, filter, search, refundByOrder]);

  const totalTickets = tickets.length;
  const activeTickets = tickets.filter((t) => getTicketStatus(t) === "active").length;
  const usedTickets = tickets.filter((t) => getTicketStatus(t) === "used").length;
  const pendingTickets = tickets.filter((t) => getTicketStatus(t) === "pending").length;
  const totalRefunds = refunds.length;
  const completedRefunds = refunds.filter((r) => getRefundStatus(r) === "REFUNDED").length;

  const statusFilters = [
    { value: "all", label: "Semua", icon: Ticket },
    { value: "active", label: "Aktif", icon: CheckCircle2 },
    { value: "used", label: "Digunakan", icon: TicketCheck },
    { value: "pending", label: "Pending", icon: Clock },
    { value: "expired", label: "Kadaluarsa", icon: AlertCircle },
    { value: "cancelled", label: "Dibatalkan", icon: TicketX },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D8D0C4]/40 bg-white shadow-sm">
            <Loader2 size={24} className="animate-spin text-[#112250]" />
          </div>
          <h2 className="mt-3 text-sm font-bold text-[#112250]">Memuat tiket...</h2>
          <p className="mt-1 text-xs text-[#9B907F]">Mengambil data dari server.</p>
        </div>
      </div>
    );
  }

  if (error && tickets.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="w-full max-w-sm overflow-hidden rounded-xl border border-[#D8D0C4]/40 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-rose-50 text-rose-500">
            <AlertCircle size={24} />
          </div>
          <h2 className="mt-4 text-base font-bold text-[#112250]">Gagal Memuat Tiket</h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#9B907F]">{error}</p>
          <button
            type="button"
            onClick={() => refreshAll(true)}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#112250] to-[#3B507D] px-4 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 pb-10">
      {/* HEADER */}
      <section className="relative isolate mb-5 overflow-hidden rounded-xl border border-[#D8D0C4]/40 bg-gradient-to-br from-[#112250] via-[#1A326A] to-[#3B507D] shadow-md">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(229,194,122,0.15),transparent_50%)]" />
        <div className="relative w-full px-5 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E5C27A]">
                <Sparkles size={13} /> Koleksi Tiket
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Tiket Saya</h1>
              <p className="mt-1 text-xs text-white/70">Kelola tiket, QR Code, posisi tempat duduk, dan refund.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm">
                <Ticket className="h-3.5 w-3.5" />
                <span>{totalTickets} tiket</span>
              </div>
              <button
                type="button"
                onClick={() => refreshAll(false)}
                disabled={refreshing}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-white/20 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Perbarui
              </button>
            </div>
          </div>
        </div>
      </section>

      {error && tickets.length > 0 && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => fetchTickets(false)} className="shrink-0 font-bold underline">Coba lagi</button>
        </div>
      )}

      {refundError && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">{refundError}</span>
          <button type="button" onClick={fetchRefunds} className="shrink-0 font-bold underline">Coba lagi</button>
        </div>
      )}

      {/* STATISTICS - Lebih kecil & padat */}
      {tickets.length > 0 && (
        <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="flex items-center gap-2.5 rounded-lg border border-[#D8D0C4]/40 bg-white p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[#112250]/10 text-[#112250]"><Ticket className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">Total</p>
              <p className="mt-0.5 text-base font-black text-[#112250]">{totalTickets}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50 p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-emerald-100 text-emerald-600"><CheckCircle2 className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Aktif</p>
              <p className="mt-0.5 text-base font-black text-emerald-700">{activeTickets}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-blue-200/80 bg-blue-50 p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-blue-100 text-blue-600"><TicketCheck className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-blue-600">Digunakan</p>
              <p className="mt-0.5 text-base font-black text-blue-700">{usedTickets}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-amber-200/80 bg-amber-50 p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-amber-100 text-amber-600"><Clock className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-amber-600">Pending</p>
              <p className="mt-0.5 text-base font-black text-amber-700">{pendingTickets}</p>
            </div>
          </div>
        </div>
      )}

      {refunds.length > 0 && (
        <div className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex items-center gap-2.5 rounded-lg border border-[#E5C27A]/40 bg-[#FFFDF7] p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-[#E5C27A]/20 text-[#92713A]"><Receipt className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-[#9B907F]">Total Pengajuan Refund</p>
              <p className="mt-0.5 text-base font-black text-[#112250]">{totalRefunds}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50 p-3 shadow-sm">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-emerald-100 text-emerald-600"><Wallet className="h-4 w-4" /></div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-600">Refund Selesai</p>
              <p className="mt-0.5 text-base font-black text-emerald-700">{completedRefunds}</p>
            </div>
          </div>
        </div>
      )}

      {/* SEARCH + FILTER - Lebih tipis */}
      <div className="mb-5 flex flex-col gap-2.5 rounded-xl border border-[#D8D0C4]/40 bg-white p-3 shadow-sm sm:p-4">
        <div className="relative w-full">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9B907F]" />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari event, kode tiket, atau kursi..."
            className="w-full rounded-lg border border-[#D8D0C4]/40 bg-[#F7F8FA] py-2 pl-9 pr-3 text-xs text-[#112250] outline-none transition placeholder:text-[#9B907F] focus:border-[#112250] focus:bg-white focus:ring-2 focus:ring-[#112250]/10"
          />
        </div>
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto pb-0.5">
          {statusFilters.map((item) => {
            const Icon = item.icon;
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-gradient-to-r from-[#112250] to-[#3B507D] text-white shadow-sm"
                    : "border border-[#D8D0C4]/40 bg-white text-[#3B507D] hover:border-[#112250]/30 hover:bg-[#112250]/5 hover:text-[#112250]"
                }`}
              >
                <Icon className="h-3 w-3" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>  

      {filteredTickets.length === 0 ? (
        <div className="overflow-hidden rounded-xl border border-[#D8D0C4]/40 bg-white px-5 py-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-xl bg-[#F7F8FA] text-[#9B907F]"><Ticket className="h-7 w-7" /></div>
          <h3 className="mt-4 text-base font-bold text-[#112250]">{tickets.length === 0 ? "Belum Ada Tiket" : "Tidak Ada Tiket"}</h3>
          <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-[#9B907F]">
            {tickets.length === 0 ? "Tiket akan muncul setelah pesanan berhasil dibayar." : "Tidak ditemukan tiket yang sesuai dengan filter."}
          </p>
          {tickets.length === 0 ? (
            <Link href="/cari-acara" className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#112250] to-[#3B507D] px-4 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:shadow-md">
              <Ticket className="h-3.5 w-3.5" /> Cari Event
            </Link>
          ) : (
            <button type="button" onClick={() => { setFilter("all"); setSearch(""); }} className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#112250] to-[#3B507D] px-4 py-2 text-xs font-bold text-white transition hover:-translate-y-0.5 hover:shadow-md">
              Reset Filter
            </button>
          )}
        </div>
      ) : (
        <div className="mx-auto flex w-full flex-col gap-3.5">
          {filteredTickets.map((ticket) => {
            const orderId = getRefundOrderId(ticket);
            const refund = orderId ? refundByOrder.get(String(orderId)) : null;
            return (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                refund={refund}
                onRequestRefund={handleRequestRefund}
                submittingRefund={submittingRefund}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}