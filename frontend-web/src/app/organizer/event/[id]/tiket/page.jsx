"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Ticket,
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Loader2,
  RefreshCw,
  Tag,
  Wallet,
  Layers,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  Music,
  Users,
  TrendingUp,
  CircleDollarSign,
  Map,
} from "lucide-react";

const RAW_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const API_ROOT = RAW_API_URL.replace(/\/+$/, "").replace(/\/api$/i, "");
const API_BASE = `${API_ROOT}/api`;

const INITIAL_FORM = {
  category_name: "",
  price: "",
  quota: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#5275A5]/60 focus:bg-white focus:ring-4 focus:ring-[#5275A5]/10 disabled:bg-slate-50";

const labelClass =
  "mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500";

const getToken = () => {
  if (typeof window === "undefined") return "";

  return (
    localStorage.getItem("token") ||
    localStorage.getItem("accessToken") ||
    ""
  );
};

const parseResponse = async (response) => {
  const data = await response.json().catch(() => null);

  if (!data) {
    throw new Error("Response backend tidak valid.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || data.error || `Request gagal (${response.status}).`
    );
  }

  return data;
};

const getEventData = (data) => {
  return data?.event || data?.data?.event || data?.data || data;
};

const getTicketCategories = (data) => {
  if (Array.isArray(data)) return data;

  const categories =
    data?.ticket_categories ||
    data?.data?.ticket_categories ||
    data?.categories ||
    data?.data?.categories ||
    data?.data;

  return Array.isArray(categories) ? categories : [];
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

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

export default function KelolaTiketEventPage() {
  const params = useParams();
  const eventId = params?.id;

  const [event, setEvent] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);

  const [notification, setNotification] = useState({
    type: "",
    message: "",
  });

  const [formError, setFormError] = useState("");

  const apiRequest = useCallback(async (endpoint, options = {}) => {
    const token = getToken();

    if (!token) {
      throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
    }

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      cache: "no-store",
    });

    return parseResponse(response);
  }, []);

  const loadData = useCallback(async () => {
    if (!eventId) return;

    try {
      setLoading(true);
      setNotification({ type: "", message: "" });

      const [eventResponse, categoryResponse] = await Promise.all([
        apiRequest(`/events/organizer/my-events/${eventId}`),
        apiRequest(`/ticket-categories/event/${eventId}`),
      ]);

      const eventData = getEventData(eventResponse);
      const categoryList = getTicketCategories(categoryResponse);

      setEvent(eventData);
      setCategories(categoryList);
    } catch (error) {
      console.error("LOAD TICKET DATA ERROR:", error);

      setNotification({
        type: "error",
        message: error.message || "Gagal mengambil data event dan tiket.",
      });
    } finally {
      setLoading(false);
    }
  }, [eventId, apiRequest]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const statistics = useMemo(() => {
    return categories.reduce(
      (result, category) => {
        const quota = Number(category.quota || 0);
        const remaining = Number(category.remaining_ticket || 0);

        result.totalQuota += quota;
        result.remaining += remaining;
        result.sold += Math.max(0, quota - remaining);
        result.revenuePotential += Number(category.price || 0) * quota;

        return result;
      },
      {
        totalQuota: 0,
        remaining: 0,
        sold: 0,
        revenuePotential: 0,
      }
    );
  }, [categories]);

  const filteredCategories = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return categories;

    return categories.filter((category) =>
      String(category.category_name || "")
        .toLowerCase()
        .includes(keyword)
    );
  }, [categories, search]);

  const notify = (type, message) => {
    setNotification({ type, message });
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFormError("");
  };

  const resetForm = () => {
    setForm(INITIAL_FORM);
    setEditingId(null);
    setShowForm(false);
    setFormError("");
  };

  const openAddForm = () => {
    setForm(INITIAL_FORM);
    setEditingId(null);
    setFormError("");
    setShowForm(true);
    setNotification({ type: "", message: "" });
  };

  const openEditForm = (category) => {
    setEditingId(category.id);

    setForm({
      category_name: category.category_name || "",
      price: String(category.price ?? ""),
      quota: String(category.quota ?? ""),
    });

    setFormError("");
    setShowForm(true);
    setNotification({ type: "", message: "" });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const validateForm = () => {
    if (!form.category_name.trim()) {
      return "Nama kategori tiket wajib diisi.";
    }

    if (form.category_name.trim().length > 100) {
      return "Nama kategori maksimal 100 karakter.";
    }

    if (
      form.price === "" ||
      !Number.isSafeInteger(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      return "Harga tiket harus berupa angka bulat dan tidak boleh negatif.";
    }

    if (
      form.quota === "" ||
      !Number.isSafeInteger(Number(form.quota)) ||
      Number(form.quota) < 1
    ) {
      return "Kuota tiket minimal 1 dan harus berupa angka bulat.";
    }

    if (editingId) {
      const currentCategory = categories.find(
        (item) => String(item.id) === String(editingId)
      );

      if (currentCategory) {
        const currentQuota = Number(currentCategory.quota || 0);
        const remaining = Number(currentCategory.remaining_ticket || 0);
        const sold = Math.max(0, currentQuota - remaining);

        if (Number(form.quota) < sold) {
          return `Kuota tidak boleh lebih kecil dari jumlah tiket yang sudah terjual (${sold}).`;
        }
      }
    }

    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (saving) return;

    const error = validateForm();

    if (error) {
      setFormError(error);
      return;
    }

    try {
      setSaving(true);
      setFormError("");
      setNotification({ type: "", message: "" });

      const payload = {
        event_id: Number(eventId),
        category_name: form.category_name.trim(),
        price: Number(form.price),
        quota: Number(form.quota),
      };

      if (editingId) {
        await apiRequest(`/ticket-categories/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });

        notify("success", "Kategori tiket berhasil diperbarui.");
      } else {
        await apiRequest("/ticket-categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });

        notify("success", "Kategori tiket berhasil ditambahkan.");
      }

      resetForm();
      await loadData();
    } catch (error) {
      console.error("SAVE TICKET CATEGORY ERROR:", error);

      setFormError(error.message || "Gagal menyimpan kategori tiket.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category) => {
    const confirmed = window.confirm(
      `Apakah Anda yakin ingin menghapus kategori "${category.category_name}"?`
    );

    if (!confirmed) return;

    try {
      setDeletingId(category.id);
      setNotification({ type: "", message: "" });

      await apiRequest(`/ticket-categories/${category.id}`, {
        method: "DELETE",
      });

      notify("success", "Kategori tiket berhasil dihapus.");

      await loadData();
    } catch (error) {
      console.error("DELETE TICKET CATEGORY ERROR:", error);

      notify("error", error.message || "Gagal menghapus kategori tiket.");
    } finally {
      setDeletingId(null);
    }
  };

  if (loading && !event) {
    return (
      <div className="flex min-h-[65vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#5275A5]/30 bg-white shadow-[0_4px_16px_rgba(15,23,42,0.08)]">
            <Loader2 size={26} className="animate-spin text-[#294A78]" />
          </div>

          <p className="mt-4 text-sm font-medium text-slate-500">
            Memuat data event dan tiket...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 pb-10">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/30 bg-gradient-to-b from-[#091626] via-[#10233D] to-[#193556] px-6 py-6 shadow-[0_10px_30px_rgba(7,18,35,0.35)] md:px-8 md:py-7">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-[#8AB4F8]/10 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4">
            <Link
              href="/organizer/event"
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
                <span className="text-[#A9C7F7]">Kelola Tiket</span>
              </div>

              <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[28px]">
                Kelola Tiket
              </h1>

              <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-[#9EB4D1]">
                Atur kategori, harga, kuota, dan denah tiket event.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#5275A5]/40 bg-white/10 px-4 py-2.5 text-[12.5px] font-semibold text-white backdrop-blur-sm transition hover:bg-white/15 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh Data
          </button>
        </div>
      </div>

      {/* NOTIFICATION */}
      {notification.message && (
        <div
          className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-[12.5px] font-medium ${
            notification.type === "success"
              ? "border-[#5275A5]/30 bg-[#193556]/[0.06] text-[#10233D]"
              : "border-slate-300 bg-slate-100 text-slate-700"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 size={18} className="text-[#294A78]" />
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

      {/* EVENT INFORMATION */}
      {event && (
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

          <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              {event.poster ? (
                <img
                  src={
                    event.poster.startsWith("http")
                      ? event.poster
                      : `${API_ROOT}${
                          event.poster.startsWith("/") ? "" : "/"
                        }${event.poster}`
                  }
                  alt={event.event_name || "Poster event"}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-300">
                  <Ticket size={32} />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-[#5275A5]/20 bg-[#193556]/[0.06] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#10233D]">
                  Event
                </span>

                <span className="rounded-full border border-[#5275A5]/20 bg-[#193556]/[0.06] px-3 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#294A78]">
                  {event.status || "Belum ada status"}
                </span>
              </div>

              <h2 className="text-xl font-bold text-[#10233D]">
                {event.event_name || "Nama Event"}
              </h2>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-2">
                  <CalendarDays size={15} className="text-[#294A78]" />
                  {formatDate(event.event_date)}
                </span>

                <span className="flex items-center gap-2">
                  <Music size={15} className="text-[#294A78]" />
                  {event.event_time || "-"}
                </span>

                <span className="flex items-center gap-2">
                  <Tag size={15} className="text-[#294A78]" />
                  ID Event: {event.id}
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-slate-50 to-white px-5 py-4 sm:min-w-36">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Kategori
              </p>

              <p className="mt-1 text-3xl font-bold text-[#10233D]">
                {categories.length}
              </p>

              <p className="mt-1 text-[11px] text-slate-400">
                Kategori tiket
              </p>
            </div>
          </div>
        </section>
      )}

      {/* STATISTICS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Layers}
          label="Total Kuota"
          value={statistics.totalQuota.toLocaleString("id-ID")}
          description="Kapasitas seluruh tiket"
        />

        <StatCard
          icon={Ticket}
          label="Tiket Terjual"
          value={statistics.sold.toLocaleString("id-ID")}
          description="Total tiket yang terjual"
        />

        <StatCard
          icon={Users}
          label="Tiket Tersedia"
          value={statistics.remaining.toLocaleString("id-ID")}
          description="Sisa tiket yang tersedia"
        />

        <StatCard
          icon={TrendingUp}
          label="Potensi Pendapatan"
          value={formatRupiah(statistics.revenuePotential)}
          description="Berdasarkan seluruh kuota"
          compact
        />
      </div>

      {/* FORM TAMBAH / EDIT */}
      {showForm && (
        <section
          id="ticket-category-form"
          className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

          <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-6 py-5">
            <div>
              <h2 className="text-base font-bold text-[#10233D]">
                {editingId ? "Edit Kategori Tiket" : "Tambah Kategori Tiket"}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Lengkapi informasi kategori tiket untuk event ini.
              </p>
            </div>

            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={19} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-6">
            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <label className={labelClass}>Nama Kategori *</label>

                <div className="relative">
                  <Tag
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    name="category_name"
                    value={form.category_name}
                    onChange={handleChange}
                    placeholder="Contoh: VIP, Festival, Regular"
                    maxLength={100}
                    disabled={saving}
                    className={`${inputClass} pl-11`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Harga Tiket (Rupiah) *</label>

                <div className="relative">
                  <Wallet
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="number"
                    name="price"
                    value={form.price}
                    onChange={handleChange}
                    placeholder="Contoh: 250000"
                    min="0"
                    step="1"
                    disabled={saving}
                    className={`${inputClass} pl-11`}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Kuota Tiket *</label>

                <div className="relative">
                  <Users
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="number"
                    name="quota"
                    value={form.quota}
                    onChange={handleChange}
                    placeholder="Contoh: 500"
                    min="1"
                    step="1"
                    disabled={saving}
                    className={`${inputClass} pl-11`}
                  />
                </div>
              </div>
            </div>

            {form.price !== "" && form.quota !== "" && (
              <div className="mt-5 rounded-xl border border-[#5275A5]/25 bg-[#193556]/[0.04] p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#294A78]">
                  Estimasi pendapatan maksimal kategori
                </p>

                <p className="mt-1 text-xl font-bold text-[#10233D]">
                  {formatRupiah(Number(form.price) * Number(form.quota))}
                </p>
              </div>
            )}

            {formError && (
              <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-sm text-slate-700">
                <AlertCircle size={17} />
                {formError}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse justify-end gap-3 sm:flex-row">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={saving}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-6 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(16,35,61,0.35)] transition hover:from-[#193556] hover:to-[#294A78] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Save size={17} />
                    {editingId ? "Simpan Perubahan" : "Tambah Kategori"}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* DAFTAR KATEGORI */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(15,23,42,0.05)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#5275A5]/40 to-transparent" />

        <div className="flex flex-col justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-slate-50/80 via-white to-slate-50/80 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-bold text-[#10233D]">
              Daftar Kategori Tiket
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Kelola harga, kapasitas, dan denah setiap kategori tiket.
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            disabled={!event || showForm}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-5 py-3 text-sm font-bold text-white shadow-[0_6px_16px_rgba(16,35,61,0.35)] transition hover:from-[#193556] hover:to-[#294A78] disabled:opacity-50"
          >
            <Plus size={18} />
            Tambah Kategori
          </button>
        </div>

        <div className="border-b border-slate-100 p-5">
          <div className="relative max-w-md">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama kategori tiket..."
              className={`${inputClass} pl-11`}
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-[#294A78]" />
          </div>
        ) : categories.length === 0 ? (
          <div className="px-5 py-20 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
              <Ticket size={30} />
            </div>

            <h3 className="mt-5 text-base font-bold text-[#10233D]">
              Belum Ada Kategori Tiket
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-500">
              Event ini belum memiliki kategori tiket. Tambahkan kategori
              seperti VIP, Festival, atau Regular.
            </p>

            <button
              type="button"
              onClick={openAddForm}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#10233D] to-[#193556] px-5 py-3 text-sm font-bold text-white transition hover:from-[#193556] hover:to-[#294A78]"
            >
              <Plus size={17} />
              Buat Kategori Pertama
            </button>
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="px-5 py-16 text-center text-sm text-slate-500">
            Kategori tiket tidak ditemukan.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left">
                <thead>
                  <tr className="bg-slate-50/80 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-4">Kategori</th>
                    <th className="px-6 py-4">Harga Tiket</th>
                    <th className="px-6 py-4">Total Kuota</th>
                    <th className="px-6 py-4">Terjual</th>
                    <th className="px-6 py-4">Tersedia</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Aksi</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredCategories.map((category) => {
                    const quota = Number(category.quota || 0);
                    const remaining = Number(category.remaining_ticket || 0);

                    const sold = Math.max(0, quota - remaining);

                    const percentage =
                      quota > 0 ? Math.min(100, (sold / quota) * 100) : 0;

                    const soldOut = remaining <= 0;

                    return (
                      <tr
                        key={category.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        <td className="px-6 py-5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78]">
                              <Ticket size={18} />
                            </div>

                            <div>
                              <p className="text-sm font-bold text-[#10233D]">
                                {category.category_name}
                              </p>

                              <p className="mt-1 text-[11px] text-slate-400">
                                ID: {category.id}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-5">
                          <p className="text-sm font-bold text-[#10233D]">
                            {formatRupiah(category.price)}
                          </p>
                        </td>

                        <td className="px-6 py-5 text-sm font-semibold text-slate-700">
                          {quota.toLocaleString("id-ID")}
                        </td>

                        <td className="px-6 py-5">
                          <p className="text-sm font-bold text-slate-700">
                            {sold.toLocaleString("id-ID")}
                          </p>

                          <div className="mt-2 h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#294A78] to-[#8AB4F8]"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </td>

                        <td className="px-6 py-5">
                          <span className="text-sm font-bold text-[#10233D]">
                            {remaining.toLocaleString("id-ID")}
                          </span>
                        </td>

                        <td className="px-6 py-5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${
                              soldOut
                                ? "border-slate-300 bg-slate-100 text-slate-600"
                                : "border-[#5275A5]/25 bg-[#193556]/[0.06] text-[#294A78]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                soldOut ? "bg-slate-400" : "bg-[#294A78]"
                              }`}
                            />
                            {soldOut ? "Habis" : "Tersedia"}
                          </span>
                        </td>

                        <td className="px-6 py-5">
                          <div className="flex justify-end gap-2">
                            <Link
                              href={`/organizer/event/${eventId}/denah-kursi?categoryId=${encodeURIComponent(
                                category.id
                              )}`}
                              title={`Atur denah ${category.category_name}`}
                              className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-[#5275A5]/30 bg-[#193556]/[0.06] px-3 text-xs font-bold text-[#294A78] transition hover:border-[#5275A5]/50 hover:bg-[#193556]/[0.1]"
                            >
                              <Map size={15} />
                              <span>Atur Denah</span>
                            </Link>

                            <button
                              type="button"
                              title="Edit kategori"
                              onClick={() => openEditForm(category)}
                              disabled={Boolean(deletingId)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-[#5275A5]/40 hover:bg-[#193556]/[0.06] hover:text-[#294A78]"
                            >
                              <Pencil size={16} />
                            </button>

                            <button
                              type="button"
                              title="Hapus kategori"
                              onClick={() => handleDelete(category)}
                              disabled={Boolean(deletingId)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                            >
                              {deletingId === category.id ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4 text-xs text-slate-500 sm:flex-row">
              <span>
                Menampilkan {filteredCategories.length} dari{" "}
                {categories.length} kategori tiket
              </span>

              <span>
                Total tiket tersedia:{" "}
                <strong className="text-[#10233D]">
                  {statistics.remaining.toLocaleString("id-ID")}
                </strong>
              </span>
            </div>
          </>
        )}
      </section>

      {/* INFORMASI */}
      <div className="relative overflow-hidden rounded-2xl border border-[#5275A5]/20 bg-gradient-to-br from-[#193556]/[0.05] via-white to-[#193556]/[0.03] p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/10 blur-2xl" />

        <div className="relative flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/30 bg-[#193556]/[0.08] text-[#294A78]">
            <CircleDollarSign size={18} />
          </div>

          <div>
            <h3 className="text-sm font-bold text-[#10233D]">
              Informasi Pengelolaan Tiket
            </h3>

            <p className="mt-1 text-xs leading-6 text-slate-600">
              Setiap kategori tiket terhubung langsung dengan event yang
              dipilih. Kuota dan sisa tiket disimpan pada tabel
              ticket_categories. Jumlah tiket terjual ditampilkan berdasarkan
              selisih kuota dan remaining_ticket. Gunakan tombol Atur Denah
              untuk mengelola section dan kursi pada kategori tiket.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  description,
  compact = false,
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-5 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)]">
      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#5275A5]/[0.08] blur-2xl" />

      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-slate-500">
            {label}
          </p>

          <p
            className={`mt-3 break-words font-bold tracking-tight text-[#10233D] ${
              compact ? "text-lg sm:text-xl" : "text-2xl"
            }`}
          >
            {value}
          </p>

          <p className="mt-2 text-[11px] text-slate-400">{description}</p>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#5275A5]/20 bg-[#193556]/[0.06] text-[#294A78] shadow-sm">
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}