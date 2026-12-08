"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Info,
  Loader2,
  MapPin,
  Music2,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Ticket,
  XCircle,
  Copy,
  UserRound,
  Mail,
  Download,
  QrCode,
  Armchair,
  RotateCcw,
  Send,
  Ban,
} from "lucide-react";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

const ORDER_API = `${API_BASE}/api/orders`;
const TICKET_API = `${API_BASE}/api/tickets`;
const PAYMENT_STATUS_API = `${API_BASE}/api/payments/midtrans-status`;
const REFUND_API = `${API_BASE}/api/refunds`;

function formatRupiah(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function formatDate(value) {
  if (!value) return "-";

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);

    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(year, month - 1, day));
  }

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

function parseNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

async function readResponse(response) {
  const text = await response.text();

  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Respons server tidak valid.");
  }
}

function normalizeOrder(rawOrder) {
  if (!rawOrder || typeof rawOrder !== "object") return null;

  const detailsRaw =
    rawOrder.order_details ||
    rawOrder.orderDetails ||
    rawOrder.details ||
    [];

  const details = Array.isArray(detailsRaw)
    ? detailsRaw
    : detailsRaw
      ? [detailsRaw]
      : [];

  const quantityFromDetails = details.reduce(
    (total, detail) => total + parseNumber(detail.quantity),
    0
  );

  const quantity = parseNumber(
    firstValue(
      rawOrder.quantity,
      rawOrder.total_quantity,
      rawOrder.totalQuantity,
      quantityFromDetails,
      0
    )
  );

  const detailSubtotal = details.reduce((total, detail) => {
    const subtotal = parseNumber(detail.subtotal);

    if (subtotal > 0) return total + subtotal;

    return (
      total +
      parseNumber(detail.price) * parseNumber(detail.quantity)
    );
  }, 0);

  const categoryPrice = parseNumber(
    firstValue(
      details[0]?.price,
      rawOrder.ticket_price,
      rawOrder.category_price,
      0
    )
  );

  return {
    ...rawOrder,
    id: firstValue(rawOrder.id, rawOrder.order_id, rawOrder.orderId),
    user_id: rawOrder.user_id,

    order_code: firstValue(
      rawOrder.order_code,
      rawOrder.orderCode,
      rawOrder.code
    ),

    payment_status: firstValue(
      rawOrder.payment_status,
      rawOrder.paymentStatus,
      rawOrder.transaction_status,
      rawOrder.transactionStatus,
      rawOrder.status
    ),

    payment_method: firstValue(
      rawOrder.payment_method,
      rawOrder.paymentMethod,
      rawOrder.payment_type,
      rawOrder.paymentType,
      rawOrder.bank
    ),

    event_id: firstValue(rawOrder.event_id, rawOrder.eventId),

    event_name: firstValue(
      rawOrder.event_name,
      rawOrder.eventName,
      rawOrder.event_title,
      rawOrder.eventTitle
    ),

    artist_name: firstValue(rawOrder.artist_name, rawOrder.artistName),

    event_date: firstValue(
      rawOrder.event_date,
      rawOrder.eventDate,
      rawOrder.tanggal_acara
    ),

    event_time: firstValue(
      rawOrder.event_time,
      rawOrder.eventTime,
      rawOrder.waktu_acara
    ),

    venue_name: firstValue(
      rawOrder.venue_name,
      rawOrder.venueName,
      rawOrder.location,
      rawOrder.lokasi
    ),

    city: firstValue(
      rawOrder.city,
      rawOrder.venue_city,
      rawOrder.venueCity,
      rawOrder.kota
    ),

    category_name: firstValue(
      rawOrder.category_name,
      rawOrder.ticket_category_name,
      rawOrder.categoryName,
      rawOrder.ticketCategoryName,
      details
        .map((detail) => detail.category_name)
        .filter(Boolean)
        .join(", ")
    ),

    category_price: categoryPrice,
    quantity,

    total_price: parseNumber(
      firstValue(
        rawOrder.total_price,
        rawOrder.totalPrice,
        rawOrder.total_amount,
        rawOrder.totalAmount,
        rawOrder.total,
        0
      )
    ),

    subtotal: detailSubtotal,

    order_date: firstValue(
      rawOrder.order_date,
      rawOrder.orderDate,
      rawOrder.created_at,
      rawOrder.createdAt
    ),

    updated_at: firstValue(rawOrder.updated_at, rawOrder.updatedAt),

    fullname: firstValue(
      rawOrder.fullname,
      rawOrder.buyer?.fullname,
      rawOrder.user?.fullname
    ),

    email: firstValue(
      rawOrder.email,
      rawOrder.buyer?.email,
      rawOrder.user?.email
    ),

    details,
  };
}

function getStatusConfig(status) {
  switch (normalizeStatus(status)) {
    case "paid":
    case "success":
    case "settlement":
      return {
        label: "Pembayaran Berhasil",
        description: "Pembayaran telah dikonfirmasi.",
        className: "border-emerald-200 bg-emerald-50 text-emerald-700",
        icon: CheckCircle2,
      };

    case "pending":
      return {
        label: "Menunggu Pembayaran",
        description: "Menunggu konfirmasi pembayaran dari Midtrans.",
        className: "border-amber-200 bg-amber-50 text-amber-700",
        icon: Clock3,
      };

    case "cancelled":
    case "canceled":
      return {
        label: "Dibatalkan",
        description: "Pesanan telah dibatalkan.",
        className: "border-red-200 bg-red-50 text-red-700",
        icon: XCircle,
      };

    case "expired":
      return {
        label: "Kadaluarsa",
        description: "Batas waktu pembayaran telah berakhir.",
        className: "border-slate-200 bg-slate-100 text-slate-600",
        icon: AlertCircle,
      };

    case "failed":
    case "deny":
      return {
        label: "Pembayaran Gagal",
        description: "Pembayaran tidak berhasil diproses.",
        className: "border-red-200 bg-red-50 text-red-700",
        icon: AlertCircle,
      };

    default:
      return {
        label: status || "Status Tidak Diketahui",
        description: "Status transaksi belum dapat dikenali.",
        className: "border-slate-200 bg-slate-100 text-slate-600",
        icon: Info,
      };
  }
}

function getStatusDetails(status) {
  switch (normalizeStatus(status)) {
    case "paid":
    case "success":
    case "settlement":
      return {
        title: "Pembayaran berhasil dikonfirmasi!",
        description:
          "Pembayaran kamu telah diterima oleh Midtrans. Status tiket dapat diperiksa melalui halaman ini.",
        className: "border-emerald-100 bg-emerald-50/50 text-emerald-900",
        icon: CheckCircle2,
      };

    case "pending":
      return {
        title: "Pesanan menunggu pembayaran",
        description:
          "Transaksi sudah dibuat, tetapi pembayaran belum dikonfirmasi. Selesaikan pembayaran sesuai instruksi Midtrans.",
        className: "border-amber-100 bg-amber-50/50 text-amber-900",
        icon: Clock3,
      };

    case "cancelled":
    case "canceled":
      return {
        title: "Pesanan telah dibatalkan",
        description:
          "Transaksi ini telah dibatalkan sehingga tiket belum diterbitkan.",
        className: "border-red-100 bg-red-50/50 text-red-900",
        icon: XCircle,
      };

    case "expired":
      return {
        title: "Pembayaran telah kedaluwarsa",
        description:
          "Batas waktu pembayaran sudah berakhir. Silakan membuat pesanan baru.",
        className: "border-slate-200 bg-slate-50 text-slate-800",
        icon: AlertCircle,
      };

    case "failed":
    case "deny":
      return {
        title: "Pembayaran tidak berhasil",
        description:
          "Transaksi tidak berhasil diproses. Periksa status transaksi sebelum membuat pesanan baru.",
        className: "border-red-100 bg-red-50/50 text-red-900",
        icon: AlertCircle,
      };

    default:
      return {
        title: "Status transaksi belum diketahui",
        description:
          "Informasi status pembayaran belum tersedia atau belum dikenali.",
        className: "border-slate-200 bg-slate-50 text-slate-800",
        icon: Info,
      };
  }
}

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();

  const orderId = Array.isArray(params?.id)
    ? params.id[0]
    : params?.id;

  const [order, setOrder] = useState(null);
  const [tickets, setTickets] = useState([]);

  const [loading, setLoading] = useState(true);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [statusWarning, setStatusWarning] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  const [refundRequest, setRefundRequest] = useState(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundSaving, setRefundSaving] = useState(false);
  const [refundError, setRefundError] = useState("");
  const [refundSuccess, setRefundSuccess] = useState("");

  const getAuthHeaders = useCallback((token) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  }), []);

  const getOrdersFromBackend = useCallback(
    async (token) => {
      const response = await fetch(ORDER_API, {
        method: "GET",
        headers: getAuthHeaders(token),
        cache: "no-store",
      });

      const data = await readResponse(response);

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/login");
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }

      if (response.status === 403) {
        throw new Error(
          "Akun ini tidak memiliki akses ke riwayat pesanan customer."
        );
      }

      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Gagal mengambil data pesanan.");
      }

      const rawOrders = Array.isArray(data.orders)
        ? data.orders
        : Array.isArray(data.data)
          ? data.data
          : [];

      return rawOrders.map(normalizeOrder).filter(Boolean);
    },
    [router, getAuthHeaders]
  );

  const getTicketsFromBackend = useCallback(
    async (token, orderCode) => {
      if (!orderCode) {
        setTickets([]);
        return [];
      }

      setTicketsLoading(true);

      try {
        const response = await fetch(TICKET_API, {
          method: "GET",
          headers: getAuthHeaders(token),
          cache: "no-store",
        });

        const data = await readResponse(response);

        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          router.replace("/login");
          throw new Error("Sesi login berakhir. Silakan login kembali.");
        }

        if (!response.ok || data.success === false) {
          throw new Error(data.message || "Gagal mengambil data tiket.");
        }

        const allTickets = Array.isArray(data.tickets)
          ? data.tickets
          : [];

        const matchedTickets = allTickets
          .filter(
            (ticket) =>
              String(ticket.order_code) === String(orderCode)
          )
          .sort((a, b) => Number(a.id) - Number(b.id));

        setTickets(matchedTickets);
        return matchedTickets;
      } finally {
        setTicketsLoading(false);
      }
    },
    [getAuthHeaders, router]
  );

  const getMyRefundRequest = useCallback(
    async (token, currentOrderId) => {
      const response = await fetch(`${REFUND_API}/my`, {
        method: "GET",
        headers: getAuthHeaders(token),
        cache: "no-store",
      });

      const data = await readResponse(response);

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/login");
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Gagal mengambil status refund."
        );
      }

      const rows = Array.isArray(data.refunds)
        ? data.refunds
        : [];

      return (
        rows.find(
          (item) => String(item.order_id) === String(currentOrderId)
        ) || null
      );
    },
    [getAuthHeaders, router]
  );

  const synchronizePaymentStatus = useCallback(
    async (token, orderCode) => {
      if (!orderCode) {
        throw new Error("Kode pesanan tidak tersedia.");
      }

      const response = await fetch(
        `${PAYMENT_STATUS_API}/${encodeURIComponent(orderCode)}`,
        {
          method: "GET",
          headers: getAuthHeaders(token),
          cache: "no-store",
        }
      );

      const data = await readResponse(response);

      if (response.status === 401) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        router.replace("/login");
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message ||
          data.error?.message ||
          "Gagal memeriksa status pembayaran."
        );
      }

      return data;
    },
    [getAuthHeaders, router]
  );

  const fetchOrder = useCallback(
    async (showLoading = false, checkMidtrans = false) => {
      if (!orderId) {
        setError("ID pesanan tidak ditemukan.");
        setLoading(false);
        return;
      }

      try {
        if (showLoading) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");
        setStatusWarning("");
        setCopyMessage("");

        const token = localStorage.getItem("token");

        if (!token) {
          router.replace("/login");
          return;
        }

        let orders = await getOrdersFromBackend(token);

        let currentOrder = orders.find(
          (item) => String(item.id) === String(orderId)
        );

        if (!currentOrder) {
          throw new Error("Pesanan tidak ditemukan pada akun kamu.");
        }

        if (
          checkMidtrans &&
          normalizeStatus(currentOrder.payment_status) === "pending"
        ) {
          if (!currentOrder.order_code) {
            setStatusWarning(
              "Kode pesanan tidak tersedia untuk diperiksa."
            );
          } else {
            try {
              await synchronizePaymentStatus(
                token,
                currentOrder.order_code
              );

              orders = await getOrdersFromBackend(token);

              const latestOrder = orders.find(
                (item) => String(item.id) === String(orderId)
              );

              if (latestOrder) currentOrder = latestOrder;
            } catch (statusError) {
              console.error(
                "PAYMENT STATUS SYNC ERROR:",
                statusError
              );

              setStatusWarning(
                statusError.message ||
                "Status pembayaran belum dapat diperbarui dari Midtrans."
              );
            }
          }
        }

        setOrder(currentOrder);

        let latestRefund = null;

        try {
          setRefundLoading(true);
          latestRefund = await getMyRefundRequest(
            token,
            currentOrder.id
          );

          setRefundRequest(latestRefund);
          setRefundError("");
        } catch (refundFetchError) {
          console.error(
            "GET REFUND STATUS ERROR:",
            refundFetchError
          );

          setRefundError(
            refundFetchError.message ||
            "Status refund belum dapat dimuat."
          );
        } finally {
          setRefundLoading(false);
        }

        const currentStatus = normalizeStatus(
          currentOrder.payment_status
        );

        const paid = [
          "paid",
          "success",
          "settlement",
        ].includes(currentStatus);

        const refunded =
          normalizeRefundStatus(latestRefund?.status) === "REFUNDED";

        if (paid && !refunded) {
          try {
            await getTicketsFromBackend(
              token,
              currentOrder.order_code
            );
          } catch (ticketError) {
            console.error("GET TICKETS ERROR:", ticketError);

            setStatusWarning((previous) =>
              [
                previous,
                "Pembayaran berhasil, tetapi data tiket belum dapat dimuat. Silakan perbarui halaman.",
              ]
                .filter(Boolean)
                .join(" ")
            );
          }
        } else {
          setTickets([]);
        }
      } catch (err) {
        console.error("GET ORDER DETAIL ERROR:", err);

        setError(
          err.message ||
          "Terjadi kesalahan saat mengambil detail pesanan."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      orderId,
      router,
      getOrdersFromBackend,
      getTicketsFromBackend,
      getMyRefundRequest,
      synchronizePaymentStatus,
    ]
  );

  useEffect(() => {
    fetchOrder(true, false);
  }, [fetchOrder]);

  useEffect(() => {
    if (!order || normalizeStatus(order.payment_status) !== "pending") {
      return;
    }

    const interval = window.setInterval(() => {
      fetchOrder(false, false);
    }, 20000);

    return () => window.clearInterval(interval);
  }, [order?.id, order?.payment_status, fetchOrder]);

  useEffect(() => {
    if (!order || !refundRequest) return;

    const currentRefundStatus = normalizeRefundStatus(
      refundRequest.status
    );

    if (
      currentRefundStatus === "REFUNDED" ||
      currentRefundStatus === "REJECTED"
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      fetchOrder(false, false);
    }, 20000);

    return () => window.clearInterval(interval);
  }, [
    order?.id,
    refundRequest?.status,
    fetchOrder,
  ]);

  const status = useMemo(
    () => getStatusConfig(order?.payment_status),
    [order?.payment_status]
  );

  const statusDetails = useMemo(
    () => getStatusDetails(order?.payment_status),
    [order?.payment_status]
  );

  const StatusIcon = status.icon;
  const StatusDetailsIcon = statusDetails.icon;

  const normalizedStatus = normalizeStatus(order?.payment_status);

  const isPaid = [
    "paid",
    "success",
    "settlement",
  ].includes(normalizedStatus);

  const isPending = normalizedStatus === "pending";

  const refundStatus = normalizeRefundStatus(
    refundRequest?.status
  );

  const isRefunded = refundStatus === "REFUNDED";

  const isRefundApproved = refundStatus === "APPROVED";
  const isRefundProcessing = refundStatus === "PROCESSING";

  const eventName =
    order?.event_name || "Informasi acara belum tersedia";

  const categoryName =
    order?.category_name || "Informasi kategori belum tersedia";

  const quantity = parseNumber(order?.quantity);
  const total = parseNumber(order?.total_price);
  const categoryPrice = parseNumber(order?.category_price);

  const subtotal =
    parseNumber(order?.subtotal) > 0
      ? parseNumber(order?.subtotal)
      : categoryPrice * quantity;

  const serviceFee = Math.max(total - subtotal, 0);

  const checkedInCount = tickets.filter(
    (ticket) =>
      normalizeStatus(ticket.check_in) === "sudah"
  ).length;

  const remainingTicketCount = Math.max(
    tickets.length - checkedInCount,
    0
  );

  const handleSubmitRefund = async (event) => {
    event.preventDefault();

    const reason = refundReason.trim();

    if (reason.length < 5) {
      setRefundError("Alasan refund minimal 5 karakter.");
      return;
    }

    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      setRefundSaving(true);
      setRefundError("");
      setRefundSuccess("");

      const response = await fetch(
        `${REFUND_API}/orders/${order.id}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ reason }),
        }
      );

      const data = await readResponse(response);

      if (!response.ok || data.success === false) {
        throw new Error(
          data.message || "Pengajuan refund gagal dikirim."
        );
      }

      setRefundSuccess(
        data.message || "Pengajuan refund berhasil dikirim."
      );

      setRefundReason("");

      const latestRefund = await getMyRefundRequest(
        token,
        order.id
      );

      setRefundRequest(latestRefund);
    } catch (err) {
      setRefundError(
        err.message || "Pengajuan refund gagal dikirim."
      );
    } finally {
      setRefundSaving(false);
    }
  };

  const handleCopyOrderCode = async () => {
    if (!order?.order_code) return;

    try {
      await navigator.clipboard.writeText(order.order_code);

      setCopyMessage("Kode pesanan berhasil disalin.");

      window.setTimeout(() => setCopyMessage(""), 2500);
    } catch (err) {
      console.error("COPY ORDER CODE ERROR:", err);

      setCopyMessage(
        "Tidak dapat menyalin kode pesanan dari browser."
      );
    }
  };

  const handleDownloadTicket = (ticket) => {
    if (isRefunded) return;

    if (!ticket?.qr_code || !ticket?.ticket_code) return;

    const svgElement = document.getElementById(
      `ticket-qr-${ticket.id}`
    );

    if (!svgElement) return;

    const serializer = new XMLSerializer();
    const svgString = serializer.serializeToString(svgElement);

    const svgBlob = new Blob(
      [svgString],
      { type: "image/svg+xml;charset=utf-8" }
    );

    const url = URL.createObjectURL(svgBlob);
    const image = new Image();

    image.onload = () => {
      const canvas = document.createElement("canvas");
      const padding = 32;
      const size = 600;

      canvas.width = size + padding * 2;
      canvas.height = size + padding * 2;

      const context = canvas.getContext("2d");

      context.fillStyle = "#FFFFFF";
      context.fillRect(0, 0, canvas.width, canvas.height);

      context.drawImage(
        image,
        padding,
        padding,
        size,
        size
      );

      const link = document.createElement("a");

      link.download = `${ticket.ticket_code}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();

      URL.revokeObjectURL(url);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      setStatusWarning(
        "QR Code gagal diunduh. Silakan coba kembali."
      );
    };

    image.src = url;
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DDE4ED] bg-white shadow-[0_10px_30px_rgba(17,34,80,0.1)]">
            <div className="absolute inset-0 animate-ping rounded-2xl bg-[#112250] opacity-10" />
            <Loader2
              size={28}
              className="animate-spin text-[#112250]"
            />
          </div>

          <h1 className="mt-6 text-lg font-bold text-[#112250]">
            Memuat Detail Pesanan
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Sedang mengambil informasi transaksi dari server...
          </p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <Link
          href="/orders"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#112250]"
        >
          <ArrowLeft size={17} />
          Kembali ke Pesanan Saya
        </Link>

        <section className="overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
          <div className="h-2 w-full bg-red-500" />

          <div className="p-8 text-center sm:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-500 ring-8 ring-red-50/50">
              <AlertCircle size={36} />
            </div>

            <h1 className="mt-6 text-xl font-bold text-[#112250]">
              Gagal Memuat Detail Pesanan
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              {error || "Data pesanan tidak tersedia."}
            </p>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => fetchOrder(true, false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#112250] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#112250]/20 transition hover:-translate-y-0.5 hover:bg-[#1A326A]"
              >
                <RefreshCw size={17} />
                Coba Lagi
              </button>

              <Link
                href="/orders"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50 hover:text-[#112250]"
              >
                Kembali ke Pesanan
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6 pb-12 text-[#112250]">
      
      {/* HEADER SECTION */}
      <section className="mb-6 overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
        <div className="relative p-5 sm:p-7">
          <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 translate-x-1/3 -translate-y-1/3 rounded-full bg-[#EEF3F9] blur-2xl" />

          <Link
            href="/orders"
            className="group relative mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-[#112250]"
          >
            <ArrowLeft
              size={17}
              className="transition group-hover:-translate-x-0.5"
            />
            Kembali ke Pesanan Saya
          </Link>

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#526B92]">
                <Receipt size={14} />
                Riwayat Transaksi
                <ChevronRight size={12} className="text-slate-300" />
                Detail Pesanan
              </div>

              <h1 className="text-2xl font-black tracking-tight text-[#112250] sm:text-3xl">
                Detail Pesanan
              </h1>

              <p className="mt-1.5 text-sm text-slate-500">
                Informasi lengkap pesanan dan status pembayaran tiket kamu.
              </p>
            </div>

            <button
              type="button"
              onClick={() => fetchOrder(false, true)}
              disabled={refreshing}
              className="group inline-flex items-center justify-center gap-2 self-start rounded-xl border border-[#DDE4ED] bg-white px-4 py-2.5 text-sm font-bold text-[#526B92] shadow-sm transition hover:border-[#112250] hover:bg-[#112250] hover:text-white disabled:opacity-60 sm:self-center"
            >
              <RefreshCw
                size={16}
                className={
                  refreshing
                    ? "animate-spin"
                    : "transition group-hover:rotate-180"
                }
              />
              Perbarui Status
            </button>
          </div>
        </div>
      </section>

      {/* STATUS WARNING */}
      {statusWarning && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-800 shadow-sm sm:p-5">
          <AlertCircle
            size={20}
            className="mt-0.5 shrink-0 text-amber-600"
          />

          <div>
            <p className="text-sm font-bold">
              Informasi belum sepenuhnya tersinkronisasi
            </p>

            <p className="mt-1 text-xs leading-relaxed text-amber-700">
              {statusWarning}
            </p>
          </div>
        </div>
      )}

      {/* REFUND SECTION */}
      {isPaid && (
        <section className="overflow-hidden rounded-[22px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
          <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3F9] text-[#112250]">
              <RotateCcw size={19} />
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-base font-extrabold text-[#112250]">
                Pengajuan Refund
              </h2>

              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Ajukan pengembalian dana untuk pesanan ini. Pengajuan akan
                diperiksa oleh Super Admin.
              </p>
            </div>

            {refundRequest && (
              <span
                className={`rounded-full px-3 py-1 text-[10px] font-extrabold ${
                  isRefunded
                    ? "bg-emerald-50 text-emerald-700"
                    : refundStatus === "REJECTED"
                      ? "bg-red-50 text-red-700"
                      : refundStatus === "APPROVED" ||
                          refundStatus === "PROCESSING"
                        ? "bg-blue-50 text-blue-700"
                        : "bg-amber-50 text-amber-700"
                }`}
              >
                {refundStatus}
              </span>
            )}
          </div>

          <div className="p-5 sm:p-6">
            {refundLoading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 size={16} className="animate-spin" />
                Memuat status refund...
              </div>
            ) : refundRequest ? (
              <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-start">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Alasan pengajuan
                  </p>

                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-[#112250]">
                    {refundRequest.reason}
                  </p>

                  {refundRequest.rejection_reason && (
                    <p className="mt-3 rounded-xl border border-red-100 bg-red-50 p-3 text-xs leading-relaxed text-red-700">
                      <b>Alasan penolakan:</b>{" "}
                      {refundRequest.rejection_reason}
                    </p>
                  )}

                  {refundRequest.admin_note && (
                    <p className="mt-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-xs leading-relaxed text-slate-600">
                      <b>Catatan admin:</b> {refundRequest.admin_note}
                    </p>
                  )}

                  {refundRequest.refund_reference && (
                    <p className="mt-3 break-all text-xs text-slate-500">
                      Referensi pengembalian:{" "}
                      <b className="text-[#112250]">
                        {refundRequest.refund_reference}
                      </b>
                    </p>
                  )}

                  {isRefunded && (
                    <div className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-4">
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          size={19}
                          className="mt-0.5 shrink-0 text-emerald-600"
                        />

                        <div>
                          <p className="text-sm font-bold text-emerald-800">
                            Pengembalian Dana Berhasil
                          </p>

                          <p className="mt-1 text-xs leading-relaxed text-emerald-700">
                            Dana telah dikembalikan. Tiket pada pesanan ini
                            sudah dinonaktifkan dan tidak dapat digunakan
                            untuk check-in.
                          </p>

                          {refundRequest.refunded_at && (
                            <p className="mt-2 text-[11px] text-emerald-700">
                              Tanggal refund:{" "}
                              {formatDate(refundRequest.refunded_at)}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl bg-[#F8FAFC] p-4 md:min-w-[190px]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Nominal pengajuan
                  </p>

                  <p className="mt-1 text-lg font-black text-[#112250]">
                    {formatRupiah(refundRequest.amount)}
                  </p>

                  <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                    {refundStatus === "PENDING"
                      ? "Menunggu pemeriksaan Super Admin."
                      : refundStatus === "APPROVED"
                        ? "Disetujui. Pengembalian dana menunggu penyelesaian."
                        : refundStatus === "PROCESSING"
                          ? "Pengembalian dana sedang diproses."
                          : refundStatus === "REFUNDED"
                            ? "Dana telah dikembalikan dan tiket dinonaktifkan."
                            : "Pengajuan refund ditolak."}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitRefund} className="space-y-3">
                <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-bold text-[#112250]">
                      Alasan refund
                    </span>

                    <textarea
                      value={refundReason}
                      onChange={(event) =>
                        setRefundReason(event.target.value)
                      }
                      rows={3}
                      minLength={5}
                      maxLength={1000}
                      placeholder="Jelaskan alasan kamu mengajukan refund..."
                      className="w-full resize-y rounded-xl border border-[#DDE4ED] bg-[#F8FAFC] px-4 py-3 text-sm text-[#112250] outline-none transition placeholder:text-slate-400 focus:border-[#526B92] focus:ring-4 focus:ring-[#526B92]/10"
                    />

                    <span className="mt-1 block text-[10px] text-slate-400">
                      Minimal 5 karakter. Maksimal 1.000 karakter.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={
                      refundSaving || refundReason.trim().length < 5
                    }
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#112250] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#1A326A] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {refundSaving ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                    Ajukan Refund
                  </button>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500">
                  Pengajuan hanya dapat dilakukan untuk pesanan yang
                  memenuhi ketentuan refund. Pengembalian dana diproses
                  setelah disetujui.
                </p>
              </form>
            )}

            {refundError && (
              <p className="mt-3 rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {refundError}
              </p>
            )}

            {refundSuccess && (
              <p className="mt-3 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                {refundSuccess}
              </p>
            )}
          </div>
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          
          {/* DETAIL PESANAN & ACARA */}
          <section className="overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
            <div className="border-b border-slate-100 p-6 sm:p-7">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3F9] text-[#112250] ring-1 ring-[#DDE4ED]">
                    <Ticket size={26} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                        Kode Pesanan
                      </p>

                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {order.order_code || `ORDER-${order.id}`}
                      </span>
                    </div>

                    <h2 className="mt-2 break-words text-xl font-bold leading-snug text-[#112250] sm:text-2xl">
                      {eventName}
                    </h2>

                    {order.artist_name && (
                      <p className="mt-1.5 flex items-center gap-2 text-sm font-medium text-[#526B92]">
                        <Music2 size={15} />
                        {order.artist_name}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold shadow-sm ${status.className}`}
                >
                  <StatusIcon size={15} />
                  {status.label}
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-7">
              <div
                className={`rounded-2xl border p-5 ${statusDetails.className}`}
              >
                <div className="flex items-start gap-3.5">
                  <StatusDetailsIcon
                    size={22}
                    className="mt-0.5 shrink-0"
                  />

                  <div>
                    <h3 className="text-sm font-bold">
                      {isRefunded
                        ? "Pesanan telah selesai direfund"
                        : statusDetails.title}
                    </h3>

                    <p className="mt-1.5 text-xs leading-relaxed opacity-90 sm:text-sm">
                      {isRefunded
                        ? "Dana untuk pesanan ini sudah dikembalikan. Tiket digital telah dinonaktifkan dan tidak dapat digunakan untuk memasuki acara."
                        : statusDetails.description}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#112250]">
                  <CalendarDays size={17} className="text-[#526B92]" />
                  Informasi Acara
                </h3>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <DetailInfo
                    icon={<CalendarDays size={18} />}
                    label="Tanggal Acara"
                    value={formatDate(order.event_date)}
                  />

                  <DetailInfo
                    icon={<Clock3 size={18} />}
                    label="Waktu Acara"
                    value={
                      order.event_time
                        ? `${formatTime(order.event_time)} WIB`
                        : "-"
                    }
                  />

                  <DetailInfo
                    icon={<MapPin size={18} />}
                    label="Lokasi Acara"
                    value={order.venue_name || "-"}
                  />

                  <DetailInfo
                    icon={<MapPin size={18} />}
                    label="Kota"
                    value={order.city || "-"}
                  />
                </div>
              </div>

              <div className="mt-8 border-t border-slate-100 pt-7">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#112250]">
                  <Ticket size={17} className="text-[#526B92]" />
                  Informasi Tiket
                </h3>

                <div className="relative mt-4 overflow-hidden rounded-2xl border border-[#DDE4ED] bg-[#F8FAFC]">
                  <div className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-r border-[#DDE4ED] bg-white" />
                  <div className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full border-l border-[#DDE4ED] bg-white" />

                  {order.details.length > 0 ? (
                    order.details.map((detail, index) => (
                      <div
                        key={
                          detail.id ||
                          `${detail.ticket_category_id}-${index}`
                        }
                        className="border-b border-dashed border-slate-200 p-5 last:border-b-0 sm:p-6"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex min-w-0 items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#112250] shadow-sm ring-1 ring-slate-200">
                              <Ticket size={20} />
                            </div>

                            <div className="min-w-0">
                              <p className="break-words text-sm font-bold text-[#112250]">
                                {detail.category_name || categoryName}
                              </p>

                              <p className="mt-1 text-xs font-medium text-slate-500">
                                {parseNumber(detail.quantity)} tiket
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                              Harga satuan
                            </p>

                            <p className="mt-1 text-sm font-bold text-[#112250]">
                              {formatRupiah(detail.price)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
                          <span className="text-xs font-semibold text-slate-500">
                            Subtotal kategori
                          </span>

                          <span className="text-sm font-bold text-[#112250]">
                            {formatRupiah(
                              parseNumber(detail.subtotal) ||
                              parseNumber(detail.price) *
                                parseNumber(detail.quantity)
                            )}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-5 sm:p-6">
                      <p className="font-bold text-[#112250]">
                        {categoryName}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {quantity} tiket
                      </p>

                      {categoryPrice > 0 && (
                        <p className="mt-2 text-sm font-bold text-[#526B92]">
                          {formatRupiah(categoryPrice)} / tiket
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-dashed border-slate-300 bg-white px-5 py-4 sm:px-6">
                    <span className="text-sm font-bold text-[#112250]">
                      Total Tiket
                    </span>

                    <span className="text-sm font-black text-[#112250]">
                      {quantity} tiket
                    </span>
                  </div>
                </div>
              </div>

              {/* REFUNDED TICKET (KONDISI JIKA SUDAH REFUND) */}
              {isPaid && isRefunded && (
                <div className="mt-8 border-t border-slate-100 pt-7">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-bold text-slate-700">
                        <Ban size={20} className="text-slate-400" />
                        Status Tiket
                      </h3>

                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Informasi tiket yang sudah tidak berlaku.
                      </p>
                    </div>

                    <span className="w-fit shrink-0 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-[10px] font-extrabold text-red-700 uppercase tracking-wider">
                      SUDAH DIREFUND
                    </span>
                  </div>

                  <div className="mt-5 overflow-hidden rounded-2xl border-2 border-dashed border-red-200 bg-slate-50 relative">
                    <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center opacity-5 pointer-events-none overflow-hidden">
                      <span className="text-[100px] font-black text-red-900 rotate-[-30deg] whitespace-nowrap">REFUNDED</span>
                    </div>

                    <div className="relative flex flex-col items-center justify-center p-8 text-center sm:p-12">
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red-600 ring-8 ring-red-50 mb-5">
                        <XCircle size={40} />
                      </div>
                      <h4 className="text-lg font-black text-red-800">
                        Tiket Tidak Berlaku
                      </h4>
                      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                        Pengembalian dana untuk pesanan ini telah selesai. Tiket digital, QR Code, dan kode unik pada pesanan ini <b>telah dinonaktifkan secara permanen</b> dan tidak dapat digunakan untuk check-in maupun memasuki acara.
                      </p>
                      {refundRequest?.refunded_at && (
                        <div className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 border border-slate-200 shadow-sm text-xs font-semibold text-slate-600">
                          <CheckCircle2 size={15} className="text-emerald-500" />
                          Direfund pada: {formatDate(refundRequest.refunded_at)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ACTIVE DIGITAL TICKET (KONDISI JIKA AKTIF) */}
              {isPaid && !isRefunded && (
                <div className="mt-8 border-t border-slate-100 pt-7">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-bold text-[#112250]">
                        <QrCode size={20} className="text-[#526B92]" />
                        Tiket Digital Kamu
                      </h3>

                      <p className="mt-1 text-xs leading-relaxed text-slate-500">
                        Tunjukkan QR Code masing-masing tiket saat memasuki acara.
                      </p>
                    </div>

                    <div className="flex w-fit items-center gap-2 rounded-xl border border-[#DDE4ED] bg-[#F8FAFC] px-4 py-2.5">
                      <Ticket size={16} className="text-[#112250]" />
                      <span className="text-sm font-bold text-[#112250]">
                        {tickets.length} / {quantity} Tiket
                      </span>
                    </div>
                  </div>

                  {!ticketsLoading && tickets.length > 0 && (
                    <div className="mt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-[#DDE4ED] bg-[#F8FAFC] p-4">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          Belum Check-in
                        </p>

                        <p className="mt-2 text-2xl font-black text-[#112250]">
                          {remainingTicketCount}
                        </p>
                      </div>

                      <div className="rounded-xl border border-[#DDE4ED] bg-white p-4">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                          Sudah Check-in
                        </p>

                        <p className="mt-2 text-2xl font-black text-[#112250]">
                          {checkedInCount}
                        </p>
                      </div>
                    </div>
                  )}

                  {ticketsLoading && (
                    <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-[#DDE4ED] bg-[#F8FAFC] px-5 py-10 text-center">
                      <Loader2
                        size={30}
                        className="animate-spin text-[#526B92]"
                      />

                      <p className="mt-3 text-sm font-bold text-[#112250]">
                        Menyiapkan Tiket Digital
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Mengambil data tiket dari server TicketVerse...
                      </p>
                    </div>
                  )}

                  {!ticketsLoading && tickets.length === 0 && (
                    <div className="mt-5 rounded-2xl border border-[#DDE4ED] bg-[#F8FAFC] p-6 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDE4ED] bg-white text-[#526B92]">
                        <Clock3 size={23} />
                      </div>

                      <h4 className="mt-3 text-sm font-bold text-[#112250]">
                        Tiket Sedang Diproses
                      </h4>

                      <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
                        Pembayaran sudah berhasil, tetapi tiket digital
                        belum tersedia. Silakan perbarui halaman untuk
                        mengambil tiket setelah proses penerbitan selesai.
                      </p>

                      <button
                        type="button"
                        onClick={() => fetchOrder(false, false)}
                        disabled={refreshing}
                        className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#112250] bg-[#112250] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1A326A] disabled:opacity-60"
                      >
                        <RefreshCw
                          size={15}
                          className={refreshing ? "animate-spin" : ""}
                        />
                        Periksa Tiket
                      </button>
                    </div>
                  )}

                  {!ticketsLoading && tickets.length > 0 && (
                    <div className="mt-6 space-y-5">
                      {tickets.map((ticket, index) => {
                        const isCheckedIn =
                          normalizeStatus(ticket.check_in) === "sudah";

                        return (
                          <article
                            key={ticket.id}
                            className="group overflow-hidden rounded-2xl border border-[#DDE4ED] bg-white shadow-[0_8px_25px_rgba(17,34,80,0.05)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(17,34,80,0.09)]"
                          >
                            <div className="relative flex items-center justify-between gap-3 border-b border-[#DDE4ED] bg-[#112250] px-5 py-4 sm:px-6">
                              <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
                                  <Ticket size={19} />
                                </div>

                                <div className="min-w-0">
                                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/60">
                                    TicketVerse
                                  </p>

                                  <h4 className="mt-0.5 text-sm font-black tracking-wide text-white">
                                    DIGITAL CONCERT TICKET
                                  </h4>
                                </div>
                              </div>

                              <span className="shrink-0 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-bold text-white">
                                NO. {String(index + 1).padStart(2, "0")}
                              </span>
                            </div>

                            <div className="border-b border-dashed border-[#DDE4ED] px-5 py-5 sm:px-6">
                              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                Nama Acara
                              </p>

                              <h4 className="mt-2 break-words text-xl font-black leading-snug tracking-tight text-[#112250] sm:text-2xl">
                                {ticket.event_name || eventName}
                              </h4>

                              <div className="mt-2 flex flex-wrap items-center gap-2">
                                <span className="rounded-md border border-[#DDE4ED] bg-[#F8FAFC] px-2.5 py-1 text-[10px] font-bold text-[#526B92]">
                                  {ticket.category_name || categoryName}
                                </span>

                                <span className="rounded-md border border-[#DDE4ED] bg-white px-2.5 py-1 text-[10px] font-bold text-[#526B92]">
                                  {isCheckedIn
                                    ? "SUDAH CHECK-IN"
                                    : "VALID TICKET"}
                                </span>
                              </div>
                            </div>

                            <div className="grid sm:grid-cols-[1fr_205px]">
                              <div className="min-w-0 p-5 sm:p-6">
                                <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                                  <TicketInfo
                                    icon={<CalendarDays size={15} />}
                                    label="Tanggal"
                                    value={formatDate(
                                      ticket.event_date || order.event_date
                                    )}
                                  />

                                  <TicketInfo
                                    icon={<Clock3 size={15} />}
                                    label="Waktu"
                                    value={
                                      ticket.event_time || order.event_time
                                        ? `${formatTime(
                                            ticket.event_time || order.event_time
                                          )} WIB`
                                        : "-"
                                    }
                                  />

                                  <div className="col-span-2">
                                    <TicketInfo
                                      icon={<MapPin size={15} />}
                                      label="Lokasi Acara"
                                      value={
                                        ticket.venue_name ||
                                        order.venue_name ||
                                        "-"
                                      }
                                    />
                                  </div>

                                  {(ticket.section_name ||
                                    ticket.seat_number) && (
                                    <div className="col-span-2">
                                      <TicketInfo
                                        icon={<Armchair size={15} />}
                                        label="Nomor Kursi"
                                        value={[
                                          ticket.section_name,
                                          ticket.row_label,
                                          ticket.seat_number,
                                        ]
                                          .filter(Boolean)
                                          .join(" - ")}
                                      />
                                    </div>
                                  )}
                                </div>

                                <div className="mt-6 border-t border-[#DDE4ED] pt-5">
                                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                                    Unique Ticket Code
                                  </p>

                                  <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-[#DDE4ED] bg-[#F8FAFC] px-3 py-3">
                                    <p className="break-all font-mono text-sm font-bold tracking-wider text-[#112250]">
                                      {ticket.ticket_code || "-"}
                                    </p>

                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!ticket.ticket_code) return;

                                        try {
                                          await navigator.clipboard.writeText(
                                            ticket.ticket_code
                                          );

                                          setCopyMessage(
                                            `Ticket Code ${index + 1} berhasil disalin.`
                                          );

                                          window.setTimeout(
                                            () => setCopyMessage(""),
                                            2500
                                          );
                                        } catch {
                                          setCopyMessage(
                                            "Gagal menyalin Ticket Code."
                                          );
                                        }
                                      }}
                                      disabled={!ticket.ticket_code}
                                      title="Salin Ticket Code"
                                      className="shrink-0 rounded-lg border border-[#DDE4ED] bg-white p-2.5 text-[#526B92] transition hover:border-[#112250] hover:text-[#112250] disabled:opacity-50"
                                    >
                                      <Copy size={15} />
                                    </button>
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col items-center justify-center border-t border-[#DDE4ED] bg-[#F8FAFC] p-5 sm:border-l sm:border-t-0 sm:p-6">
                                <div className="w-full max-w-[165px] rounded-2xl border border-[#DDE4ED] bg-white p-3 shadow-sm">
                                  <div className="flex aspect-square items-center justify-center">
                                    {ticket.qr_code ? (
                                      <QRCodeSVG
                                        id={`ticket-qr-${ticket.id}`}
                                        value={ticket.qr_code}
                                        size={140}
                                        level="H"
                                        includeMargin={true}
                                        bgColor="#FFFFFF"
                                        fgColor="#112250"
                                      />
                                    ) : (
                                      <QrCode
                                        size={42}
                                        className="text-[#526B92]"
                                      />
                                    )}
                                  </div>
                                </div>

                                <p className="mt-3 text-[9px] font-bold uppercase tracking-[0.2em] text-[#526B92]">
                                  Scan to Verify
                                </p>

                                <p className="mt-1 text-center text-[10px] leading-relaxed text-slate-400">
                                  Gunakan QR Code ini untuk verifikasi tiket.
                                </p>

                                <button
                                  type="button"
                                  onClick={() => handleDownloadTicket(ticket)}
                                  disabled={
                                    !ticket.qr_code ||
                                    !ticket.ticket_code
                                  }
                                  className="mt-4 inline-flex w-full max-w-[165px] items-center justify-center gap-2 rounded-xl bg-[#112250] px-3 py-3 text-xs font-bold text-white transition hover:bg-[#1A326A] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Download size={15} />
                                  Download QR
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DDE4ED] bg-white px-5 py-3 sm:px-6">
                              <div className="flex items-center gap-2 text-[10px] font-semibold text-slate-400">
                                <ShieldCheck size={13} />
                                TicketVerse Official Ticket
                              </div>

                              <div className="flex items-center gap-2">
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isCheckedIn
                                      ? "bg-[#526B92]"
                                      : "bg-[#112250]"
                                  }`}
                                />

                                <span className="text-[10px] font-bold text-[#526B92]">
                                  {isCheckedIn
                                    ? "Sudah Check-in"
                                    : "Belum Check-in"}
                                </span>

                                <span className="ml-1 border-l border-[#DDE4ED] pl-3 text-[10px] font-bold text-slate-400">
                                  ID #{ticket.id}
                                </span>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* CUSTOMER INFO */}
              {(order.fullname || order.email) && (
                <div className="mt-8 border-t border-slate-100 pt-7">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#112250]">
                    <UserRound
                      size={17}
                      className="text-[#526B92]"
                    />
                    Informasi Pemesan
                  </h3>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <DetailInfo
                      icon={<UserRound size={18} />}
                      label="Nama Pemesan"
                      value={order.fullname || "-"}
                    />

                    <DetailInfo
                      icon={<Mail size={18} />}
                      label="Email Pemesan"
                      value={order.email || "-"}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* INFORMASI TRANSAKSI */}
          <section className="rounded-[24px] border border-[#DDE4ED] bg-white p-6 shadow-[0_8px_30px_rgba(17,34,80,0.04)] sm:p-7">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#112250]">
              <Receipt size={18} className="text-[#526B92]" />
              Informasi Transaksi
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Rincian waktu dan status transaksi pesanan kamu.
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <DetailInfo
                icon={<Receipt size={18} />}
                label="ID Pesanan"
                value={String(order.id ?? "-")}
              />

              <DetailInfo
                icon={<Receipt size={18} />}
                label="Kode Pesanan"
                value={order.order_code || "-"}
              />

              <DetailInfo
                icon={<CalendarDays size={18} />}
                label="Tanggal Pemesanan"
                value={formatDate(order.order_date)}
              />

              <DetailInfo
                icon={<CreditCard size={18} />}
                label="Metode Pembayaran"
                value={order.payment_method || "Midtrans"}
              />

              <DetailInfo
                icon={<Clock3 size={18} />}
                label="Pembaruan Terakhir"
                value={
                  order.updated_at
                    ? formatDate(order.updated_at)
                    : "-"
                }
              />

              <DetailInfo
                icon={<ShieldCheck size={18} />}
                label="Status Transaksi"
                value={isRefunded ? "Sudah Direfund" : status.label}
              />
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR */}
        <aside className="min-w-0 space-y-6 lg:sticky lg:top-24">
          
          <section className="relative overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white p-6 shadow-[0_20px_60px_-15px_rgba(17,34,80,0.1)] sm:p-7">
            <div className="absolute right-0 top-0 h-32 w-32 translate-x-1/3 -translate-y-1/3 rounded-full bg-gradient-to-br from-[#EEF3F9] to-transparent blur-2xl" />

            <div className="relative flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3F9] text-[#112250]">
                <CreditCard size={20} />
              </div>

              <h2 className="text-lg font-bold text-[#112250]">
                Ringkasan Pembayaran
              </h2>
            </div>

            <div className="relative mt-6 space-y-4">
              <PriceRow
                label="Kategori Tiket"
                value={categoryName}
              />

              <PriceRow
                label="Jumlah Tiket"
                value={`${quantity} tiket`}
              />

              <PriceRow
                label="Subtotal Tiket"
                value={formatRupiah(subtotal)}
              />

              <PriceRow
                label="Biaya Layanan"
                value={formatRupiah(serviceFee)}
              />

              <div className="border-t border-dashed border-slate-200 pt-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-[#112250]">
                    Total Pembayaran
                  </span>

                  <span className="text-xl font-black tracking-tight text-[#112250] sm:text-2xl">
                    {formatRupiah(total)}
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`mt-6 rounded-xl border p-4 ${
                isRefunded
                  ? "border-red-200 bg-red-50 text-red-700"
                  : status.className
              }`}
            >
              <div className="flex items-start gap-3">
                {isRefunded ? (
                  <XCircle
                    size={18}
                    className="mt-0.5 shrink-0"
                  />
                ) : (
                  <StatusIcon
                    size={18}
                    className="mt-0.5 shrink-0"
                  />
                )}

                <div>
                  <p className="text-sm font-bold">
                    {isRefunded ? "Dana Telah Dikembalikan" : status.label}
                  </p>

                  <p className="mt-1 text-xs leading-relaxed opacity-90">
                    {isRefunded
                      ? "Pesanan sudah direfund. Tiket tidak berlaku untuk check-in."
                      : status.description}
                  </p>
                </div>
              </div>
            </div>

            {isPaid && !isRefunded && (
              <Link
                href="/tickets"
                className="group relative mt-5 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#112250] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(17,34,80,0.2)] transition hover:bg-[#1A326A] hover:shadow-[0_12px_28px_rgba(17,34,80,0.3)]"
              >
                <span className="relative z-10 flex items-center gap-2">
                  <Ticket size={18} />
                  Lihat Tiket Saya

                  <ChevronRight
                    size={17}
                    className="transition group-hover:translate-x-0.5"
                  />
                </span>

                <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              </Link>
            )}

            {isRefunded && (
              <div className="mt-5 rounded-xl border border-red-100 bg-red-50 p-4">
                <div className="flex items-center gap-2 text-red-700">
                  <XCircle size={17} />
                  <p className="text-xs font-bold">
                    Tiket Tidak Dapat Digunakan
                  </p>
                </div>

                <p className="mt-1.5 text-xs leading-relaxed text-red-600">
                  Pesanan ini telah direfund. QR Code tidak tersedia lagi
                  dan tidak dapat digunakan untuk check-in.
                </p>
              </div>
            )}

            {isPending && (
              <button
                type="button"
                onClick={() => fetchOrder(false, true)}
                disabled={refreshing}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#112250] px-5 py-3.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(17,34,80,0.2)] transition hover:bg-[#1A326A] disabled:opacity-60"
              >
                <RefreshCw
                  size={17}
                  className={refreshing ? "animate-spin" : ""}
                />
                Periksa Pembayaran
              </button>
            )}

            <Link
              href="/orders"
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50 hover:text-[#112250]"
            >
              <ArrowLeft size={17} />
              Daftar Pesanan
            </Link>
          </section>

          <section className="rounded-[24px] border border-emerald-100 bg-emerald-50/50 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-emerald-600 shadow-sm">
                <ShieldCheck size={21} />
              </div>

              <div>
                <h3 className="text-sm font-bold text-emerald-900">
                  Transaksi Aman
                </h3>

                <p className="mt-1.5 text-xs leading-relaxed text-emerald-700/80">
                  Status transaksi diperiksa melalui backend TicketVerse
                  dan Midtrans. Pembayaran dinyatakan berhasil setelah
                  status dikonfirmasi oleh server.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DDE4ED] bg-white p-5 shadow-[0_8px_30px_rgba(17,34,80,0.04)]">
            <div className="flex items-start gap-3">
              <Info
                size={19}
                className="mt-0.5 shrink-0 text-slate-400"
              />

              <div>
                <h3 className="text-sm font-bold text-[#112250]">
                  Butuh Bantuan?
                </h3>

                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Simpan kode pesanan kamu untuk membantu proses
                  pengecekan transaksi jika terjadi kendala.
                </p>

                <button
                  type="button"
                  onClick={handleCopyOrderCode}
                  disabled={!order.order_code}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#526B92] transition hover:bg-slate-200 hover:text-[#112250] disabled:opacity-50"
                >
                  <Copy size={14} />
                  Salin Kode Pesanan
                </button>

                {copyMessage && (
                  <p className="mt-2 break-words text-xs font-bold text-emerald-600">
                    {copyMessage}
                  </p>
                )}
              </div>
            </div>
          </section>
        </aside>
      </div>

      {refreshing && (
        <div className="mx-auto mt-6 flex w-fit items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#112250] shadow-sm ring-1 ring-slate-200">
          <Loader2 size={15} className="animate-spin" />
          Memperbarui informasi pesanan...
        </div>
      )}
    </div>
  );
}

function DetailInfo({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 transition hover:bg-white hover:shadow-sm">
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#526B92] shadow-sm ring-1 ring-slate-200">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {label}
        </p>

        <p className="mt-1 break-words text-sm font-semibold leading-relaxed text-[#112250]">
          {value || "-"}
        </p>
      </div>
    </div>
  );
}

function TicketInfo({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <div className="mt-0.5 shrink-0 text-[#526B92]">
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {label}
        </p>

        <p className="mt-0.5 break-words text-xs font-semibold leading-relaxed text-[#112250]">
          {value || "-"}
        </p>
      </div>
    </div>
  );
}

function PriceRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="text-sm text-slate-500">
        {label}
      </span>

      <span className="max-w-[60%] break-words text-right text-sm font-bold text-[#112250]">
        {value || "-"}
      </span>
    </div>
  );
}