"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bell,
  Plus,
  Search,
  Users,
  CheckCircle2,
  Mail,
  Pencil,
  Trash2,
  X,
  Loader2,
  RefreshCw,
  User,
  AlertCircle,
  Info,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");
const API_URL = API_BASE_URL.endsWith("/api")
  ? API_BASE_URL
  : `${API_BASE_URL}/api`;
const NOTIFICATION_URL = `${API_URL}/notifications`;

export default function AdminNotifikasiPage() {
  const router = useRouter();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  
  const [activeSlide, setActiveSlide] = useState(0);
  const sliderRef = useRef(null);

  const getHeaders = useCallback(() => {
    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("token") ||
          localStorage.getItem("accessToken")
        : null;
    return {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  }, []);

  const request = useCallback(
    async (url, options = {}) => {
      const response = await fetch(url, {
        ...options,
        headers: { ...getHeaders(), ...options.headers },
        cache: "no-store",
      });
      const text = await response.text();
      let result = {};
      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        result = {};
      }
      if (!response.ok || result.success === false) {
        throw new Error(
          result.message || `Request gagal dengan status ${response.status}`
        );
      }
      return result;
    },
    [getHeaders]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const notificationData = await request(NOTIFICATION_URL);
      setNotifications(
        Array.isArray(notificationData.notifications)
          ? notificationData.notifications
          : []
      );
    } catch (err) {
      setError(err.message || "Gagal mengambil data notifikasi.");
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = notifications.length;
    const unread = notifications.filter(
      (item) => Number(item.is_read) === 0
    ).length;
    const read = total - unread;
    const recipients = new Set(
      notifications.map((item) => item.user_id).filter(Boolean)
    ).size;
    return { total, unread, read, recipients };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    const keyword = search.toLowerCase();
    return notifications.filter((item) => {
      const matchesSearch =
        String(item.title || "").toLowerCase().includes(keyword) ||
        String(item.message || "").toLowerCase().includes(keyword) ||
        String(item.fullname || "").toLowerCase().includes(keyword) ||
        String(item.email || "").toLowerCase().includes(keyword);
      const matchesFilter =
        filter === "all" ||
        (filter === "read" && Number(item.is_read) === 1) ||
        (filter === "unread" && Number(item.is_read) === 0);
      return matchesSearch && matchesFilter;
    });
  }, [notifications, search, filter]);

  // Reset posisi slide jika filter berubah
  useEffect(() => {
    setActiveSlide(0);
    if (sliderRef.current) {
      sliderRef.current.scrollTo({ left: 0, behavior: "smooth" });
    }
  }, [search, filter]);

  const handleScroll = () => {
    if (!sliderRef.current) return;
    const { scrollLeft, clientWidth } = sliderRef.current;
    // Hitung index berdasarkan pergeseran
    const index = Math.round(scrollLeft / (clientWidth * 0.85)); 
    setActiveSlide(index);
  };

  const goToSlide = (index) => {
    if (!sliderRef.current) return;
    // Lebar card + gap (diasumsikan sekitar 85% view width untuk mobile, atau fixed px)
    const cardWidth = sliderRef.current.children[0]?.clientWidth || 340;
    const gap = 16; 
    sliderRef.current.scrollTo({
      left: index * (cardWidth + gap),
      behavior: "smooth",
    });
    setActiveSlide(index);
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Yakin ingin menghapus notifikasi ini?"
    );
    if (!confirmed) return;
    setError("");
    setMessage("");
    try {
      await request(`${NOTIFICATION_URL}/${id}`, { method: "DELETE" });
      setNotifications((prev) =>
        prev.filter((item) => Number(item.id) !== Number(id))
      );
      setMessage("Notifikasi berhasil dihapus.");
    } catch (err) {
      setError(err.message || "Gagal menghapus notifikasi.");
    }
  };

  const formatDate = (date) => {
    if (!date) return "-";
    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) return "-";
    return parsedDate.toLocaleString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const statItems = [
    {
      title: "Total Notifikasi",
      value: stats.total,
      icon: Bell,
      iconBg: "bg-[#193556]/[0.06]",
      iconColor: "text-[#294A78]",
    },
    {
      title: "Belum Dibaca",
      value: stats.unread,
      icon: Mail,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
    },
    {
      title: "Sudah Dibaca",
      value: stats.read,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
    },
    {
      title: "Customer Terjangkau",
      value: stats.recipients,
      icon: Users,
      iconBg: "bg-sky-50",
      iconColor: "text-sky-600",
    },
  ];

  return (
    <div className="w-full min-w-0 space-y-6 pb-10">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9EB4D1]">
              <span>Administration</span>
              <span className="text-[#5275A5]/60">/</span>
              <span className="text-[#A9C7F7]">Notifikasi</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white md:text-3xl">
              Kelola Notifikasi
            </h1>
            <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-[#9EB4D1]">
              Kelola informasi dan kirim pemberitahuan kepada customer TicketVerse.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 sm:gap-3">
            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw
                size={15}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>
            <button
              onClick={() => router.push("/superadmin/kelola-notif/tambah")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#10233D] shadow-lg transition hover:bg-slate-100"
            >
              <Plus size={16} />
              Buat Notifikasi
            </button>
          </div>
        </div>
      </div>

      {/* ALERTS */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="flex items-center justify-between overflow-hidden rounded-xl border border-[#5275A5]/30 bg-[#193556]/[0.06] p-4 text-[12.5px] font-medium text-[#10233D] shadow-sm"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={18} className="text-[#294A78]" />
              {message}
            </span>
            <button onClick={() => setMessage("")} className="hover:text-[#10233D]">
              <X size={18} />
            </button>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: -10 }}
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={{ opacity: 0, height: 0, y: -10 }}
            className="flex items-center justify-between overflow-hidden rounded-xl border border-slate-300 bg-slate-50 p-4 text-[12.5px] font-medium text-slate-700 shadow-sm"
          >
            <span className="flex items-center gap-2">
              <AlertCircle size={18} className="text-slate-500" />
              {error}
            </span>
            <button onClick={() => setError("")} className="hover:text-slate-900">
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* STATS CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statItems.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.06] blur-2xl" />
              <div className="relative flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    {item.title}
                  </p>
                  <h2 className="mt-2 text-3xl font-bold text-[#10233D]">
                    {item.value}
                  </h2>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/60 ${item.iconBg} ${item.iconColor} shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}
                >
                  <Icon size={20} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* SLIDER NOTIFIKASI SECTION */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 p-5 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-base font-bold text-[#10233D]">
              Riwayat Notifikasi
            </h2>
            <p className="mt-1 text-[12px] text-slate-500">
              Daftar notifikasi yang sudah dibuat admin.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:gap-3">
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari notifikasi..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50/60 pl-9 pr-4 text-[12px] font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:bg-white focus:ring-4 focus:ring-[#5275A5]/10 sm:w-64"
              />
            </div>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-[12px] font-medium text-slate-700 outline-none transition-all focus:border-[#5275A5]/60 focus:ring-4 focus:ring-[#5275A5]/10"
            >
              <option value="all">Semua Status</option>
              <option value="read">Sudah Dibaca</option>
              <option value="unread">Belum Dibaca</option>
            </select>
          </div>
        </div>

        <div className="p-5">
          {loading ? (
            <div className="flex min-h-[250px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
                <Loader2 className="animate-spin text-[#294A78]" size={26} />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-600">
                Memuat notifikasi...
              </p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="flex min-h-[250px] flex-col items-center justify-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                <Bell size={24} />
              </div>
              <p className="mt-3 text-sm font-bold text-[#10233D]">
                Belum ada notifikasi
              </p>
              <p className="mt-1 text-[12px] text-slate-500">
                Notifikasi yang kamu buat akan muncul di sini.
              </p>
            </div>
          ) : (
            <>
              {/* SLIDER CONTAINER */}
              <div
                ref={sliderRef}
                onScroll={handleScroll}
                className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-4 pt-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
              >
                {filteredNotifications.map((item) => (
                  <div
                    key={item.id}
                    className="group relative w-[85vw] flex-shrink-0 snap-start sm:w-[340px] overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#5275A5]/40 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
                  >
                    <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#5275A5]/[0.05] blur-2xl" />
                    
                    {/* Header Card */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                        <Bell size={18} />
                      </div>
                      <div className="flex gap-1.5 opacity-80 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={() =>
                            router.push(
                              `/superadmin/kelola-notif/edit/${item.id}`
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-[#5275A5]/30 hover:bg-[#193556]/[0.06] hover:text-[#294A78] active:scale-95"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:scale-95"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Body Card */}
                    <div className="mt-4">
                      <h3 className="line-clamp-1 text-[14px] font-bold text-[#10233D]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-[12px] leading-relaxed text-slate-500">
                        {item.message}
                      </p>
                    </div>

                    {/* Footer Card */}
                    <div className="mt-5 border-t border-slate-100 pt-4 flex items-center justify-between">
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#10233D] to-[#193556] text-[10px] font-bold text-white">
                          {String(item.fullname || "C").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold text-[#10233D]">
                            {item.fullname || item.name || `Customer #${item.user_id}`}
                          </p>
                          <p className="text-[9.5px] font-medium text-slate-400">
                            {formatDate(item.created_at)}
                          </p>
                        </div>
                      </div>
                      
                      {Number(item.is_read) === 1 ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-700">
                          <CheckCircle2 size={10} />
                          Dibaca
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-700">
                          <Mail size={10} />
                          Belum
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* SLIDER CONTROLS */}
              <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-[11.5px] font-medium text-slate-500">
                  Menampilkan <strong className="text-[#10233D]">{filteredNotifications.length}</strong> notifikasi
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => goToSlide(Math.max(0, activeSlide - 1))}
                    disabled={activeSlide === 0}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#5275A5]/40 hover:text-[#10233D] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  
                  <span className="text-[11px] font-bold text-[#294A78]">
                    {activeSlide + 1} / {filteredNotifications.length}
                  </span>

                  <button
                    onClick={() => goToSlide(Math.min(filteredNotifications.length - 1, activeSlide + 1))}
                    disabled={activeSlide === filteredNotifications.length - 1}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#5275A5]/40 hover:text-[#10233D] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}