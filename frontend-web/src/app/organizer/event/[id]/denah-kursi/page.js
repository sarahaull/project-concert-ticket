"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Armchair,
  Plus,
  RefreshCw,
  Save,
  Loader2,
  MapPin,
  LayoutGrid,
  Ticket,
  Users,
  CheckCircle2,
  AlertCircle,
  ChevronRight,
  X,
} from "lucide-react";

const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const API_ROOT = RAW_API_URL.replace(/\/+$/, "").replace(/\/api$/i, "");
const API_BASE = `${API_ROOT}/api`;

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:bg-white focus:ring-4 focus:ring-[#5275A5]/10 disabled:bg-slate-50";

const initialSection = {
  ticket_category_id: "",
  section_code: "",
  section_name: "",
  seat_mode: "NUMBERED",
  rows: 5,
  seats_per_row: 10,
};

const getToken = () => {
  if (typeof window === "undefined") return "";
  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    ""
  );
};

async function apiRequest(endpoint, options = {}) {
  const token = getToken();

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data || data.success === false) {
    throw new Error(
      data?.message || `Request gagal (${response.status}).`
    );
  }

  return data;
}

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));

const normalizeArray = (value) => {
  if (Array.isArray(value)) return value;
  return [];
};

const getSeatStatus = (status) => {
  const value = String(status || "Available").toLowerCase();
  if (value === "available") return "available";
  if (value === "reserved") return "reserved";
  if (value === "booked" || value === "sold") return "booked";
  return "unavailable";
};

const SEAT_STYLES = {
  available: {
    body: "bg-gradient-to-b from-emerald-100 to-emerald-200 border-emerald-400 text-emerald-900",
    backrest: "bg-emerald-400/70",
    glow: "group-hover:shadow-emerald-300/60",
    label: "Tersedia",
  },
  reserved: {
    body: "bg-gradient-to-b from-amber-100 to-amber-200 border-amber-400 text-amber-900",
    backrest: "bg-amber-400/70",
    glow: "group-hover:shadow-amber-300/60",
    label: "Dipesan",
  },
  booked: {
    body: "bg-gradient-to-b from-slate-300 to-slate-400 border-slate-500 text-slate-700",
    backrest: "bg-slate-500/70",
    glow: "group-hover:shadow-slate-400/60",
    label: "Terjual",
  },
  unavailable: {
    body: "bg-gradient-to-b from-red-100 to-red-200 border-red-400 text-red-800",
    backrest: "bg-red-400/70",
    glow: "group-hover:shadow-red-300/60",
    label: "Tidak tersedia",
  },
};

function Seat({ seat, rowLabel }) {
  const status = getSeatStatus(seat.status);
  const styles = SEAT_STYLES[status] || SEAT_STYLES.unavailable;

  return (
    <div className="group relative">
      <div
        className={`relative flex h-9 w-9 flex-col items-center justify-end rounded-md border-2 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${styles.body} ${styles.glow}`}
      >
        <div
          className={`absolute left-1 right-1 top-0.5 h-1.5 rounded-t-sm ${styles.backrest}`}
        />
        <span className="relative z-10 pb-1 text-[9px] font-black">
          {seat.seat_number}
        </span>
      </div>

      <div className="pointer-events-none absolute -top-10 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[10px] font-semibold text-white opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100">
        {rowLabel}
        {seat.seat_number} · {styles.label}
        <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b border-r border-slate-700 bg-slate-900" />
      </div>
    </div>
  );
}

export default function DenahKursiPage() {
  const params = useParams();
  const router = useRouter();
  const eventId = params?.id;

  const [event, setEvent] = useState(null);
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showForm, setShowForm] = useState(false);
  const [selectedSection, setSelectedSection] = useState(null);

  const [form, setForm] = useState(initialSection);

  const [notification, setNotification] = useState({
    type: "",
    message: "",
  });

  const notify = (type, message) => {
    setNotification({ type, message });
  };

  const loadData = useCallback(async () => {
    if (!eventId) return;

    try {
      setLoading(true);
      setNotification({ type: "", message: "" });

      const [seatData, categoryData] = await Promise.all([
        apiRequest(`/seats/events/${eventId}`),
        apiRequest(`/ticket-categories/event/${eventId}`),
      ]);

      setEvent(seatData.event || null);
      setSections(normalizeArray(seatData.sections));

      setCategories(normalizeArray(categoryData.ticket_categories));
    } catch (error) {
      console.error("LOAD SEAT MAP ERROR:", error);
      notify("error", error.message);
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statistics = useMemo(() => {
    const allSeats = sections.flatMap((section) =>
      normalizeArray(section.seats)
    );

    return {
      sections: sections.length,
      total: allSeats.length,
      available: allSeats.filter(
        (seat) => getSeatStatus(seat.status) === "available"
      ).length,
      reserved: allSeats.filter(
        (seat) => getSeatStatus(seat.status) === "reserved"
      ).length,
      booked: allSeats.filter(
        (seat) => getSeatStatus(seat.status) === "booked"
      ).length,
    };
  }, [sections]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const openCreateForm = () => {
    setForm(initialSection);
    setShowForm(true);
    setNotification({ type: "", message: "" });
  };

  const generateSeats = (rows, seatsPerRow) => {
    const seats = [];
    const rowCount = Number(rows);
    const seatCount = Number(seatsPerRow);

    for (let row = 0; row < rowCount; row++) {
      const rowLabel = String.fromCharCode(65 + row);
      for (let column = 1; column <= seatCount; column++) {
        seats.push({
          row_label: rowLabel,
          seat_number: String(column),
          position_x: column,
          position_y: row + 1,
        });
      }
    }
    return seats;
  };

  const handleCreateSection = async (e) => {
    e.preventDefault();
    if (saving) return;

    if (!form.ticket_category_id) {
      return notify("error", "Kategori tiket wajib dipilih.");
    }
    if (!form.section_code.trim()) {
      return notify("error", "Kode area wajib diisi.");
    }
    if (!form.section_name.trim()) {
      return notify("error", "Nama area wajib diisi.");
    }

    if (form.seat_mode === "NUMBERED") {
      const rows = Number(form.rows);
      const seats = Number(form.seats_per_row);

      if (
        !Number.isInteger(rows) ||
        !Number.isInteger(seats) ||
        rows < 1 ||
        rows > 26 ||
        seats < 1 ||
        seats > 100 ||
        rows * seats > 1000
      ) {
        return notify(
          "error",
          "Jumlah kursi tidak valid. Maksimal 1.000 kursi per area."
        );
      }
    }

    try {
      setSaving(true);
      setNotification({ type: "info", message: "Menyimpan area kursi..." });

      const sectionPayload = {
        ticket_category_id: Number(form.ticket_category_id),
        section_code: form.section_code.trim().toUpperCase(),
        section_name: form.section_name.trim(),
        seat_mode: form.seat_mode,
        map_position: { x: 0, y: 0 },
      };

      const sectionData = await apiRequest(
        `/seats/events/${eventId}/sections`,
        {
          method: "POST",
          body: JSON.stringify(sectionPayload),
        }
      );

      const sectionId =
        sectionData.section?.id ||
        sectionData.event_section?.id ||
        sectionData.id;

      if (!sectionId) {
        throw new Error(
          "Area berhasil dibuat, tetapi ID area tidak ditemukan pada response backend."
        );
      }

      if (form.seat_mode === "NUMBERED") {
        notify("info", "Membuat daftar kursi...");
        const seats = generateSeats(form.rows, form.seats_per_row);
        await apiRequest(`/seats/sections/${sectionId}/seats`, {
          method: "POST",
          body: JSON.stringify({ seats }),
        });
      }

      setShowForm(false);
      setForm(initialSection);
      notify("success", "Area dan konfigurasi kursi berhasil disimpan.");
      await loadData();
    } catch (error) {
      console.error("CREATE SECTION ERROR:", error);
      notify("error", error.message);
    } finally {
      setSaving(false);
    }
  };

  const getCategory = (categoryId) =>
    categories.find(
      (category) => Number(category.id) === Number(categoryId)
    );

  return (
    <div className="w-full min-w-0 space-y-6 pb-10">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <Link
              href={`/organizer/event/${eventId}/tiket`}
              className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/40 bg-white/10 text-white backdrop-blur-sm transition hover:bg-white/15"
            >
              <ArrowLeft size={18} />
            </Link>

            <div>
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#9EB4D1]">
                <span>Organizer</span>
                <span className="text-[#5275A5]/60">/</span>
                <span>Events</span>
                <span className="text-[#5275A5]/60">/</span>
                <span className="text-[#A9C7F7]">Denah Kursi</span>
              </div>

              <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[28px]">
                Pengaturan Denah Kursi
              </h1>

              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#9EB4D1]">
                {event?.event_name || "Atur area dan tempat duduk event."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh Data
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              disabled={loading || categories.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#10233D] shadow-lg transition hover:bg-slate-100 disabled:opacity-50"
            >
              <Plus size={17} />
              Tambah Area
            </button>
          </div>
        </div>
      </div>

      {/* NOTIFICATION */}
      {notification.message && (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[12.5px] font-medium ${
            notification.type === "success"
              ? "border-[#5275A5]/30 bg-[#193556]/[0.06] text-[#10233D]"
              : notification.type === "info"
              ? "border-slate-200 bg-slate-50 text-slate-700"
              : "border-slate-300 bg-slate-100 text-slate-700"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 size={18} className="text-[#294A78]" />
          ) : notification.type === "info" ? (
            <Loader2 size={18} className="animate-spin" />
          ) : (
            <AlertCircle size={18} />
          )}
          <span className="flex-1">{notification.message}</span>
          <button
            type="button"
            onClick={() => setNotification({ type: "", message: "" })}
            className="opacity-60 transition hover:opacity-100"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* STATS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total Area",
            value: statistics.sections,
            icon: LayoutGrid,
            desc: "Area tempat duduk",
          },
          {
            label: "Total Kursi",
            value: statistics.total,
            icon: Armchair,
            desc: "Kapasitas keseluruhan",
          },
          {
            label: "Kursi Tersedia",
            value: statistics.available,
            icon: CheckCircle2,
            desc: "Siap dipesan",
          },
          {
            label: "Kursi Terisi",
            value: statistics.reserved + statistics.booked,
            icon: Users,
            desc: "Dipesan & terjual",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]"
            >
              <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />

              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-3 text-2xl font-bold tracking-tight text-[#10233D]">
                    {item.value.toLocaleString("id-ID")}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    {item.desc}
                  </p>
                </div>
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78] shadow-sm">
                  <Icon size={20} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* LEGEND */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-wrap items-center gap-5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Keterangan Kursi
          </span>
          {[
            ["available", "Tersedia"],
            ["reserved", "Dipesan"],
            ["booked", "Terjual"],
          ].map(([type, label]) => {
            const styles = SEAT_STYLES[type];
            return (
              <div key={type} className="flex items-center gap-2">
                <div
                  className={`relative flex h-5 w-5 items-end justify-center rounded-md border-2 shadow-sm ${styles.body}`}
                >
                  <div
                    className={`absolute left-0.5 right-0.5 top-0 h-1 rounded-t-sm ${styles.backrest}`}
                  />
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* MAIN GRID */}
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <div>
                <h2 className="text-base font-bold text-[#10233D]">
                  Visual Denah Kursi
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Tampilan area dan posisi tempat duduk event.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5275A5]/20 bg-[#193556]/[0.06] px-3 py-1.5 text-[11px] font-bold text-[#294A78]">
                <LayoutGrid size={13} />
                {sections.length} Area
              </span>
            </div>

            <div className="p-5 sm:p-6">
              {loading ? (
                <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-slate-400">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-sm">
                    <Loader2 size={26} className="animate-spin text-[#294A78]" />
                  </div>
                  <p className="text-sm">Memuat denah kursi...</p>
                </div>
              ) : sections.length === 0 ? (
                <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-5 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-white text-[#294A78] shadow-sm">
                    <Armchair size={30} />
                  </div>
                  <h3 className="mt-4 font-bold text-[#10233D]">
                    Belum Ada Area Kursi
                  </h3>
                  <p className="mt-2 max-w-sm text-sm text-slate-500">
                    Tambahkan area terlebih dahulu dan hubungkan dengan kategori
                    tiket event.
                  </p>
                  <button
                    type="button"
                    onClick={openCreateForm}
                    disabled={categories.length === 0}
                    className="mt-5 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-5 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(16,35,61,0.35)] transition hover:from-[#193556] hover:to-[#294A78] disabled:opacity-50"
                  >
                    Tambahkan Area Pertama
                  </button>
                </div>
              ) : (
                <div className="space-y-8">
                  <div className="mx-auto max-w-lg rounded-xl border-2 border-[#5275A5]/40 bg-gradient-to-b from-[#193556] to-[#10233D] py-3 text-center text-[11px] font-bold tracking-[0.3em] text-white shadow-[0_6px_20px_rgba(16,35,61,0.35)]">
                    STAGE / PANGGUNG
                  </div>

                  {sections.map((section) => {
                    const seats = normalizeArray(section.seats);
                    const category = getCategory(section.ticket_category_id);

                    const groupedRows = seats.reduce((result, seat) => {
                      const key = seat.row_label || "-";
                      if (!result[key]) result[key] = [];
                      result[key].push(seat);
                      return result;
                    }, {});

                    const rows = Object.entries(groupedRows).sort(([a], [b]) =>
                      a.localeCompare(b)
                    );

                    const availableCount = seats.filter(
                      (seat) => getSeatStatus(seat.status) === "available"
                    ).length;
                    const filledCount = seats.length - availableCount;

                    return (
                      <div
                        key={section.id}
                        className={`relative overflow-hidden rounded-2xl border p-4 transition sm:p-5 ${
                          selectedSection === section.id
                            ? "border-[#5275A5]/50 bg-gradient-to-br from-[#193556]/[0.04] to-white shadow-[0_4px_20px_rgba(16,35,61,0.08)]"
                            : "border-slate-200 bg-gradient-to-br from-slate-50/60 to-white hover:border-[#5275A5]/30"
                        }`}
                      >
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => setSelectedSection(section.id)}
                            className="text-left"
                          >
                            <div className="flex items-center gap-2">
                              <span className="rounded-lg bg-gradient-to-b from-[#10233D] to-[#193556] px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
                                {section.section_code}
                              </span>
                              <h3 className="font-bold text-[#10233D]">
                                {section.section_name}
                              </h3>
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {category?.category_name ||
                                section.category_name ||
                                "Kategori tiket"}{" "}
                              · {seats.length} kursi
                            </p>
                          </button>
                          <span className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm font-bold text-[#10233D] shadow-sm">
                            {formatRupiah(category?.price || section.price)}
                          </span>
                        </div>

                        {String(section.seat_mode).toUpperCase() ===
                        "GENERAL" ? (
                          <div className="rounded-xl border border-[#5275A5]/25 bg-[#193556]/[0.05] p-6 text-center">
                            <Users
                              size={28}
                              className="mx-auto text-[#294A78]"
                            />
                            <p className="mt-2 text-sm font-bold text-[#10233D]">
                              General Admission
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Area ini menggunakan tiket bebas tanpa nomor kursi.
                            </p>
                          </div>
                        ) : seats.length === 0 ? (
                          <p className="py-8 text-center text-sm text-slate-400">
                            Belum ada kursi di area ini.
                          </p>
                        ) : (
                          <div className="overflow-x-auto pb-2">
                            <div className="mx-auto inline-flex min-w-max flex-col items-center gap-2.5 rounded-xl border border-slate-200/60 bg-white/60 p-4">
                              {rows.map(([rowLabel, rowSeats]) => {
                                const sortedSeats = [...rowSeats].sort(
                                  (a, b) =>
                                    Number(a.seat_number) -
                                    Number(b.seat_number)
                                );

                                const midPoint = Math.ceil(
                                  sortedSeats.length / 2
                                );
                                const leftHalf = sortedSeats.slice(0, midPoint);
                                const rightHalf = sortedSeats.slice(midPoint);

                                const renderSeatGroup = (group) => (
                                  <div className="flex gap-1.5">
                                    {group.map((seat) => (
                                      <Seat
                                        key={seat.id}
                                        seat={seat}
                                        rowLabel={rowLabel}
                                      />
                                    ))}
                                  </div>
                                );

                                return (
                                  <div
                                    key={rowLabel}
                                    className="flex items-center gap-3"
                                  >
                                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-500">
                                      {rowLabel}
                                    </span>

                                    {renderSeatGroup(leftHalf)}

                                    <span className="flex h-6 w-6 items-center justify-center text-[9px] font-bold text-slate-300">
                                      |
                                    </span>

                                    {renderSeatGroup(rightHalf)}

                                    <span className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-[10px] font-black text-slate-500">
                                      {rowLabel}
                                    </span>
                                  </div>
                                );
                              })}

                              <div className="mt-2 flex items-center justify-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                                <span className="h-px w-10 bg-slate-200" />
                                Aisle
                                <span className="h-px w-10 bg-slate-200" />
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="mt-5 flex justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
                          <span>
                            Tersedia:{" "}
                            <strong className="text-emerald-700">
                              {availableCount}
                            </strong>
                          </span>
                          <span>
                            Terisi:{" "}
                            <strong className="text-slate-700">
                              {filledCount}
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SIDEBAR */}
        <aside className="space-y-5">
          <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

            <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                  <Ticket size={15} />
                </div>
                <h3 className="font-bold text-[#10233D]">Kategori Tiket</h3>
              </div>
              <p className="mt-1.5 text-xs text-slate-500">
                Kategori yang tersedia untuk event ini.
              </p>
            </div>

            <div className="space-y-3 p-5">
              {categories.map((category) => {
                const linked = sections.filter(
                  (section) =>
                    Number(section.ticket_category_id) === Number(category.id)
                );
                return (
                  <div
                    key={category.id}
                    className="rounded-xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#10233D]">
                        {category.category_name}
                      </span>
                      <span className="rounded-full border border-[#5275A5]/20 bg-[#193556]/[0.06] px-2 py-0.5 text-[10px] font-bold text-[#294A78]">
                        {linked.length} Area
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#10233D]">
                      {formatRupiah(category.price)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Kuota: {category.quota}
                    </p>
                  </div>
                );
              })}

              {categories.length === 0 && !loading && (
                <p className="text-xs text-slate-600">
                  Belum ada kategori tiket. Buat kategori tiket terlebih dahulu.
                </p>
              )}
            </div>

            <div className="border-t border-slate-100 p-5 pt-0">
              <Link
                href={`/organizer/event/${eventId}/tiket`}
                className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 transition hover:bg-slate-50 hover:text-[#10233D]"
              >
                Kelola Kategori Tiket
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/20 bg-gradient-to-br from-[#193556]/[0.05] via-white to-[#193556]/[0.03] p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
            <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/10 blur-2xl" />

            <div className="relative flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#5275A5]/30 bg-[#193556]/[0.08] text-[#294A78]">
                <MapPin size={15} />
              </div>
              <h3 className="text-sm font-bold text-[#10233D]">
                Informasi Denah
              </h3>
            </div>
            <div className="relative mt-4 space-y-3 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>Total area</span>
                <strong className="text-[#10233D]">
                  {statistics.sections}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Total kursi</span>
                <strong className="text-[#10233D]">{statistics.total}</strong>
              </div>
              <div className="flex justify-between">
                <span>Kursi tersedia</span>
                <strong className="text-emerald-700">
                  {statistics.available}
                </strong>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* MODAL */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="my-auto w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-[#091626] via-[#10233D] to-[#193556] px-6 py-5">
              <div className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[#8AB4F8]/10 blur-2xl" />

              <div className="relative flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Tambah Area Kursi
                  </h2>
                  <p className="mt-1 text-xs text-[#9EB4D1]">
                    Hubungkan area dengan kategori tiket.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <form onSubmit={handleCreateSection} className="space-y-5 p-6">
              <div>
                <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Kategori Tiket *
                </label>
                <select
                  name="ticket_category_id"
                  value={form.ticket_category_id}
                  onChange={handleChange}
                  required
                  className={inputClass}
                >
                  <option value="">Pilih kategori tiket</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.category_name} - {formatRupiah(category.price)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Kode Area *
                  </label>
                  <input
                    name="section_code"
                    value={form.section_code}
                    onChange={handleChange}
                    maxLength={20}
                    placeholder="VIP-A"
                    required
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Nama Area *
                  </label>
                  <input
                    name="section_name"
                    value={form.section_name}
                    onChange={handleChange}
                    maxLength={100}
                    placeholder="VIP Depan"
                    required
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Mode Tempat Duduk
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      value: "NUMBERED",
                      label: "Nomor Kursi",
                      description: "Pembeli memilih kursi tertentu.",
                      icon: Armchair,
                    },
                    {
                      value: "GENERAL",
                      label: "General Admission",
                      description: "Tiket bebas tanpa nomor kursi.",
                      icon: Users,
                    },
                  ].map((mode) => {
                    const Icon = mode.icon;
                    const active = form.seat_mode === mode.value;
                    return (
                      <button
                        type="button"
                        key={mode.value}
                        onClick={() =>
                          setForm((previous) => ({
                            ...previous,
                            seat_mode: mode.value,
                          }))
                        }
                        className={`rounded-xl border p-4 text-left transition ${
                          active
                            ? "border-[#5275A5]/50 bg-[#193556]/[0.04] ring-2 ring-[#5275A5]/15"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                            active
                              ? "bg-[#193556]/[0.08] text-[#294A78]"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <Icon size={17} />
                        </div>
                        <p className="mt-3 text-sm font-bold text-[#10233D]">
                          {mode.label}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {mode.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {form.seat_mode === "NUMBERED" && (
                <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Jumlah Baris
                    </label>
                    <input
                      type="number"
                      name="rows"
                      min="1"
                      max="26"
                      value={form.rows}
                      onChange={handleChange}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Kursi per Baris
                    </label>
                    <input
                      type="number"
                      name="seats_per_row"
                      min="1"
                      max="100"
                      value={form.seats_per_row}
                      onChange={handleChange}
                      required
                      className={inputClass}
                    />
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-200 pt-3 sm:col-span-2">
                    <span className="text-xs text-slate-500">
                      Total kursi yang akan dibuat
                    </span>
                    <strong className="text-lg text-[#10233D]">
                      {Math.max(0, Number(form.rows) || 0) *
                        Math.max(0, Number(form.seats_per_row) || 0)}{" "}
                      kursi
                    </strong>
                  </div>
                </div>
              )}

              <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowForm(false)}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-6 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(16,35,61,0.35)] transition hover:from-[#193556] hover:to-[#294A78] disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 size={17} className="animate-spin" />
                      Menyimpan...
                    </>
                  ) : (
                    <>
                      <Save size={17} />
                      Simpan Area
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}