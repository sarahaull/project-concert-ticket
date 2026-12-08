"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  Loader2,
  Receipt,
  Search,
  Ticket,
  XCircle,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  RefreshCw,
  Music2,
  Info,
  MapPin,
  CircleDollarSign,
  Sparkles,
  RotateCcw,
  Ban,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

const ORDER_API = `${API_BASE}/api/orders`;
const TICKETS_API = `${API_BASE}/api/tickets`;
const REFUNDS_API = `${API_BASE}/api/refunds/my`;
const PAYMENT_STATUS_API = `${API_BASE}/api/payments/midtrans-status`;

function formatRupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function formatTime(value) {
  if (!value) return "-";

  if (typeof value === "string" && /^\d{2}:\d{2}/.test(value)) {
    return value.slice(0, 5);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  }).format(date);
}

function normalizeStatus(status) {
  return String(status || "").trim().toLowerCase();
}

function normalizeRefundStatus(status) {
  return String(status || "").trim().toUpperCase();
}

function firstValue(...values) {
  return values.find(
    (value) => value !== undefined && value !== null && value !== ""
  );
}

function normalizeOrder(order) {
  const details =
    order.order_details ||
    order.orderDetails ||
    order.details ||
    order.items ||
    [];

  const detailList = Array.isArray(details)
    ? details
    : details
      ? [details]
      : [];

  const event = order.event || order.events || {};

  const detailQuantity = detailList.reduce((total, detail) => {
    return total + (Number(detail.quantity) || 0);
  }, 0);

  const quantity =
    Number(
      firstValue(
        order.quantity,
        order.total_quantity,
        order.totalQuantity,
        detailQuantity,
        0
      )
    ) || 0;

  const categoryNames = detailList
    .map((detail) =>
      firstValue(
        detail.category_name,
        detail.ticket_category_name,
        detail.categoryName,
        detail.ticketCategoryName
      )
    )
    .filter(Boolean);

  const categoryName = firstValue(
    order.category_name,
    order.ticket_category_name,
    order.categoryName,
    order.ticketCategoryName,
    [...new Set(categoryNames)].join(", ")
  );

  const eventName = firstValue(
    order.event_name,
    order.eventName,
    order.event_title,
    order.eventTitle,
    event.event_name,
    event.eventName,
    event.title,
    event.name
  );

  const totalPrice =
    Number(
      firstValue(order.total_price, order.totalPrice, order.total, 0)
    ) || 0;

  return {
    ...order,
    id: order.id,
    order_code: firstValue(
      order.order_code,
      order.orderCode,
      order.code
    ),
    payment_status: firstValue(
      order.payment_status,
      order.paymentStatus,
      order.status
    ),
    event_id: firstValue(order.event_id, order.eventId, event.id),
    event_name: eventName,
    category_name: categoryName,
    quantity,
    total_price: totalPrice,
    order_date: firstValue(
      order.order_date,
      order.orderDate,
      order.created_at,
      order.createdAt
    ),
    event_date: firstValue(
      order.event_date,
      order.eventDate,
      event.event_date,
      event.eventDate
    ),
    event_time: firstValue(
      order.event_time,
      order.eventTime,
      event.event_time,
      event.eventTime
    ),
    venue_name: firstValue(
      order.venue_name,
      order.venueName,
      order.location,
      event.venue_name,
      event.venueName,
      event.location
    ),
    city: order.city || "",
    details: detailList,
  };
}

function isPaidStatus(status) {
  return ["paid", "success", "settlement"].includes(
    normalizeStatus(status)
  );
}

function isPendingStatus(status) {
  return normalizeStatus(status) === "pending";
}

function isCancelledStatus(status) {
  return ["cancelled", "canceled"].includes(normalizeStatus(status));
}

function isFailedStatus(status) {
  return ["failed", "deny"].includes(normalizeStatus(status));
}

function isRefundedStatus(status) {
  return normalizeRefundStatus(status) === "REFUNDED";
}

function getStatusConfig(status) {
  if (isPaidStatus(status)) {
    return {
      label: "Pembayaran Berhasil",
      className: "border-emerald-200 bg-emerald-50 text-emerald-700",
      icon: CheckCircle2,
      dot: "bg-emerald-500",
    };
  }

  if (isPendingStatus(status)) {
    return {
      label: "Menunggu Pembayaran",
      className: "border-amber-200 bg-amber-50 text-amber-700",
      icon: Clock3,
      dot: "bg-amber-500",
    };
  }

  if (isCancelledStatus(status)) {
    return {
      label: "Dibatalkan",
      className: "border-red-200 bg-red-50 text-red-700",
      icon: XCircle,
      dot: "bg-red-500",
    };
  }

  if (normalizeStatus(status) === "expired") {
    return {
      label: "Kedaluwarsa",
      className: "border-slate-200 bg-slate-100 text-slate-600",
      icon: AlertCircle,
      dot: "bg-slate-400",
    };
  }

  if (isFailedStatus(status)) {
    return {
      label: "Pembayaran Gagal",
      className: "border-red-200 bg-red-50 text-red-700",
      icon: AlertCircle,
      dot: "bg-red-500",
    };
  }

  return {
    label: status || "Status Tidak Diketahui",
    className: "border-slate-200 bg-slate-100 text-slate-600",
    icon: Receipt,
    dot: "bg-slate-400",
  };
}

function getRefundConfig(refund) {
  if (!refund) return null;

  const status = normalizeRefundStatus(refund.status);

  if (status === "PENDING") {
    return {
      label: "Menunggu Pemeriksaan",
      title: "Pengajuan refund sedang diperiksa",
      description:
        "Pengajuan pengembalian dana kamu sudah diterima dan sedang menunggu pemeriksaan Super Admin. Kamu dapat memantau perkembangannya melalui halaman ini.",
      className: "border-amber-200 bg-amber-50 text-amber-800",
      badgeClass: "border-amber-200 bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
      icon: Clock3,
    };
  }

  if (status === "APPROVED") {
    return {
      label: "Refund Disetujui",
      title: "Pengajuan refund telah disetujui",
      description:
        "Super Admin telah menyetujui pengajuan refund kamu. Pengembalian dana masih menunggu penyelesaian transaksi. Status akan berubah setelah dana benar-benar dikembalikan.",
      className: "border-blue-200 bg-blue-50 text-blue-800",
      badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
      dot: "bg-blue-500",
      icon: CheckCircle2,
    };
  }

  if (status === "REJECTED") {
    return {
      label: "Refund Ditolak",
      title: "Pengajuan refund tidak disetujui",
      description:
        refund.rejection_reason ||
        refund.admin_note ||
        "Pengajuan refund kamu ditolak oleh Super Admin.",
      className: "border-red-200 bg-red-50 text-red-800",
      badgeClass: "border-red-200 bg-red-50 text-red-700",
      dot: "bg-red-500",
      icon: XCircle,
    };
  }

  if (status === "REFUNDED") {
    return {
      label: "Dana Telah Dikembalikan",
      title: "Pengembalian dana berhasil diselesaikan",
      description:
        "Dana pesanan ini telah dikembalikan. Tiket dari pesanan ini sudah tidak berlaku dan QR Code tidak dapat digunakan untuk check-in.",
      className: "border-emerald-200 bg-emerald-50 text-emerald-800",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      dot: "bg-emerald-500",
      icon: CheckCircle2,
    };
  }

  return {
    label: status || "Status Refund",
    title: "Status pengajuan refund",
    description: "Status pengajuan refund sedang diperbarui.",
    className: "border-slate-200 bg-slate-50 text-slate-700",
    badgeClass: "border-slate-200 bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
    icon: Info,
  };
}

function getStatusDescription(status) {
  if (isPaidStatus(status)) {
    return {
      title: "Pembayaran berhasil dikonfirmasi",
      description:
        "Pembayaran kamu telah diterima. Tiket dapat dilihat melalui halaman Tiket Saya setelah tiket berhasil diterbitkan oleh sistem.",
      className: "border-emerald-100 bg-emerald-50/50 text-emerald-800",
      icon: CheckCircle2,
    };
  }

  if (isPendingStatus(status)) {
    return {
      title: "Pesanan sedang menunggu pembayaran",
      description:
        "Transaksi sudah dibuat, tetapi pembayaran belum dikonfirmasi oleh Midtrans. Status pesanan akan diperbarui setelah sistem menerima konfirmasi pembayaran.",
      className: "border-amber-100 bg-amber-50/50 text-amber-800",
      icon: Clock3,
    };
  }

  if (isCancelledStatus(status)) {
    return {
      title: "Pesanan telah dibatalkan",
      description:
        "Transaksi ini telah dibatalkan sehingga tiket belum dapat diterbitkan.",
      className: "border-red-100 bg-red-50/50 text-red-800",
      icon: XCircle,
    };
  }

  if (normalizeStatus(status) === "expired") {
    return {
      title: "Batas waktu pembayaran telah berakhir",
      description:
        "Pesanan sudah melewati batas waktu pembayaran. Silakan melakukan pemesanan baru jika ingin membeli tiket.",
      className: "border-slate-200 bg-slate-50 text-slate-700",
      icon: AlertCircle,
    };
  }

  if (isFailedStatus(status)) {
    return {
      title: "Pembayaran tidak berhasil",
      description:
        "Transaksi belum berhasil diproses. Silakan lakukan pemesanan kembali jika ingin membeli tiket.",
      className: "border-red-100 bg-red-50/50 text-red-800",
      icon: AlertCircle,
    };
  }

  return {
    title: "Status pesanan belum diketahui",
    description:
      "Status transaksi belum dapat dikenali. Silakan perbarui data atau hubungi administrator jika masalah berlanjut.",
    className: "border-slate-200 bg-slate-50 text-slate-700",
    icon: Info,
  };
}

function getStoredAuthToken() {
  if (typeof window === "undefined") return null;

  const tokenKeys = [
    "ticketverse_token",
    "token",
    "accessToken",
    "access_token",
  ];

  for (const key of tokenKeys) {
    const localToken = localStorage.getItem(key);

    if (localToken) return localToken;
  }

  for (const key of tokenKeys) {
    const sessionToken = sessionStorage.getItem(key);

    if (sessionToken) return sessionToken;
  }

  return null;
}

async function parseApiResponse(response) {
  const responseText = await response.text();

  let data = {};

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    throw new Error("Respons server tidak valid.");
  }

  if (response.status === 401) {
    const tokenKeys = [
      "ticketverse_token",
      "token",
      "accessToken",
      "access_token",
    ];

    tokenKeys.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });

    localStorage.removeItem("ticketverse_user");
    sessionStorage.removeItem("ticketverse_user");
    sessionStorage.removeItem("user");

    window.location.href = "/login";

    throw new Error("Sesi login berakhir. Silakan login kembali.");
  }

  if (!response.ok || data.success === false) {
    throw new Error(
      data.message || `Permintaan gagal (${response.status}).`
    );
  }

  return data;
}

function extractArray(data, keys) {
  for (const key of keys) {
    if (Array.isArray(data?.[key])) {
      return data[key];
    }
  }

  if (Array.isArray(data?.data)) {
    return data.data;
  }

  return [];
}

function getTicketForOrder(order, tickets) {
  if (!order || !Array.isArray(tickets)) return null;

  const orderCode = String(order.order_code || "").trim().toLowerCase();
  const orderId = String(order.id ?? "").trim();

  if (!orderCode && !orderId) return null;

  const matchedTickets = tickets.filter((ticket) => {
    const ticketOrderCode = String(
      firstValue(
        ticket.order_code,
        ticket.orderCode,
        ticket.order?.order_code,
        ticket.order?.orderCode
      ) || ""
    )
      .trim()
      .toLowerCase();

    const ticketOrderId = String(
      firstValue(
        ticket.order_id,
        ticket.orderId,
        ticket.order?.id
      ) ?? ""
    ).trim();

    return (
      (orderCode && ticketOrderCode === orderCode) ||
      (orderId && ticketOrderId === orderId)
    );
  });

  return (
    matchedTickets.find(
      (ticket) => ticket.id !== undefined && ticket.id !== null
    ) || null
  );
}

function getRefundForOrder(order, refunds) {
  if (!order || !Array.isArray(refunds)) return null;

  const orderId = String(order.id ?? "").trim();

  const orderCode = String(order.order_code || "")
    .trim()
    .toLowerCase();

  return (
    refunds.find((refund) => {
      const refundOrderId = String(refund.order_id ?? "").trim();

      const refundOrderCode = String(refund.order_code || "")
        .trim()
        .toLowerCase();

      return (
        (orderId && refundOrderId === orderId) ||
        (orderCode && refundOrderCode === orderCode)
      );
    }) || null
  );
}

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [refunds, setRefunds] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const requestInProgress = useRef(false);
  const mountedRef = useRef(false);

  const getAuthToken = useCallback(() => {
    return getStoredAuthToken();
  }, []);

  const requestOrders = useCallback(async (token) => {
    const response = await fetch(ORDER_API, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    const data = await parseApiResponse(response);
    const rawOrders = extractArray(data, ["orders"]);

    return rawOrders.map(normalizeOrder);
  }, []);

  const requestTickets = useCallback(async (token) => {
    try {
      const response = await fetch(TICKETS_API, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      const data = await parseApiResponse(response);

      return extractArray(data, ["tickets"]);
    } catch (err) {
      console.warn("Gagal mengambil data tiket:", err.message);
      return [];
    }
  }, []);

  const requestRefunds = useCallback(async (token) => {
    try {
      const response = await fetch(REFUNDS_API, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      });

      const data = await parseApiResponse(response);

      return extractArray(data, ["refunds"]);
    } catch (err) {
      console.warn("Gagal mengambil riwayat refund:", err.message);
      return [];
    }
  }, []);

  const checkPendingPayment = useCallback(
    async (orderCode, token) => {
      if (!orderCode) return null;

      try {
        const response = await fetch(
          `${PAYMENT_STATUS_API}/${encodeURIComponent(orderCode)}`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "application/json",
            },
            cache: "no-store",
          }
        );

        const data = await parseApiResponse(response);

        if (!data.success) return null;

        return {
          order_code: data.order_code || orderCode,
          payment_status: data.payment_status,
          transaction_status: data.transaction_status,
          payment_method: data.payment_method,
        };
      } catch (err) {
        console.warn(
          `Gagal memeriksa status ${orderCode}:`,
          err.message
        );

        return null;
      }
    },
    []
  );

  const fetchOrders = useCallback(
    async (showLoading = true, checkPayments = true) => {
      if (requestInProgress.current) return;

      requestInProgress.current = true;

      try {
        if (showLoading) setLoading(true);
        else setRefreshing(true);

        setError("");

        const token = getAuthToken();

        if (!token) {
          window.location.href = "/login";
          return;
        }

        const [currentOrders, currentTickets, currentRefunds] =
          await Promise.all([
            requestOrders(token),
            requestTickets(token),
            requestRefunds(token),
          ]);

        if (!mountedRef.current) return;

        setOrders(currentOrders);
        setTickets(currentTickets);
        setRefunds(currentRefunds);

        const pendingOrders = currentOrders.filter(
          (order) =>
            isPendingStatus(order.payment_status) && order.order_code
        );

        if (checkPayments && pendingOrders.length > 0) {
          const statusResults = await Promise.allSettled(
            pendingOrders.map((order) =>
              checkPendingPayment(order.order_code, token)
            )
          );

          const hasStatusResponse = statusResults.some(
            (result) =>
              result.status === "fulfilled" && result.value !== null
          );

          if (hasStatusResponse && mountedRef.current) {
            const [updatedOrders, updatedTickets, updatedRefunds] =
              await Promise.all([
                requestOrders(token),
                requestTickets(token),
                requestRefunds(token),
              ]);

            if (mountedRef.current) {
              setOrders(updatedOrders);
              setTickets(updatedTickets);
              setRefunds(updatedRefunds);
            }
          }
        }
      } catch (err) {
        console.error("GET ORDERS ERROR:", err);

        if (mountedRef.current) {
          setError(
            err.message ||
              "Terjadi kesalahan saat mengambil riwayat pesanan."
          );
        }
      } finally {
        requestInProgress.current = false;

        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      getAuthToken,
      requestOrders,
      requestTickets,
      requestRefunds,
      checkPendingPayment,
    ]
  );

  useEffect(() => {
    mountedRef.current = true;

    fetchOrders(true, true);

    const interval = window.setInterval(() => {
      fetchOrders(false, true);
    }, 15000);

    return () => {
      mountedRef.current = false;
      window.clearInterval(interval);
    };
  }, [fetchOrders]);

  const filteredOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return orders.filter((order) => {
      const refund = getRefundForOrder(order, refunds);
      const refundStatus = normalizeRefundStatus(refund?.status);

      let matchesStatus = filterStatus === "all";

      if (filterStatus === "paid") {
        matchesStatus = isPaidStatus(order.payment_status);
      }

      if (filterStatus === "pending") {
        matchesStatus = isPendingStatus(order.payment_status);
      }

      if (filterStatus === "cancelled") {
        matchesStatus = isCancelledStatus(order.payment_status);
      }

      if (filterStatus === "expired") {
        matchesStatus =
          normalizeStatus(order.payment_status) === "expired";
      }

      if (filterStatus === "failed") {
        matchesStatus = isFailedStatus(order.payment_status);
      }

      if (filterStatus === "refunded") {
        matchesStatus = refundStatus === "REFUNDED";
      }

      const searchableText = [
        order.order_code,
        order.event_name,
        order.category_name,
        refund?.status,
        refund?.reason,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && (!keyword || searchableText.includes(keyword));
    });
  }, [orders, refunds, search, filterStatus]);

  const statusCounts = useMemo(() => {
    const count = (callback) =>
      orders.filter((order) => callback(order.payment_status)).length;

    const refunded = orders.filter((order) => {
      const refund = getRefundForOrder(order, refunds);
      return isRefundedStatus(refund?.status);
    }).length;

    return {
      all: orders.length,
      paid: count(isPaidStatus),
      pending: count(isPendingStatus),
      cancelled: count(isCancelledStatus),
      expired: count(
        (status) => normalizeStatus(status) === "expired"
      ),
      failed: count(isFailedStatus),
      refunded,
    };
  }, [orders, refunds]);

  const totalPaid = useMemo(() => {
    return orders
      .filter((order) => isPaidStatus(order.payment_status))
      .reduce(
        (total, order) => total + Number(order.total_price || 0),
        0
      );
  }, [orders]);

  return (
    <div className="w-full min-w-0 space-y-6 text-[#112250] pb-12">
      <section className="relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#0D1F42] via-[#112250] to-[#1A326A] shadow-[0_20px_50px_-15px_rgba(17,34,80,0.3)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -left-16 bottom-[-100px] h-56 w-56 rounded-full bg-[#E5C27A]/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.08),transparent_50%)]" />

        <div className="relative w-full px-6 py-8 sm:px-10 sm:py-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#E5C27A] backdrop-blur-md">
                <Sparkles size={13} />
                Riwayat Transaksi
              </div>

              <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                Pesanan Saya
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-blue-100/80">
                Pantau seluruh transaksi, status pembayaran, dan informasi
                pemesanan tiket acara kamu dalam satu tempat.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => fetchOrders(false, true)}
                disabled={refreshing || loading}
                className="group inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  size={15}
                  className={
                    refreshing
                      ? "animate-spin"
                      : "transition group-hover:rotate-180"
                  }
                />
                Perbarui Data
              </button>

              <Link
                href="/cari-acara"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E5C27A] px-6 py-3 text-xs font-bold text-[#112250] shadow-[0_0_20px_rgba(229,194,122,0.3)] transition hover:-translate-y-0.5 hover:bg-[#d8b46b] hover:shadow-[0_0_30px_rgba(229,194,122,0.5)]"
              >
                <Ticket size={16} />
                Cari Acara
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Receipt size={22} />}
          label="Total Pesanan"
          value={statusCounts.all}
          description="Seluruh transaksi"
          className="bg-blue-50 text-blue-600"
          accentColor="bg-blue-400"
        />

        <SummaryCard
          icon={<CheckCircle2 size={22} />}
          label="Berhasil"
          value={statusCounts.paid}
          description={formatRupiah(totalPaid)}
          className="bg-emerald-50 text-emerald-600"
          accentColor="bg-emerald-400"
        />

        <SummaryCard
          icon={<Clock3 size={22} />}
          label="Pending"
          value={statusCounts.pending}
          description="Menunggu Midtrans"
          className="bg-amber-50 text-amber-600"
          accentColor="bg-amber-400"
        />

        <SummaryCard
          icon={<RotateCcw size={22} />}
          label="Direfund"
          value={statusCounts.refunded}
          description="Dana telah dikembalikan"
          className="bg-violet-50 text-violet-600"
          accentColor="bg-violet-400"
        />
      </div>

      <section className="rounded-[24px] border border-[#DDE4ED] bg-white p-5 shadow-[0_8px_30px_rgba(17,34,80,0.04)] sm:p-6">
        <div className="flex flex-col gap-5">
          <div className="relative w-full">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari kode pesanan, nama event, atau kategori..."
              className="w-full rounded-2xl border border-slate-200 bg-[#F8FAFC] py-3.5 pl-11 pr-4 text-sm text-[#112250] outline-none transition placeholder:text-slate-400 focus:border-[#112250] focus:bg-white focus:ring-4 focus:ring-[#112250]/10"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <FilterButton active={filterStatus === "all"} onClick={() => setFilterStatus("all")}>
              Semua ({statusCounts.all})
            </FilterButton>

            <FilterButton active={filterStatus === "paid"} onClick={() => setFilterStatus("paid")}>
              Berhasil ({statusCounts.paid})
            </FilterButton>

            <FilterButton active={filterStatus === "pending"} onClick={() => setFilterStatus("pending")}>
              Pending ({statusCounts.pending})
            </FilterButton>

            <FilterButton active={filterStatus === "cancelled"} onClick={() => setFilterStatus("cancelled")}>
              Dibatalkan ({statusCounts.cancelled})
            </FilterButton>

            <FilterButton active={filterStatus === "expired"} onClick={() => setFilterStatus("expired")}>
              Kedaluwarsa ({statusCounts.expired})
            </FilterButton>

            <FilterButton active={filterStatus === "failed"} onClick={() => setFilterStatus("failed")}>
              Gagal ({statusCounts.failed})
            </FilterButton>

            <FilterButton active={filterStatus === "refunded"} onClick={() => setFilterStatus("refunded")}>
              Direfund ({statusCounts.refunded})
            </FilterButton>
          </div>
        </div>
      </section>

      {loading && (
        <div className="flex min-h-[400px] items-center justify-center rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
          <div className="text-center">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F8FAFC] shadow-inner">
              <Loader2 size={30} className="animate-spin text-[#112250]" />
            </div>

            <p className="mt-5 text-sm font-bold text-[#112250]">
              Memuat riwayat pesanan...
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Mengambil informasi transaksi kamu
            </p>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="rounded-[24px] border border-red-200 bg-white p-6 shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <AlertCircle size={24} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#112250]">
                Gagal mengambil pesanan
              </h2>

              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                {error}
              </p>

              <button
                type="button"
                onClick={() => fetchOrders(true, true)}
                className="mt-5 rounded-xl bg-[#112250] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-[#1A326A]"
              >
                Coba Lagi
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && filteredOrders.length === 0 && (
        <div className="rounded-[24px] border border-[#DDE4ED] bg-white px-6 py-20 text-center shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-[#EEF3F9] to-[#E1EAF6] text-[#526B92] ring-4 ring-white shadow-inner">
            <Receipt size={36} />
          </div>

          <h2 className="mt-6 text-xl font-bold text-[#112250]">
            {orders.length === 0
              ? "Belum Ada Pesanan"
              : "Pesanan Tidak Ditemukan"}
          </h2>

          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-500">
            {orders.length === 0
              ? "Kamu belum memiliki transaksi. Temukan acara menarik dan pesan tiket melalui TicketVerse."
              : "Tidak ada pesanan yang sesuai dengan kata kunci atau filter yang dipilih."}
          </p>

          {orders.length === 0 && (
            <Link
              href="/cari-acara"
              className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#112250] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#112250]/20 transition hover:-translate-y-0.5 hover:bg-[#1A326A]"
            >
              <Ticket size={18} />
              Cari Acara
            </Link>
          )}
        </div>
      )}

      {!loading && !error && filteredOrders.length > 0 && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-[#112250]">
                Daftar Transaksi
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                Menampilkan {filteredOrders.length} dari {orders.length} pesanan
              </p>
            </div>

            {refreshing && (
              <span className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#112250] shadow-sm ring-1 ring-slate-200">
                <Loader2 size={14} className="animate-spin" />
                Memperbarui
              </span>
            )}
          </div>

          {filteredOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              ticket={getTicketForOrder(order, tickets)}
              refund={getRefundForOrder(order, refunds)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, ticket, refund }) {
  const refundConfig = getRefundConfig(refund);
  const isRefunded = isRefundedStatus(refund?.status);

  const status = getStatusConfig(order.payment_status);
  const statusInfo = getStatusDescription(order.payment_status);

  const StatusIcon = status.icon;
  const DescriptionIcon = statusInfo.icon;

  const eventName = order.event_name || "Informasi event belum tersedia";
  const categoryName =
    order.category_name || "Kategori tiket belum tersedia";

  const quantity = Number(order.quantity) || 0;
  const total = Number(order.total_price) || 0;
  const isPaid = isPaidStatus(order.payment_status);

  const ticketId = ticket?.id;

  const displayStatus = refundConfig
    ? {
        label: refundConfig.label,
        className: refundConfig.badgeClass,
        icon: refundConfig.icon,
        dot: refundConfig.dot,
      }
    : status;

  const DisplayStatusIcon = displayStatus.icon;

  return (
    <article className="group relative overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_50px_-10px_rgba(17,34,80,0.1)]">
      <div className={`absolute left-0 top-0 h-full w-1.5 ${displayStatus.dot}`} />

      <div className="p-6 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3F9] text-[#112250] ring-1 ring-[#DDE4ED]">
              <Ticket size={26} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-[#8A96A8]">
                  Kode Pesanan
                </p>

                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {order.order_code || `ORDER-${order.id}`}
                </span>
              </div>

              <h2 className="mt-1.5 text-xl font-bold leading-snug text-[#112250]">
                {eventName}
              </h2>
            </div>
          </div>

          <div className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold shadow-sm ${displayStatus.className}`}>
            <DisplayStatusIcon size={15} />
            {displayStatus.label}
          </div>
        </div>

        {refundConfig ? (
          <div className={`mt-6 rounded-2xl border p-4 sm:p-5 ${refundConfig.className}`}>
            <div className="flex items-start gap-3.5">
              <refundConfig.icon size={20} className="mt-0.5 shrink-0" />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold">
                    {refundConfig.title}
                  </p>

                  {isRefunded && (
                    <span className="rounded-full border border-emerald-200 bg-white/70 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                      REFUNDED
                    </span>
                  )}
                </div>

                <p className="mt-1.5 text-xs leading-relaxed opacity-90 sm:text-sm">
                  {refundConfig.description}
                </p>

                <div className="mt-4 grid gap-3 border-t border-current/10 pt-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                      Nominal Refund
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {formatRupiah(refund.amount)}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                      Tanggal Pengajuan
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {formatDate(refund.requested_at)}
                    </p>
                  </div>

                  {refund.refunded_at && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                        Tanggal Pengembalian
                      </p>
                      <p className="mt-1 text-sm font-bold">
                        {formatDate(refund.refunded_at)}
                      </p>
                    </div>
                  )}

                  {refund.refund_reference && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                        Referensi Refund
                      </p>
                      <p className="mt-1 break-all text-sm font-bold">
                        {refund.refund_reference}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className={`mt-6 rounded-2xl border p-4 sm:p-5 ${statusInfo.className}`}>
            <div className="flex items-start gap-3.5">
              <DescriptionIcon size={20} className="mt-0.5 shrink-0" />

              <div>
                <p className="text-sm font-bold">{statusInfo.title}</p>

                <p className="mt-1.5 text-xs leading-relaxed opacity-90 sm:text-sm">
                  {statusInfo.description}
                </p>
              </div>
            </div>
          </div>
        )}

        {isRefunded && (
          <div className="mt-4 overflow-hidden rounded-xl border-2 border-dashed border-red-200 bg-red-50 relative flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                <Ban size={20} />
              </div>
              <div>
                <p className="text-sm font-bold text-red-800">
                  Tiket Tidak Berlaku
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-red-600">
                  Dana sudah dikembalikan. QR Code pada tiket ini telah dinonaktifkan secara permanen dan tidak dapat digunakan untuk check-in.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-5 border-t border-dashed border-slate-200 pt-6 sm:grid-cols-2 xl:grid-cols-4">
          <OrderInfo
            icon={<Ticket size={18} />}
            label="Kategori Tiket"
            value={categoryName}
          />

          <OrderInfo
            icon={<Music2 size={18} />}
            label="Jumlah Tiket"
            value={`${quantity} tiket`}
          />

          <OrderInfo
            icon={<CalendarDays size={18} />}
            label="Tanggal Pemesanan"
            value={formatDate(order.order_date)}
          />

          <OrderInfo
            icon={<CreditCard size={18} />}
            label="Total Pesanan"
            value={formatRupiah(total)}
          />
        </div>

        {(order.event_date ||
          order.event_time ||
          order.venue_name ||
          order.city) && (
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-slate-100 bg-[#F8FAFC] px-5 py-4">
            {order.event_date && (
              <div className="flex items-center gap-2 text-sm text-[#52627A]">
                <CalendarDays size={16} className="text-[#112250]" />
                <span className="font-medium">
                  {formatDate(order.event_date)}
                </span>
              </div>
            )}

            {order.event_time && (
              <div className="flex items-center gap-2 text-sm text-[#52627A]">
                <Clock3 size={16} className="text-[#112250]" />
                <span className="font-medium">
                  {formatTime(order.event_time)} WIB
                </span>
              </div>
            )}

            {(order.venue_name || order.city) && (
              <div className="flex items-center gap-2 text-sm text-[#52627A]">
                <MapPin size={16} className="text-[#112250]" />
                <span className="font-medium">
                  {[order.venue_name, order.city]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </div>
            )}
          </div>
        )}

        {Array.isArray(order.details) && order.details.length > 1 && (
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
            <div className="border-b border-slate-200 bg-[#F8FAFC] px-5 py-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#526B92]">
                Rincian Kategori Tiket
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {order.details.map((detail, index) => (
                <div
                  key={
                    detail.id ||
                    `${detail.ticket_category_id}-${index}`
                  }
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <p className="text-sm font-bold text-[#112250]">
                      {detail.category_name ||
                        detail.ticket_category_name ||
                        "Kategori tiket"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {Number(detail.quantity) || 0} tiket ×{" "}
                      {formatRupiah(detail.price)}
                    </p>
                  </div>

                  <p className="text-sm font-bold text-[#112250]">
                    {formatRupiah(
                      detail.subtotal ||
                        Number(detail.price || 0) *
                          Number(detail.quantity || 0)
                    )}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-5 border-t border-dashed border-slate-200 bg-[#F8FAFC] px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#98A3B2]">
            {isRefunded ? "Dana Dikembalikan" : "Total Pembayaran"}
          </p>

          <p className={`mt-1 text-2xl font-black tracking-tight ${isRefunded ? 'text-red-700' : 'text-[#112250]'} [text-shadow:0_0_20px_rgba(17,34,80,0.15)]`}>
            {isRefunded
              ? formatRupiah(refund.amount)
              : formatRupiah(total)}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          {isPaid && !refund && ticketId && (
            <Link
              href={`/tickets/${ticketId}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDE4ED] bg-white px-5 py-3 text-sm font-bold text-[#526B92] shadow-sm transition hover:border-[#112250] hover:text-[#112250]"
            >
              <Ticket size={17} />
              Lihat Tiket
            </Link>
          )}

          {isRefunded && (
            <span className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-100 px-5 py-3 text-sm font-bold text-red-700">
              <XCircle size={17} />
              Tiket Tidak Berlaku
            </span>
          )}

          {isPaid && !refund && !ticketId && (
            <span
              title="Tiket belum ditemukan atau belum diterbitkan oleh sistem."
              className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#DDE4ED] bg-slate-100 px-5 py-3 text-sm font-bold text-slate-400"
            >
              <Clock3 size={17} />
              Tiket Belum Terbit
            </span>
          )}

          {order.id && (
            <Link
              href={`/orders/${order.id}`}
              className="group/btn relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#112250] px-6 py-3 text-sm font-bold text-white shadow-[0_8px_20px_rgba(17,34,80,0.2)] transition hover:bg-[#1A326A] hover:shadow-[0_12px_28px_rgba(17,34,80,0.3)]"
            >
              <span className="relative z-10 flex items-center gap-2">
                Detail Pesanan
                <ChevronRight
                  size={17}
                  className="transition group-hover/btn:translate-x-0.5"
                />
              </span>

              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover/btn:translate-x-full" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  description,
  className,
  accentColor,
}) {
  return (
    <div className="group relative overflow-hidden rounded-[20px] border border-[#DDE4ED] bg-white p-5 shadow-[0_4px_20px_rgba(17,34,80,0.03)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_12px_30px_rgba(17,34,80,0.08)]">
      <div
        className={`absolute inset-x-0 top-0 h-1 ${accentColor} opacity-0 transition duration-300 group-hover:opacity-100`}
      />

      <div className="flex items-start justify-between">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl ${className}`}
        >
          {icon}
        </div>

        <CircleDollarSign
          size={20}
          className="text-slate-200 transition group-hover:text-[#E5C27A]"
        />
      </div>

      <p className="mt-5 text-sm font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-3xl font-black tracking-tight text-[#112250]">
        {value}
      </p>

      <p className="mt-2 text-[11px] font-medium text-slate-400">
        {description}
      </p>
    </div>
  );
}

function FilterButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl px-4 py-2.5 text-xs font-bold transition-all duration-200 ${
        active
          ? "bg-[#112250] text-white shadow-md shadow-[#112250]/20"
          : "border border-transparent bg-[#F8FAFC] text-[#526B92] hover:bg-slate-200/50 hover:text-[#112250]"
      }`}
    >
      {children}
    </button>
  );
}

function OrderInfo({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF3F9] text-[#526B92]">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-[#98A3B2]">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-bold leading-5 text-[#112250]">
          {value || "-"}
        </p>
      </div>
    </div>
  );
}