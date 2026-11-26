"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CalendarDays,
  Ticket,
  Wallet,
  TrendingUp,
  Download,
  RefreshCw,
  Search,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowUpRight,
  ReceiptText,
  Filter,
  Sparkles,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/$/, "");

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatNumber = (value) =>
  new Intl.NumberFormat("id-ID").format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getPaymentStatus = (status) => {
  const value = String(status || "").toLowerCase();
  if (value === "paid" || value === "success") {
    return {
      label: "Berhasil",
      className: "bg-[#112250] text-white border border-[#112250]",
      icon: CheckCircle2,
    };
  }
  if (value === "pending") {
    return {
      label: "Menunggu",
      className: "bg-amber-100 text-amber-700 border border-amber-200",
      icon: Clock,
    };
  }
  if (
    value === "failed" ||
    value === "cancelled" ||
    value === "canceled" ||
    value === "expired"
  ) {
    return {
      label: "Gagal",
      className: "bg-rose-100 text-rose-700 border border-rose-200",
      icon: XCircle,
    };
  }
  return {
    label: status || "Tidak diketahui",
    className: "bg-slate-100 text-slate-600 border border-slate-200",
    icon: ReceiptText,
  };
};

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
      <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#112250]/[0.04] blur-2xl transition-opacity duration-300 group-hover:opacity-100" />

      <div className="relative flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#112250] shadow-sm">
          <Icon size={18} strokeWidth={2} />
        </div>
        <span className="rounded-full border border-slate-200 bg-white/70 px-2 py-0.5 text-[10px] font-medium text-slate-500">
          {hint}
        </span>
      </div>

      <p className="relative mt-5 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
        {label}
      </p>
      <h2 className="relative mt-1.5 break-words text-[26px] font-bold leading-tight tracking-tight text-[#112250]">
        {value}
      </h2>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, accent }) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">
          {label}
        </p>
        <div
          className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow-sm ${
            accent
              ? "border-[#112250]/30 bg-[#112250]/10 text-[#112250]"
              : "border-slate-200 bg-white text-[#112250]"
          }`}
        >
          <Icon size={15} strokeWidth={2} />
        </div>
      </div>
      <h3
        className={`mt-4 text-[24px] font-bold leading-tight tracking-tight ${
          accent ? "text-[#112250]" : "text-[#112250]"
        }`}
      >
        {value}
      </h3>
    </div>
  );
}

function SlideShell({
  title,
  subtitle,
  icon: Icon,
  controlsRef,
  onPrev,
  onNext,
  children,
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent" />

      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4 md:px-6">
        <div className="flex items-center gap-3">
          {Icon && (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#112250] shadow-sm">
              <Icon size={17} strokeWidth={2} />
            </div>
          )}
          <div>
            <h2 className="text-sm font-bold tracking-tight text-[#112250]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrev}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-[#112250] active:scale-95"
            aria-label="Geser ke kiri"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-[#112250] active:scale-95"
            aria-label="Geser ke kanan"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="relative p-5 md:p-6">
        <div
          ref={controlsRef}
          className="flex gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export default function LaporanOrganizerPage() {
  const [stats, setStats] = useState({
    total_events: 0,
    upcoming_events: 0,
    past_events: 0,
    total_tickets: 0,
    sold_tickets: 0,
    total_revenue: 0,
  });
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedEvent, setSelectedEvent] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const statsRef = useRef(null);
  const summaryRef = useRef(null);
  const eventRef = useRef(null);
  const bookingRef = useRef(null);

  const scrollBy = (ref, direction) => {
    if (!ref.current) return;
    const amount = direction === "left" ? -360 : 360;
    ref.current.scrollBy({ left: amount, behavior: "smooth" });
  };

  const loadReport = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");

      const token = localStorage.getItem("token");
      if (!token) {
        setError("Sesi login tidak ditemukan. Silakan login kembali.");
        setLoading(false);
        return;
      }

      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      };

      const [statsResponse, eventsResponse, bookingsResponse] =
        await Promise.all([
          fetch(`${API_BASE}/api/organizer/stats`, { headers }),
          fetch(`${API_BASE}/api/organizer/events`, { headers }),
          fetch(`${API_BASE}/api/organizer/bookings`, { headers }),
        ]);

      const [statsData, eventsData, bookingsData] = await Promise.all([
        statsResponse.json(),
        eventsResponse.json(),
        bookingsResponse.json(),
      ]);

      if (!statsResponse.ok || !statsData.success) {
        throw new Error(
          statsData.message || "Gagal mengambil statistik laporan."
        );
      }
      if (!eventsResponse.ok || !eventsData.success) {
        throw new Error(eventsData.message || "Gagal mengambil daftar event.");
      }
      if (!bookingsResponse.ok || !bookingsData.success) {
        throw new Error(bookingsData.message || "Gagal mengambil data pesanan.");
      }

      setStats({
        total_events: Number(statsData.data?.total_events || 0),
        upcoming_events: Number(statsData.data?.upcoming_events || 0),
        past_events: Number(statsData.data?.past_events || 0),
        total_tickets: Number(statsData.data?.total_tickets || 0),
        sold_tickets: Number(statsData.data?.sold_tickets || 0),
        total_revenue: Number(statsData.data?.total_revenue || 0),
      });
      setEvents(Array.isArray(eventsData.data) ? eventsData.data : []);
      setBookings(Array.isArray(bookingsData.data) ? bookingsData.data : []);
    } catch (err) {
      console.error("Gagal memuat laporan organizer:", err);
      setError(err.message || "Terjadi kesalahan saat memuat laporan.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, []);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      const keyword = search.toLowerCase();
      const matchesSearch =
        String(booking.order_code || "").toLowerCase().includes(keyword) ||
        String(booking.customer_name || "").toLowerCase().includes(keyword) ||
        String(booking.customer_email || "").toLowerCase().includes(keyword) ||
        String(booking.event_name || "").toLowerCase().includes(keyword);

      const matchesEvent =
        selectedEvent === "all" ||
        String(booking.event_id) === String(selectedEvent);

      const bookingDate = booking.order_date
        ? new Date(booking.order_date)
        : null;

      const matchesStart =
        !startDate ||
        (bookingDate &&
          !Number.isNaN(bookingDate.getTime()) &&
          bookingDate >= new Date(`${startDate}T00:00:00`));

      const matchesEnd =
        !endDate ||
        (bookingDate &&
          !Number.isNaN(bookingDate.getTime()) &&
          bookingDate <= new Date(`${endDate}T23:59:59`));

      return matchesSearch && matchesEvent && matchesStart && matchesEnd;
    });
  }, [bookings, search, selectedEvent, startDate, endDate]);

  const reportSummary = useMemo(() => {
    const paidBookings = filteredBookings.filter(
      (item) => String(item.payment_status || "").toLowerCase() === "paid"
    );
    const pendingBookings = filteredBookings.filter(
      (item) => String(item.payment_status || "").toLowerCase() === "pending"
    );
    const totalSold = paidBookings.reduce(
      (total, item) => total + Number(item.quantity || 0),
      0
    );
    const totalRevenue = paidBookings.reduce(
      (total, item) => total + Number(item.subtotal || 0),
      0
    );
    return {
      totalTransactions: filteredBookings.length,
      successfulTransactions: paidBookings.length,
      pendingTransactions: pendingBookings.length,
      soldTickets: totalSold,
      revenue: totalRevenue,
    };
  }, [filteredBookings]);

  const eventPerformance = useMemo(() => {
    return events
      .filter(
        (event) =>
          selectedEvent === "all" || String(event.id) === String(selectedEvent)
      )
      .map((event) => {
        const eventBookings = filteredBookings.filter(
          (booking) => Number(booking.event_id) === Number(event.id)
        );
        const paidBookings = eventBookings.filter(
          (booking) =>
            String(booking.payment_status || "").toLowerCase() === "paid"
        );
        const soldTickets = paidBookings.reduce(
          (total, booking) => total + Number(booking.quantity || 0),
          0
        );
        const revenue = paidBookings.reduce(
          (total, booking) => total + Number(booking.subtotal || 0),
          0
        );
        return {
          ...event,
          soldTickets,
          revenue,
          totalTransactions: eventBookings.length,
        };
      });
  }, [events, filteredBookings, selectedEvent]);

  const exportCSV = () => {
    const headers = [
      "Kode Pesanan",
      "Nama Pembeli",
      "Email",
      "Nama Event",
      "Kategori Tiket",
      "Jumlah Tiket",
      "Subtotal",
      "Status Pembayaran",
      "Tanggal Pesanan",
    ];
    const rows = filteredBookings.map((booking) => [
      booking.order_code,
      booking.customer_name,
      booking.customer_email,
      booking.event_name,
      booking.ticket_category,
      booking.quantity,
      booking.subtotal,
      booking.payment_status,
      formatDate(booking.order_date),
    ]);
    const escapeCSV = (value) =>
      `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\n");
    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-penjualan-ticketverse-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch("");
    setSelectedEvent("all");
    setStartDate("");
    setEndDate("");
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#112250]" />
          <p className="mt-4 text-sm text-slate-500">
            Memuat laporan penjualan...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* PAGE HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-[#112250] via-[#16295a] to-[#1b3470] px-6 py-6 shadow-[0_10px_30px_rgba(17,34,80,0.18)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-white/5 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-white/5 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-blue-200/70">
              <span>Organizer</span>
              <span>/</span>
              <span className="text-white">Laporan Penjualan</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              Laporan Penjualan
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-blue-100/80">
              Pantau performa event, penjualan tiket, dan pendapatan dari
              seluruh event milikmu dalam satu dasbor.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => loadReport(true)}
              disabled={refreshing}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
            <button
              onClick={exportCSV}
              className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#112250] shadow-lg transition hover:bg-slate-100"
            >
              <Download size={16} />
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between">
          <p>{error}</p>
          <button
            onClick={() => loadReport()}
            className="font-semibold text-[#112250] underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {/* MAIN STATS SLIDE */}
      <SlideShell
        title="Ringkasan Utama"
        subtitle="Statistik keseluruhan event dan penjualan."
        icon={CalendarDays}
        controlsRef={statsRef}
        onPrev={() => scrollBy(statsRef, "left")}
        onNext={() => scrollBy(statsRef, "right")}
      >
        <div className="w-[280px] flex-shrink-0 snap-start sm:w-[300px]">
          <StatCard
            icon={CalendarDays}
            label="Total Event"
            value={formatNumber(stats.total_events)}
            hint={`${formatNumber(stats.upcoming_events)} upcoming`}
          />
        </div>
        <div className="w-[280px] flex-shrink-0 snap-start sm:w-[300px]">
          <StatCard
            icon={Ticket}
            label="Tiket Terjual"
            value={formatNumber(stats.sold_tickets)}
            hint="Pembayaran berhasil"
          />
        </div>
        <div className="w-[280px] flex-shrink-0 snap-start sm:w-[300px]">
          <StatCard
            icon={Wallet}
            label="Total Pendapatan"
            value={formatRupiah(stats.total_revenue)}
            hint="Transaksi paid"
          />
        </div>
        <div className="w-[280px] flex-shrink-0 snap-start sm:w-[300px]">
          <StatCard
            icon={ReceiptText}
            label="Total Transaksi"
            value={formatNumber(bookings.length)}
            hint="Semua pesanan"
          />
        </div>
      </SlideShell>

      {/* FILTER */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent" />

        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4 sm:flex-row sm:items-center md:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#112250] shadow-sm">
              <Filter size={16} strokeWidth={2} />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-[#112250]">
                Filter Laporan
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Pilih event dan periode untuk melihat data penjualan.
              </p>
            </div>
          </div>
          <button
            onClick={resetFilters}
            className="self-start text-sm font-semibold text-[#112250] hover:underline sm:self-auto"
          >
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 md:p-6 xl:grid-cols-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-600">
              Cari Data
            </label>
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nama pembeli atau pesanan..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#112250] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-600">
              Pilih Event
            </label>
            <select
              value={selectedEvent}
              onChange={(e) => setSelectedEvent(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none transition focus:border-[#112250] focus:bg-white"
            >
              <option value="all">Semua Event</option>
              {events.map((event) => (
                <option key={event.id} value={event.id}>
                  {event.event_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-600">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none transition focus:border-[#112250] focus:bg-white"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-600">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-sm outline-none transition focus:border-[#112250] focus:bg-white"
            />
          </div>
        </div>
      </div>

      {/* FILTERED SUMMARY SLIDE */}
      <SlideShell
        title="Ringkasan Setelah Filter"
        subtitle="Data transaksi berdasarkan filter yang dipilih."
        icon={TrendingUp}
        controlsRef={summaryRef}
        onPrev={() => scrollBy(summaryRef, "left")}
        onNext={() => scrollBy(summaryRef, "right")}
      >
        <div className="w-[240px] flex-shrink-0 snap-start sm:w-[260px]">
          <SummaryCard
            icon={CheckCircle2}
            label="Transaksi Berhasil"
            value={formatNumber(reportSummary.successfulTransactions)}
            accent
          />
        </div>
        <div className="w-[240px] flex-shrink-0 snap-start sm:w-[260px]">
          <SummaryCard
            icon={Clock}
            label="Transaksi Menunggu"
            value={formatNumber(reportSummary.pendingTransactions)}
          />
        </div>
        <div className="w-[240px] flex-shrink-0 snap-start sm:w-[260px]">
          <SummaryCard
            icon={Ticket}
            label="Tiket Terjual"
            value={formatNumber(reportSummary.soldTickets)}
          />
        </div>
        <div className="w-[240px] flex-shrink-0 snap-start sm:w-[260px]">
          <SummaryCard
            icon={TrendingUp}
            label="Pendapatan Periode"
            value={formatRupiah(reportSummary.revenue)}
          />
        </div>
      </SlideShell>

      {/* EVENT PERFORMANCE SLIDE */}
      <SlideShell
        title="Performa Penjualan Event"
        subtitle="Ringkasan penjualan tiket untuk setiap event."
        icon={BarChart3}
        controlsRef={eventRef}
        onPrev={() => scrollBy(eventRef, "left")}
        onNext={() => scrollBy(eventRef, "right")}
      >
        {eventPerformance.length > 0 ? (
          eventPerformance.map((event) => (
            <div
              key={event.id}
              className="group w-[300px] flex-shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-white via-white to-slate-50 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]"
            >
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#112250]">
                    {event.event_name}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">
                    {event.venue_name || "Lokasi belum tersedia"}
                  </p>
                </div>
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#112250] shadow-sm">
                  <BarChart3 size={14} strokeWidth={2} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 p-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Tanggal
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#112250]">
                    {formatDate(event.event_date)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Terjual
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#112250]">
                    {formatNumber(event.soldTickets)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                    Transaksi
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#112250]">
                    {formatNumber(event.totalTransactions)}
                  </p>
                </div>
                {/* KOTAK PENDAPATAN DIBERI WARNA NAVY TINT */}
                <div className="rounded-lg border border-[#112250]/20 bg-[#112250]/[0.06] p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#112250]/70">
                    Pendapatan
                  </p>
                  <p className="mt-1 text-xs font-bold text-[#112250]">
                    {formatRupiah(event.revenue)}
                  </p>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="w-full py-6 text-center text-sm text-slate-400">
            Belum ada data event.
          </div>
        )}
      </SlideShell>

      {/* TRANSACTION HISTORY SLIDE */}
      <SlideShell
        title="Riwayat Transaksi Penjualan"
        subtitle={`${formatNumber(filteredBookings.length)} data ditemukan.`}
        icon={FileText}
        controlsRef={bookingRef}
        onPrev={() => scrollBy(bookingRef, "left")}
        onNext={() => scrollBy(bookingRef, "right")}
      >
        {filteredBookings.length > 0 ? (
          filteredBookings.map((booking, index) => {
            const status = getPaymentStatus(booking.payment_status);
            const StatusIcon = status.icon;
            return (
              <div
                key={`${booking.order_id}-${booking.event_id}-${booking.ticket_category}-${index}`}
                className="group w-[320px] flex-shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-white via-white to-slate-50 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]"
              >
                {/* HEADER CARD */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#112250]">
                      {booking.order_code || `#${booking.order_id}`}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {formatDate(booking.order_date)}
                    </p>
                  </div>
                  <span
                    className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${status.className}`}
                  >
                    <StatusIcon size={11} />
                    {status.label}
                  </span>
                </div>

                {/* BODY CARD */}
                <div className="space-y-3 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Pembeli</span>
                    <span className="truncate font-bold text-[#112250]">
                      {booking.customer_name || "-"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Event</span>
                    <span className="truncate font-semibold text-slate-700">
                      {booking.event_name || "-"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Kategori</span>
                    <span className="truncate font-semibold text-slate-700">
                      {booking.ticket_category || "-"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Jumlah</span>
                    <span className="font-bold text-slate-800">
                      {formatNumber(booking.quantity)}
                    </span>
                  </div>
                </div>

                {/* FOOTER CARD DIBERI WARNA NAVY TINT */}
                <div className="flex items-center justify-between border-t border-[#112250]/10 bg-[#112250]/[0.04] px-4 py-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#112250]/60">
                    Subtotal
                  </span>
                  <span className="text-sm font-black text-[#112250]">
                    {formatRupiah(booking.subtotal)}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="flex w-full flex-col items-center py-6">
            <div className="rounded-full border border-slate-200 bg-slate-50 p-4">
              <ReceiptText size={25} className="text-slate-400" />
            </div>
            <p className="mt-3 font-semibold text-slate-600">
              Belum ada transaksi
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Data transaksi akan muncul setelah ada pemesanan.
            </p>
          </div>
        )}
      </SlideShell>

      {/* FOOTER NOTE */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-gradient-to-br from-[#112250] via-[#16295a] to-[#1b3470] px-5 py-5 shadow-[0_10px_30px_rgba(17,34,80,0.18)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/5 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Laporan Penjualan TicketVerse
              </h3>
              <p className="mt-1 text-xs text-blue-100/80">
                Data ditampilkan berdasarkan event milik akun organizer yang
                sedang login.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-blue-100/80">
            <ArrowUpRight size={15} />
            Data diperbarui saat halaman dimuat atau di-refresh
          </div>
        </div>
      </div>
    </div>
  );
}