"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Wallet,
  TrendingUp,
  Ticket,
  ReceiptText,
  Search,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Filter,
  Info,
  CircleSlash,
} from "lucide-react";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];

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
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const normalizeStatus = (status) =>
  String(status || "").trim().toLowerCase();

const isPaid = (status) =>
  ["paid", "success", "settlement", "completed"].includes(
    normalizeStatus(status)
  );

const getPaymentStatus = (status) => {
  const normalized = normalizeStatus(status);

  if (isPaid(status)) {
    return {
      label: "Berhasil",
      className: "border-[#8AB4F8]/30 bg-[#193556]/10 text-[#294A78]",
      dot: "bg-[#294A78]",
    };
  }

  if (["pending", "unpaid", "waiting", "authorize"].includes(normalized)) {
    return {
      label: "Menunggu",
      className: "border-amber-200 bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
    };
  }

  if (
    ["failed", "cancel", "cancelled", "expire", "expired", "deny"].includes(
      normalized
    )
  ) {
    return {
      label: "Gagal",
      className: "border-rose-200 bg-rose-50 text-rose-700",
      dot: "bg-rose-500",
    };
  }

  return {
    label: status || "Tidak diketahui",
    className: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  };
};

function SlideShell({ children, slideRef, onPrev, onNext, current, total, onDot }) {
  return (
    <div className="relative">
      <div
        ref={slideRef}
        className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: total }).map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onDot(i)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === current
                  ? "w-6 bg-gradient-to-r from-[#10233D] to-[#8AB4F8]"
                  : "w-1.5 bg-slate-300 hover:bg-slate-400"
              }`}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
          <span className="ml-2 text-[11px] font-bold text-[#10233D]">
            {current + 1} / {total}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            disabled={current === 0}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#5275A5]/40 hover:bg-slate-50 hover:text-[#10233D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={current === total - 1}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-[#5275A5]/40 hover:bg-slate-50 hover:text-[#10233D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PendapatanOrganizerPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [periodFilter, setPeriodFilter] = useState("all");
  const [eventFilter, setEventFilter] = useState("all");

  const [activeSlide, setActiveSlide] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const sliderRef = useRef(null);

  const ITEMS_PER_SLIDE = 1;

  const fetchOrders = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");

      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
      }

      const response = await fetch(`${API_URL}/api/orders`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false) {
        throw new Error(result.message || "Gagal mengambil data pendapatan.");
      }

      const orderData = Array.isArray(result.orders) ? result.orders : [];
      setOrders(orderData);
    } catch (err) {
      console.error("FETCH ORGANIZER REVENUE ERROR:", err);
      setError(
        err.message || "Terjadi kesalahan saat mengambil data pendapatan."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const groupedOrders = useMemo(() => {
    const grouped = new Map();

    orders.forEach((item) => {
      const orderId = item.id;

      if (!grouped.has(orderId)) {
        grouped.set(orderId, {
          id: item.id,
          order_code: item.order_code,
          fullname: item.fullname,
          email: item.email,
          payment_status: item.payment_status,
          order_date: item.order_date,
          total_price: Number(item.total_price) || 0,
          quantity: 0,
          subtotal: 0,
          event_name: item.event_name || "-",
          event_id: item.event_id,
          payment_method: item.payment_method || "-",
          details: [],
        });
      }

      const order = grouped.get(orderId);
      const quantity = Number(item.quantity) || 0;
      const subtotal = Number(item.subtotal) || 0;

      order.quantity += quantity;
      order.subtotal += subtotal;

      order.details.push({
        category_name: item.category_name || "-",
        quantity,
        subtotal,
      });
    });

    return Array.from(grouped.values()).sort(
      (a, b) =>
        new Date(b.order_date).getTime() - new Date(a.order_date).getTime()
    );
  }, [orders]);

  const eventOptions = useMemo(() => {
    const uniqueEvents = new Map();
    groupedOrders.forEach((order) => {
      if (order.event_id) {
        uniqueEvents.set(String(order.event_id), order.event_name);
      }
    });
    return Array.from(uniqueEvents.entries()).map(([id, name]) => ({
      id,
      name,
    }));
  }, [groupedOrders]);

  const isWithinPeriod = useCallback(
    (dateValue) => {
      if (periodFilter === "all") return true;
      const date = new Date(dateValue);
      if (Number.isNaN(date.getTime())) return false;

      const now = new Date();

      if (periodFilter === "month") {
        return (
          date.getMonth() === now.getMonth() &&
          date.getFullYear() === now.getFullYear()
        );
      }
      if (periodFilter === "year") {
        return date.getFullYear() === now.getFullYear();
      }
      if (periodFilter === "last30") {
        const start = new Date();
        start.setDate(now.getDate() - 29);
        start.setHours(0, 0, 0, 0);
        return date >= start && date <= now;
      }
      return true;
    },
    [periodFilter]
  );

  const filteredOrders = useMemo(() => {
    return groupedOrders.filter((order) => {
      const keyword = search.toLowerCase();

      const matchesSearch =
        !keyword ||
        String(order.order_code || "").toLowerCase().includes(keyword) ||
        String(order.fullname || "").toLowerCase().includes(keyword) ||
        String(order.email || "").toLowerCase().includes(keyword) ||
        String(order.event_name || "").toLowerCase().includes(keyword);

      const status = normalizeStatus(order.payment_status);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "paid" && isPaid(status)) ||
        (statusFilter === "pending" &&
          ["pending", "unpaid", "waiting", "authorize"].includes(status)) ||
        (statusFilter === "failed" &&
          ["failed", "cancel", "cancelled", "expire", "expired", "deny"].includes(
            status
          ));

      const matchesPeriod = isWithinPeriod(order.order_date);

      const matchesEvent =
        eventFilter === "all" || String(order.event_id) === eventFilter;

      return matchesSearch && matchesStatus && matchesPeriod && matchesEvent;
    });
  }, [groupedOrders, search, statusFilter, isWithinPeriod, eventFilter]);

  const statistics = useMemo(() => {
    const paidOrders = filteredOrders.filter((order) =>
      isPaid(order.payment_status)
    );

    const pendingOrders = filteredOrders.filter((order) =>
      ["pending", "unpaid", "waiting", "authorize"].includes(
        normalizeStatus(order.payment_status)
      )
    );

    const revenue = paidOrders.reduce(
      (total, order) => total + order.subtotal,
      0
    );

    const soldTickets = paidOrders.reduce(
      (total, order) => total + order.quantity,
      0
    );

    return {
      revenue,
      transactions: paidOrders.length,
      soldTickets,
      pending: pendingOrders.length,
    };
  }, [filteredOrders]);

  const monthlyRevenue = useMemo(() => {
    const currentYear = new Date().getFullYear();

    const result = MONTH_NAMES.map((month, index) => ({
      month,
      index,
      revenue: 0,
    }));

    groupedOrders.forEach((order) => {
      if (!isPaid(order.payment_status)) return;

      const date = new Date(order.order_date);
      if (Number.isNaN(date.getTime()) || date.getFullYear() !== currentYear)
        return;

      result[date.getMonth()].revenue += order.subtotal;
    });

    return result;
  }, [groupedOrders]);

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((item) => item.revenue),
    1
  );

  const totalSlides = Math.max(
    1,
    Math.ceil(filteredOrders.length / ITEMS_PER_SLIDE)
  );

  useEffect(() => {
    setActiveSlide(0);
    setCurrentPage(1);
  }, [search, statusFilter, eventFilter, periodFilter]);

  const goToSlide = (index) => {
    if (!sliderRef.current) return;
    const bounded = Math.max(0, Math.min(index, totalSlides - 1));
    const width = sliderRef.current.clientWidth;
    sliderRef.current.scrollTo({
      left: bounded * width,
      behavior: "smooth",
    });
    setActiveSlide(bounded);
    setCurrentPage(bounded + 1);
  };

  const handleSlideScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, clientWidth } = sliderRef.current;
    const index = Math.round(scrollLeft / clientWidth);
    setActiveSlide(index);
    setCurrentPage(index + 1);
  };

  const handleExport = () => {
    if (filteredOrders.length === 0) return;

    const headers = [
      "Kode Pesanan",
      "Nama Pembeli",
      "Email",
      "Nama Event",
      "Jumlah Tiket",
      "Total",
      "Status Pembayaran",
      "Tanggal Pesanan",
    ];

    const rows = filteredOrders.map((order) => [
      order.order_code,
      order.fullname,
      order.email,
      order.event_name,
      order.quantity,
      order.subtotal,
      order.payment_status,
      formatDate(order.order_date),
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row
          .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pendapatan-ticketverse-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetAllFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setEventFilter("all");
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
            <RefreshCw size={24} className="animate-spin text-[#294A78]" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-700">
            Memuat data pendapatan
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Menghubungkan ke server TicketVerse...
          </p>
        </div>
      </div>
    );
  }

  if (error && orders.length === 0) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
          <AlertCircle size={22} />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          Data pendapatan tidak dapat dimuat
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">{error}</p>
        <button
          type="button"
          onClick={() => fetchOrders()}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-4 py-2.5 text-sm font-semibold text-white shadow-md transition hover:from-[#193556] hover:to-[#294A78]"
        >
          <RefreshCw size={16} />
          Coba Lagi
        </button>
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
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9EB4D1]">
              <span>Organizer</span>
              <span className="text-[#5275A5]/60">/</span>
              <span className="text-[#A9C7F7]">Keuangan</span>
            </div>

            <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[30px]">
              Pendapatan
            </h1>

            <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#9EB4D1]">
              Pantau pemasukan dan transaksi penjualan tiket event Anda secara
              real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchOrders(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={filteredOrders.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#10233D] shadow-lg transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* ERROR REFRESH */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            className="flex items-start gap-3 overflow-hidden rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-[12.5px] text-amber-800"
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FILTER BAR */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
              <CalendarDays size={18} />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[#10233D]">
                Periode Pendapatan
              </p>
              <p className="text-[11px] text-slate-500">
                Sesuaikan periode data yang ingin dilihat
              </p>
            </div>
          </div>

          <div className="relative">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-3 pr-10 text-[12.5px] font-medium text-slate-700 outline-none transition focus:border-[#5275A5]/60 focus:bg-white focus:ring-2 focus:ring-[#5275A5]/15 sm:w-52"
            >
              <option value="all">Semua Periode</option>
              <option value="month">Bulan Ini</option>
              <option value="last30">30 Hari Terakhir</option>
              <option value="year">Tahun Ini</option>
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
          </div>
        </div>
      </div>

      {/* STATISTICS SLIDE */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
              <TrendingUp size={15} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#10233D]">
                Ringkasan Pendapatan
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Geser untuk melihat ringkasan lainnya
              </p>
            </div>
          </div>
        </div>

        <div className="p-5">
          <div className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            <div className="w-full flex-shrink-0 snap-start sm:w-[calc(50%-0.5rem)] xl:w-[calc(25%-0.75rem)]">
              <StatCard
                icon={<Wallet size={20} />}
                label="Total Pendapatan"
                value={formatRupiah(statistics.revenue)}
                hint="Dari transaksi berhasil"
                badge="Paid"
                accent
              />
            </div>
            <div className="w-full flex-shrink-0 snap-start sm:w-[calc(50%-0.5rem)] xl:w-[calc(25%-0.75rem)]">
              <StatCard
                icon={<ReceiptText size={20} />}
                label="Transaksi Berhasil"
                value={statistics.transactions}
                hint="Pesanan berstatus paid"
                badge="Orders"
              />
            </div>
            <div className="w-full flex-shrink-0 snap-start sm:w-[calc(50%-0.5rem)] xl:w-[calc(25%-0.75rem)]">
              <StatCard
                icon={<Ticket size={20} />}
                label="Tiket Terjual"
                value={statistics.soldTickets.toLocaleString("id-ID")}
                hint="Berdasarkan pesanan berhasil"
                badge="Tickets"
              />
            </div>
            <div className="w-full flex-shrink-0 snap-start sm:w-[calc(50%-0.5rem)] xl:w-[calc(25%-0.75rem)]">
              <StatCard
                icon={<Clock3 size={20} />}
                label="Menunggu Pembayaran"
                value={statistics.pending}
                hint="Transaksi belum dibayar"
                badge="Pending"
              />
            </div>
          </div>
        </div>
      </div>

      {/* CHART */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-[#10233D]">
              Grafik Pendapatan
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Ringkasan pendapatan bulanan tahun {new Date().getFullYear()}
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600">
            <span className="h-2 w-2 rounded-full bg-gradient-to-b from-[#294A78] to-[#8AB4F8]" />
            Pendapatan berhasil
          </div>
        </div>

        <div className="p-5">
          {monthlyRevenue.every((item) => item.revenue === 0) ? (
            <div className="flex h-56 flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                <TrendingUp size={24} />
              </div>
              <p className="mt-3 text-[13px] font-semibold text-[#10233D]">
                Belum ada pendapatan
              </p>
              <p className="mt-1 text-[11.5px] text-slate-400">
                Data pendapatan akan muncul setelah transaksi berhasil.
              </p>
            </div>
          ) : (
            <div className="flex h-64 items-end gap-2 sm:gap-4">
              {monthlyRevenue.map((item, idx) => {
                const height =
                  item.revenue > 0
                    ? Math.max((item.revenue / maxRevenue) * 100, 5)
                    : 0;
                const isCurrentMonth = item.index === new Date().getMonth();

                return (
                  <div
                    key={item.month}
                    className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                  >
                    <div className="relative flex h-full w-full items-end justify-center">
                      {item.revenue > 0 && (
                        <div className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[10px] font-semibold text-white shadow-lg group-hover:block">
                          {formatRupiah(item.revenue)}
                        </div>
                      )}

                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${height}%` }}
                        transition={{
                          duration: 0.9,
                          delay: 0.15 + idx * 0.03,
                          ease: easePremium,
                        }}
                        className={`w-full max-w-12 overflow-hidden rounded-t-lg transition-all ${
                          isCurrentMonth
                            ? "bg-gradient-to-t from-[#10233D] via-[#193556] to-[#8AB4F8] shadow-[0_4px_12px_rgba(16,35,61,0.25)]"
                            : "bg-gradient-to-t from-[#193556]/70 to-[#8AB4F8]/70 group-hover:from-[#10233D] group-hover:to-[#A9C7F7]"
                        }`}
                        style={{
                          minHeight: item.revenue > 0 ? "5px" : "0px",
                        }}
                      />
                    </div>

                    <span
                      className={`mt-3 text-[10px] font-semibold sm:text-[11px] ${
                        isCurrentMonth ? "text-[#10233D]" : "text-slate-400"
                      }`}
                    >
                      {item.month}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* TRANSACTION SLIDE */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 p-5 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-bold text-[#10233D]">
              Riwayat Pendapatan
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Daftar transaksi dari seluruh event milik Anda
            </p>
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
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari transaksi..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:ring-2 focus:ring-[#5275A5]/15 sm:w-52"
              />
            </div>

            <div className="relative">
              <Filter
                size={13}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-[12px] font-medium text-slate-600 outline-none focus:border-[#5275A5]/60 sm:w-40"
              >
                <option value="all">Semua Status</option>
                <option value="paid">Berhasil</option>
                <option value="pending">Menunggu</option>
                <option value="failed">Gagal</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>

            <div className="relative">
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-[12px] font-medium text-slate-600 outline-none focus:border-[#5275A5]/60 sm:w-48"
              >
                <option value="all">Semua Event</option>
                {eventOptions.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
              <CircleSlash size={24} />
            </div>
            <h3 className="mt-4 text-[13.5px] font-semibold text-[#10233D]">
              Tidak ada transaksi ditemukan
            </h3>
            <p className="mt-1 max-w-sm text-[12px] leading-relaxed text-slate-400">
              Belum ada data yang sesuai dengan pencarian atau filter yang Anda
              pilih.
            </p>
            {(search || statusFilter !== "all" || eventFilter !== "all") && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 text-[12px] font-semibold text-[#294A78] hover:underline"
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div className="p-5">
            <SlideShell
              slideRef={sliderRef}
              onPrev={() => goToSlide(activeSlide - 1)}
              onNext={() => goToSlide(activeSlide + 1)}
              current={activeSlide}
              total={totalSlides}
              onDot={goToSlide}
            >
              {filteredOrders.map((order) => {
                const status = getPaymentStatus(order.payment_status);

                return (
                  <div
                    key={order.id}
                    className="w-full flex-shrink-0 snap-start"
                    onScroll={handleSlideScroll}
                  >
                    {/* KARTU TRANSAKSI DENGAN WARNA */}
                    <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-br from-white via-slate-50 to-[#193556]/[0.04] p-5 shadow-[0_4px_15px_rgba(16,35,61,0.06)] transition-all duration-300 hover:shadow-[0_8px_30px_rgba(16,35,61,0.12)]">
                      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#8AB4F8]/10 blur-2xl" />

                      <div className="relative flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-black tracking-tight text-[#10233D]">
                            {order.order_code || `ORD-${order.id}`}
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-slate-500">
                            ID #{order.id} · {formatDate(order.order_date)}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${status.className}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
                          {status.label}
                        </span>
                      </div>

                      <div className="relative mt-6 grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Pembeli
                          </p>
                          <p className="mt-1.5 text-sm font-bold text-[#10233D]">
                            {order.fullname || "Pembeli"}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {order.email || "-"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Event
                          </p>
                          <p className="mt-1.5 truncate text-sm font-bold text-[#10233D]">
                            {order.event_name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {order.payment_method}
                          </p>
                        </div>
                      </div>

                      <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Tiket
                          </p>
                          <p className="mt-1 text-base font-black text-[#10233D]">
                            {order.quantity}
                          </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Kategori
                          </p>
                          <p className="mt-1 truncate text-base font-black text-[#10233D]">
                            {order.details.length}
                          </p>
                        </div>

                        {/* KOTAK PENDAPATAN DIBERI WARNA NAVY GRADIENT */}
                        <div className="col-span-2 rounded-xl border border-[#294A78]/30 bg-gradient-to-br from-[#10233D] to-[#193556] p-3 shadow-md sm:col-span-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#A9C7F7]">
                            Pendapatan
                          </p>
                          <p className="mt-1 break-all text-sm font-black text-white">
                            {formatRupiah(order.subtotal)}
                          </p>
                        </div>
                      </div>

                      {order.details.length > 0 && (
                        <div className="relative mt-4 space-y-2 rounded-xl border border-[#5275A5]/15 bg-[#193556]/[0.03] p-4">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            Detail Tiket
                          </p>
                          {order.details.map((detail, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-2 border-b border-[#5275A5]/10 pb-2 text-[11.5px] last:border-0 last:pb-0"
                            >
                              <span className="truncate font-medium text-slate-700">
                                {detail.category_name} × {detail.quantity}
                              </span>
                              <span className="flex-shrink-0 font-bold text-[#10233D]">
                                {formatRupiah(detail.subtotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </SlideShell>

            <div className="mt-4 flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 text-[11.5px] text-slate-500 sm:flex-row sm:items-center sm:rounded-xl">
              <p>
                Menampilkan{" "}
                <span className="font-bold text-[#10233D]">
                  {filteredOrders.length}
                </span>{" "}
                dari{" "}
                <span className="font-bold text-[#10233D]">
                  {groupedOrders.length}
                </span>{" "}
                transaksi
              </p>
              <p>
                Total transaksi berhasil:{" "}
                <span className="font-bold text-[#294A78]">
                  {statistics.transactions}
                </span>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* INFORMATION */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/20 bg-gradient-to-br from-[#193556]/[0.05] via-white to-[#193556]/[0.03] p-4 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#5275A5]/10 blur-2xl" />

        <div className="relative flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#5275A5]/30 bg-[#193556]/[0.08] text-[#294A78]">
            <Info size={16} />
          </div>
          <div>
            <p className="text-[12px] font-bold text-[#10233D]">
              Informasi perhitungan pendapatan
            </p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-slate-500">
              Total pendapatan pada halaman ini dihitung dari subtotal detail
              tiket pada pesanan dengan status pembayaran Paid. Transaksi
              pending dan gagal tidak dimasukkan ke dalam total pendapatan.
              Nilai ini merupakan total penjualan tiket, bukan saldo pencairan
              dana atau nominal setelah potongan biaya layanan.
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function StatCard({ icon, label, value, hint, badge, accent = false }) {
  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)] ${
        accent ? "border-[#5275A5]/30" : "border-slate-200/80"
      }`}
    >
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />

      <div className="relative flex items-center justify-between">
        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl border shadow-sm ${
            accent
              ? "border-[#5275A5]/25 bg-[#193556]/[0.08] text-[#294A78]"
              : "border-slate-200 bg-white text-slate-600"
          }`}
        >
          {icon}
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
            accent
              ? "border-[#5275A5]/25 bg-[#193556]/[0.06] text-[#294A78]"
              : "border-slate-200 bg-slate-50 text-slate-500"
          }`}
        >
          {badge}
        </span>
      </div>

      <p className="relative mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
        {label}
      </p>
      <h2
        className={`relative mt-1.5 break-all text-xl font-bold tracking-tight ${
          accent ? "text-[#10233D]" : "text-slate-900"
        }`}
      >
        {value}
      </h2>
      <p className="relative mt-2 text-[11px] text-slate-400">{hint}</p>
    </div>
  );
}