"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import {
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  Ticket,
  Building2,
  QrCode,
  Smartphone,
  CreditCard,
  Clock,
  ChevronRight,
  Info,
  RefreshCw,
  Sparkles,
  MapPin,
  CalendarDays,
  ReceiptText,
  Armchair,
  Hash,
  Layers,
  Wallet,
  CircleDot,
} from "lucide-react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"
)
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

const CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;

const IS_PRODUCTION =
  process.env.NEXT_PUBLIC_MIDTRANS_IS_PRODUCTION === "true";

const SNAP_URL = IS_PRODUCTION
  ? "https://app.midtrans.com/snap/snap.js"
  : "https://app.sandbox.midtrans.com/snap/snap.js";

const CHECKOUT_KEY = "ticketverse_checkout";

const STATUS_INTERVAL = 1500;
const MAX_STATUS_ATTEMPTS = 10;

const PAYMENT_METHODS = [
  { value: "QRIS", label: "QRIS", icon: QrCode },
  { value: "E-Wallet", label: "E-Wallet", icon: Smartphone },
  { value: "Transfer", label: "Transfer Bank", icon: Building2 },
  { value: "Credit Card", label: "Kartu Kredit", icon: CreditCard },
];

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatDateTime = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getErrorMessage = (data, fallback) => {
  if (Array.isArray(data?.error)) {
    return data.error.join(", ");
  }
  if (typeof data?.error === "string") {
    return data.error;
  }
  if (typeof data?.error?.message === "string") {
    return data.error.message;
  }
  return data?.message || fallback;
};

const normalizeStatus = (status) => {
  const value = String(status || "").trim().toLowerCase();

  const statuses = {
    paid: "Paid",
    settlement: "Paid",
    success: "Paid",
    pending: "Pending",
    authorize: "Pending",
    capture: "Pending",
    cancelled: "Cancelled",
    cancel: "Cancelled",
    expired: "Expired",
    expire: "Expired",
    failed: "Failed",
    deny: "Failed",
  };

  return statuses[value] || status || "Pending";
};

const getStatusColor = (status) => {
  switch (normalizeStatus(status)) {
    case "Paid":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.15)]";
    case "Expired":
    case "Cancelled":
    case "Failed":
      return "bg-red-50 text-red-700 border-red-200 shadow-[0_0_15px_rgba(239,68,68,0.15)]";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200 shadow-[0_0_15px_rgba(245,158,11,0.15)]";
  }
};

export default function PembayaranPage() {
  const params = useParams();
  const router = useRouter();

  const eventId = String(params?.id || "");

  const mountedRef = useRef(false);
  const processingRef = useRef(false);
  const redirectingRef = useRef(false);

  const [checkout, setCheckout] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState("QRIS");

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [snapReady, setSnapReady] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [paymentResult, setPaymentResult] = useState("Pending");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const loadCheckout = () => {
      try {
        const stored = sessionStorage.getItem(CHECKOUT_KEY);

        if (!stored) {
          throw new Error(
            "Data checkout tidak ditemukan. Silakan ulangi pembelian."
          );
        }

        const parsed = JSON.parse(stored);

        if (!parsed || typeof parsed !== "object") {
          throw new Error("Data checkout tidak valid.");
        }

        const orderCode = parsed.orderCode || parsed.order?.order_code;

        const snapToken = parsed.payment?.snap_token;

        if (!orderCode || !snapToken) {
          throw new Error("Kode pesanan atau Snap Token tidak ditemukan.");
        }

        if (parsed.eventId && String(parsed.eventId) !== eventId) {
          throw new Error(
            "Data checkout tidak sesuai dengan acara yang dipilih."
          );
        }

        if (!parsed.order || !parsed.order.id) {
          throw new Error(
            "Informasi pesanan tidak lengkap. Silakan ulangi pembelian."
          );
        }

        const quantity = Number(parsed.quantity);
        const hasItems = Array.isArray(parsed.items) && parsed.items.length > 0;

        if ((!Number.isInteger(quantity) || quantity < 1) && !hasItems) {
          throw new Error("Jumlah tiket pada checkout tidak valid.");
        }

        if (active) {
          setCheckout({
            ...parsed,
            orderCode: String(orderCode),
          });

          const preferences = {
            qris: "QRIS",
            ewallet: "E-Wallet",
            bank: "Transfer",
            card: "Credit Card",
          };

          setSelectedMethod(
            preferences[parsed.preferredPaymentMethod] || "QRIS"
          );

          setPaymentResult(normalizeStatus(parsed.paymentStatus));
        }
      } catch (err) {
        console.error("LOAD CHECKOUT ERROR:", err);

        if (active) {
          setError(err?.message || "Gagal membaca data checkout.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadCheckout();

    return () => {
      active = false;
    };
  }, [eventId]);

  useEffect(() => {
    if (!checkout) return;

    if (!CLIENT_KEY) {
      setError("NEXT_PUBLIC_MIDTRANS_CLIENT_KEY belum dikonfigurasi.");
      return;
    }

    if (window.snap) {
      setSnapReady(true);
      return;
    }

    let script = document.getElementById("midtrans-snap");

    if (script) {
      const handleLoad = () => {
        if (mountedRef.current) setSnapReady(true);
      };

      const handleError = () => {
        if (mountedRef.current)
          setError("Gagal memuat layanan pembayaran Midtrans.");
      };

      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);

      return () => {
        script.removeEventListener("load", handleLoad);
        script.removeEventListener("error", handleError);
      };
    }

    script = document.createElement("script");
    script.id = "midtrans-snap";
    script.src = SNAP_URL;
    script.setAttribute("data-client-key", CLIENT_KEY);
    script.async = true;

    script.onload = () => {
      if (mountedRef.current) setSnapReady(true);
    };

    script.onerror = () => {
      if (mountedRef.current)
        setError("Gagal memuat layanan pembayaran Midtrans.");
    };

    document.body.appendChild(script);
  }, [checkout]);

  const orderCode = checkout?.orderCode || "-";

  const eventTitle =
    checkout?.eventTitle || checkout?.order?.event_name || "Event";

  const eventVenue =
    checkout?.eventVenue ||
    checkout?.order?.venue_name ||
    checkout?.order?.venue?.venue_name ||
    checkout?.order?.venue?.name ||
    checkout?.order?.location ||
    "";

  const eventDate =
    checkout?.eventDate ||
    checkout?.order?.event_date ||
    checkout?.order?.date ||
    checkout?.order?.start_date ||
    "";

  const eventTime =
    checkout?.eventTime ||
    checkout?.order?.event_time ||
    checkout?.order?.start_time ||
    checkout?.order?.time ||
    "";

  const createdAt =
    checkout?.order?.created_at ||
    checkout?.createdAt ||
    checkout?.requestedAt ||
    "";

  const checkoutItems = useMemo(() => {
    if (Array.isArray(checkout?.items) && checkout.items.length > 0) {
      return checkout.items.map((item, index) => ({
        key: `${item.orderId || item.orderCode || index}`,
        orderId: item.orderId,
        orderCode: item.orderCode,
        categoryName: item.ticketCategoryName || "Tiket",
        quantity: Number(item.quantity) || 0,
        subtotal: Number(item.subtotal) || 0,
        serviceFee: Number(item.serviceFee) || 0,
        total: Number(item.total) || 0,
        seatMode: item.seatMode || "GENERAL",
        selectedSeats: Array.isArray(item.selectedSeats)
          ? item.selectedSeats
          : [],
        seatIds: Array.isArray(item.seatIds) ? item.seatIds : [],
      }));
    }

    const quantity = Number(checkout?.quantity) || 1;
    const subtotal = Number(
      checkout?.subtotal ?? checkout?.order?.subtotal ?? 0
    );
    const serviceFee = Number(
      checkout?.serviceFee ?? checkout?.order?.service_fee ?? 5000
    );

    return [
      {
        key: "single",
        orderId: checkout?.order?.id,
        orderCode,
        categoryName:
          checkout?.ticketCategoryName ||
          checkout?.order?.ticket_category_name ||
          "Tiket",
        quantity,
        subtotal,
        serviceFee,
        total: subtotal + serviceFee,
        seatMode: checkout?.seatMode || checkout?.order?.seat_mode || "GENERAL",
        selectedSeats: Array.isArray(checkout?.selectedSeats)
          ? checkout.selectedSeats
          : [],
        seatIds: Array.isArray(checkout?.seatIds)
          ? checkout.seatIds
          : Array.isArray(checkout?.order?.seat_ids)
            ? checkout.order.seat_ids
            : [],
      },
    ];
  }, [checkout, orderCode]);

  const totalQuantity = checkoutItems.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  const subtotal = Number(
    checkout?.subtotal ??
      checkout?.order?.subtotal ??
      checkoutItems.reduce((sum, item) => sum + item.subtotal, 0)
  );

  const serviceFee = Number(
    checkout?.serviceFee ??
      checkout?.order?.service_fee ??
      checkoutItems.reduce((sum, item) => sum + item.serviceFee, 0)
  );

  const total = Number(
    checkout?.total ??
      checkout?.order?.total_price ??
      checkout?.order?.total ??
      subtotal + serviceFee
  );

  const allSeats = useMemo(
    () =>
      checkoutItems.flatMap((item) =>
        item.selectedSeats.length > 0
          ? item.selectedSeats.map((seat) => ({
              key: `${item.key}-${seat.id}`,
              label:
                seat.label ||
                `${seat.row_label || ""}-${seat.seat_number || seat.id}`,
              section: seat.section || seat.section_name || "",
              categoryName: item.categoryName,
            }))
          : item.seatIds.map((seatId) => ({
              key: `${item.key}-${seatId}`,
              label: `Kursi #${seatId}`,
              section: "",
              categoryName: item.categoryName,
            }))
      ),
    [checkoutItems]
  );

  const hasSeatSelection = allSeats.length > 0;

  const paymentMethodLabel =
    PAYMENT_METHODS.find((method) => method.value === selectedMethod)?.label ||
    selectedMethod;

  const getToken = useCallback(() => {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("token");
  }, []);

  const apiRequest = useCallback(
    async (endpoint) => {
      const token = getToken();

      if (!token) {
        throw new Error("Sesi login tidak ditemukan. Silakan login kembali.");
      }

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const data = await response.json().catch(() => ({}));

      if (response.status === 401) {
        localStorage.removeItem("token");
        router.replace("/login");
        throw new Error("Sesi login telah berakhir. Silakan login kembali.");
      }

      if (!response.ok || data?.success !== true) {
        throw new Error(
          getErrorMessage(data, `Permintaan gagal. HTTP ${response.status}`)
        );
      }

      return data;
    },
    [getToken, router]
  );

  const checkPaymentStatus = useCallback(async () => {
    if (!checkout?.orderCode) {
      throw new Error("Kode pesanan tidak tersedia.");
    }

    const data = await apiRequest(
      `/api/payments/midtrans-status/${encodeURIComponent(checkout.orderCode)}`
    );

    const status = normalizeStatus(
      data.payment_status || data.order_status || data.data?.payment_status
    );

    return { status, data };
  }, [checkout, apiRequest]);

  const savePaymentStatus = useCallback(
    (status) => {
      try {
        const updatedCheckout = { ...checkout, paymentStatus: status };
        sessionStorage.setItem(CHECKOUT_KEY, JSON.stringify(updatedCheckout));
      } catch (err) {
        console.error("SAVE CHECKOUT ERROR:", err);
      }
    },
    [checkout]
  );

  const redirectToOrders = useCallback(
    (status, text) => {
      if (redirectingRef.current) return;
      redirectingRef.current = true;

      const normalizedStatus = normalizeStatus(status);
      savePaymentStatus(normalizedStatus);
      setPaymentResult(normalizedStatus);
      setMessage(text);
      setProcessing(false);
      setRedirecting(true);

      processingRef.current = false;

      setTimeout(() => {
        router.replace("/orders");
      }, 2000);
    },
    [router, savePaymentStatus]
  );

  const verifyPayment = useCallback(
    async (options = {}) => {
      if (checkingStatus) return null;

      setCheckingStatus(true);
      setError("");

      try {
        const result = await checkPaymentStatus();
        const status = result.status;

        setPaymentResult(status);
        savePaymentStatus(status);

        if (status === "Paid") {
          redirectToOrders(
            "Paid",
            "Pembayaran berhasil diverifikasi oleh server. Tiket Anda sedang disiapkan."
          );
          return status;
        }

        if (
          status === "Expired" ||
          status === "Cancelled" ||
          status === "Failed"
        ) {
          setMessage(
            `Status pembayaran: ${status}. Silakan periksa detail pesanan Anda.`
          );
          if (options.redirectOnTerminal) {
            redirectToOrders(
              status,
              `Transaksi berstatus ${status}. Silakan periksa Pesanan Saya.`
            );
          }
          return status;
        }

        setMessage("Pembayaran masih menunggu konfirmasi Midtrans.");
        return status;
      } catch (err) {
        console.error("VERIFY PAYMENT ERROR:", err);
        setError(err?.message || "Gagal memverifikasi status pembayaran.");
        return null;
      } finally {
        setCheckingStatus(false);
      }
    },
    [checkingStatus, checkPaymentStatus, savePaymentStatus, redirectToOrders]
  );

  const handlePaymentSuccess = useCallback(async () => {
    if (redirectingRef.current) return;

    setProcessing(true);
    processingRef.current = true;
    setError("");
    setMessage(
      "Pembayaran diterima. Memverifikasi transaksi melalui backend..."
    );

    let lastStatus = "Pending";

    for (let attempt = 0; attempt < MAX_STATUS_ATTEMPTS; attempt++) {
      if (redirectingRef.current) return;

      try {
        const result = await checkPaymentStatus();
        lastStatus = result.status;
        setPaymentResult(lastStatus);
        savePaymentStatus(lastStatus);

        if (lastStatus === "Paid") {
          redirectToOrders(
            "Paid",
            "Pembayaran berhasil diverifikasi. Tiket Anda telah diproses."
          );
          return;
        }

        if (["Cancelled", "Expired", "Failed"].includes(lastStatus)) {
          redirectToOrders(
            lastStatus,
            `Status transaksi: ${lastStatus}. Silakan periksa Pesanan Saya.`
          );
          return;
        }
      } catch (err) {
        console.error(`STATUS CHECK ${attempt + 1}:`, err);
      }

      if (attempt < MAX_STATUS_ATTEMPTS - 1) {
        await delay(STATUS_INTERVAL);
      }
    }

    processingRef.current = false;
    setProcessing(false);
    setMessage(
      "Pembayaran sedang disinkronkan. Status terbaru dapat diperiksa melalui Pesanan Saya."
    );
    setPaymentResult(lastStatus);
  }, [checkPaymentStatus, savePaymentStatus, redirectToOrders]);

  const handlePaymentPending = useCallback(async () => {
    if (redirectingRef.current) return;
    processingRef.current = false;
    setProcessing(false);
    setMessage("Transaksi sedang menunggu konfirmasi pembayaran.");
    await verifyPayment({ redirectOnTerminal: true });
  }, [verifyPayment]);

  const handlePaymentError = useCallback(() => {
    processingRef.current = false;
    setProcessing(false);
    setError(
      "Pembayaran belum berhasil diproses. Silakan periksa status transaksi sebelum mencoba kembali."
    );
    setMessage("");
  }, []);

  const handlePaymentClose = useCallback(() => {
    processingRef.current = false;
    setProcessing(false);
    setMessage(
      "Jendela pembayaran ditutup. Pesanan Anda tetap tersimpan. Periksa status pembayaran sebelum melakukan transaksi baru."
    );
  }, []);

  const handlePayment = useCallback(() => {
    setError("");
    setMessage("");

    if (processingRef.current || redirectingRef.current) return;

    if (!checkout?.payment?.snap_token) {
      setError("Snap Token tidak tersedia.");
      return;
    }

    if (!window.snap || !snapReady) {
      setError("Midtrans belum siap. Silakan tunggu beberapa saat.");
      return;
    }

    if (!getToken()) {
      router.replace("/login");
      return;
    }

    processingRef.current = true;
    setProcessing(true);

    try {
      window.snap.pay(checkout.payment.snap_token, {
        onSuccess: () => handlePaymentSuccess(),
        onPending: () => handlePaymentPending(),
        onError: () => handlePaymentError(),
        onClose: () => handlePaymentClose(),
      });
    } catch (err) {
      console.error("MIDTRANS SNAP ERROR:", err);
      processingRef.current = false;
      setProcessing(false);
      setError(err?.message || "Gagal membuka halaman pembayaran Midtrans.");
    }
  }, [
    checkout,
    snapReady,
    getToken,
    router,
    handlePaymentSuccess,
    handlePaymentPending,
    handlePaymentError,
    handlePaymentClose,
  ]);

  const handleManualCheck = async () => {
    await verifyPayment({ redirectOnTerminal: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-[#DDE4ED] bg-white shadow-[0_10px_30px_rgba(17,34,80,0.1)]">
            <div className="absolute inset-0 animate-ping rounded-2xl bg-[#112250] opacity-10"></div>
            <Loader2 size={28} className="animate-spin text-[#112250]" />
          </div>
          <h2 className="mt-6 text-lg font-bold text-[#14213D]">
            Menyiapkan Pembayaran
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Menghubungkan data pesanan dengan aman...
          </p>
        </div>
      </div>
    );
  }

  if (!checkout) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center p-5">
        <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_20px_60px_rgba(17,34,80,0.08)]">
          <div className="h-2 w-full bg-red-500"></div>
          <div className="p-8 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-50 text-red-500 ring-8 ring-red-50/50">
              <AlertCircle size={36} />
            </div>
            <h2 className="mt-6 text-xl font-bold text-[#14213D]">
              Checkout Tidak Ditemukan
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {error || "Data transaksi tidak tersedia atau sudah kedaluwarsa."}
            </p>
            <div className="mt-8 space-y-3">
              <button
                type="button"
                onClick={() => router.push(`/cari-acara/${eventId}/beli`)}
                className="w-full rounded-xl bg-[#112250] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#112250]/20 transition hover:bg-[#1A326A]"
              >
                Kembali ke Pembelian
              </button>
              <button
                type="button"
                onClick={() => router.push("/orders")}
                className="w-full rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Lihat Pesanan Saya
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (redirecting) {
    const isPaid = paymentResult === "Paid";

    return (
      <div className="flex min-h-[70vh] items-center justify-center p-5">
        <div className="w-full max-w-md overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white p-8 text-center shadow-[0_20px_60px_rgba(17,34,80,0.08)]">
          <div
            className={`mx-auto flex h-24 w-24 items-center justify-center rounded-full ring-8 ${
              isPaid
                ? "bg-emerald-50 text-emerald-600 ring-emerald-50/50"
                : "bg-blue-50 text-blue-600 ring-blue-50/50"
            }`}
          >
            {isPaid ? <CheckCircle2 size={44} /> : <Clock size={44} />}
          </div>

          <h2 className="mt-6 text-2xl font-black text-[#14213D]">
            {isPaid ? "Pembayaran Berhasil" : "Status Diperbarui"}
          </h2>

          <p className="mt-3 text-sm leading-6 text-slate-500">{message}</p>

          <div className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Kode Pesanan
            </p>
            <p className="mt-1 break-all text-sm font-bold text-slate-800">
              {orderCode}
            </p>
            <p className="mt-2 text-xs text-slate-500">
              Total {totalQuantity} tiket · {checkoutItems.length} kategori
            </p>
            <p className="mt-3 text-2xl font-black text-[#112250] [text-shadow:0_0_15px_rgba(17,34,80,0.2)]">
              {formatRupiah(total)}
            </p>
          </div>

          <div className="mt-8 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#112250]" />
              Mengarahkan ke halaman pesanan...
            </div>
            <button
              type="button"
              onClick={() => router.replace("/orders")}
              className="w-full rounded-xl bg-[#112250] px-5 py-3.5 text-sm font-bold text-white transition hover:bg-[#1A326A]"
            >
              Ke Halaman Pesanan
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-6">
      <section className="mb-8 overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.05)]">
        <div className="relative px-6 py-6 sm:px-8 sm:py-8">
          <div className="pointer-events-none absolute right-0 top-0 h-40 w-40 translate-x-1/3 -translate-y-1/3 rounded-full bg-[#EEF3F9] blur-2xl"></div>

          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => router.back()}
                disabled={processing}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
                title="Kembali"
              >
                <ArrowLeft size={18} />
              </button>

              <div>
                <div className="mb-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[#112250]">
                  <ShieldCheck size={14} className="text-emerald-500" />
                  Secure Checkout
                </div>
                <h1 className="text-2xl font-black tracking-tight text-[#14213D] sm:text-3xl">
                  Pembayaran
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Selesaikan transaksi untuk mengamankan tiket Anda.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 sm:self-center">
              <ShieldCheck size={16} />
              Transaksi Aman
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <p className="text-sm font-medium leading-6 text-red-700">{error}</p>
        </div>
      )}

      {message && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 shadow-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <p className="text-sm font-medium leading-6 text-blue-700">{message}</p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-[24px] border border-[#DDE4ED] bg-white shadow-[0_8px_30px_rgba(17,34,80,0.05)]">
            <div className="flex items-center gap-3 border-b border-slate-100 p-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF3F9] text-[#112250] ring-1 ring-[#DDE4ED]">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#14213D]">
                  Detail Pesanan
                </h2>
                <p className="mt-0.5 break-all text-xs font-medium text-slate-500">
                  {orderCode}
                </p>
              </div>
            </div>

            <div className="space-y-5 p-6 sm:p-8 bg-slate-50/50 rounded-b-[24px]">
              
              <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-white to-blue-50/40 p-5 shadow-sm transition-all hover:shadow-md">
                <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-blue-100/50 blur-2xl"></div>
                <h3 className="relative text-lg font-black tracking-tight text-[#14213D]">
                  {eventTitle}
                </h3>
                <div className="relative mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {eventDate && (
                    <div className="flex items-start gap-3 rounded-xl border border-white bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <CalendarDays size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tanggal</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-800">{formatDateTime(eventDate)}</p>
                      </div>
                    </div>
                  )}
                  {eventTime && (
                    <div className="flex items-start gap-3 rounded-xl border border-white bg-white/80 p-3 shadow-sm backdrop-blur-sm">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Clock size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Waktu</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-800">{eventTime} WIB</p>
                      </div>
                    </div>
                  )}
                  {eventVenue && (
                    <div className="flex items-start gap-3 rounded-xl border border-white bg-white/80 p-3 shadow-sm backdrop-blur-sm sm:col-span-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <MapPin size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Lokasi</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-800">{eventVenue}</p>
                      </div>
                    </div>
                  )}
                  {createdAt && (
                    <div className="flex items-start gap-3 rounded-xl border border-white bg-white/80 p-3 shadow-sm backdrop-blur-sm sm:col-span-2">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Clock size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Dibuat Pada</p>
                        <p className="mt-0.5 text-xs font-semibold text-slate-800">{formatDateTime(createdAt)}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-[#F8FAFC] px-5 py-4">
                  <ReceiptText size={18} className="text-[#112250]" />
                  <h3 className="text-sm font-bold text-[#14213D]">Rincian Item</h3>
                </div>
                
                <div className="divide-y divide-slate-100">
                  {checkoutItems.map((item) => (
                    <div key={item.key} className="p-5 transition-colors hover:bg-slate-50/50">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-black tracking-tight text-[#112250]">
                            {item.categoryName}
                          </p>
                          <p className="mt-1 text-xs font-medium text-slate-500">
                            {item.quantity} tiket
                            {item.orderCode ? ` · ${item.orderCode}` : ""}
                          </p>
                          
                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            {item.seatMode === "NUMBERED" && (
                              <span className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-700">
                                <Armchair size={12} />
                                Kursi bernomor
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-base font-black text-[#112250]">
                            {formatRupiah(item.subtotal)}
                          </p>
                        </div>
                      </div>

                      {(item.selectedSeats.length > 0 || item.seatIds.length > 0) && (
                        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3">
                          <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            <Armchair size={12} />
                            Kursi
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {item.selectedSeats.length > 0 ? (
                              item.selectedSeats.map((seat) => (
                                <span
                                  key={`${item.key}-${seat.id}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                                >
                                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#112250] text-[8px] text-white">
                                    <Hash size={8} />
                                  </span>
                                  {seat.section ? (
                                    <span className="text-[#526B92]">{seat.section} · </span>
                                  ) : null}
                                  <span className="text-[#112250]">
                                    {seat.label || `${seat.row_label || ""}-${seat.seat_number || seat.id}`}
                                  </span>
                                </span>
                              ))
                            ) : (
                              item.seatIds.map((seatId) => (
                                <span
                                  key={`${item.key}-${seatId}`}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-700 shadow-sm"
                                >
                                  <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#112250] text-[8px] text-white">
                                    <Hash size={8} />
                                  </span>
                                  Kursi #{seatId}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="absolute right-0 top-0 h-16 w-16 translate-x-1/3 -translate-y-1/3 rounded-full bg-blue-50 opacity-50 blur-xl group-hover:bg-blue-100"></div>
                  <div className="relative flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Layers size={16} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kategori</p>
                      <p className="mt-0.5 text-lg font-black text-[#14213D]">{checkoutItems.length}</p>
                    </div>
                  </div>
                </div>

                <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="absolute right-0 top-0 h-16 w-16 translate-x-1/3 -translate-y-1/3 rounded-full bg-blue-50 opacity-50 blur-xl group-hover:bg-blue-100"></div>
                  <div className="relative flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Ticket size={16} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Tiket</p>
                      <p className="mt-0.5 text-lg font-black text-[#14213D]">{totalQuantity}</p>
                    </div>
                  </div>
                </div>

                <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md">
                  <div className="absolute right-0 top-0 h-16 w-16 translate-x-1/3 -translate-y-1/3 rounded-full bg-blue-50 opacity-50 blur-xl group-hover:bg-blue-100"></div>
                  <div className="relative flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <Armchair size={16} />
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kursi</p>
                      <p className="mt-0.5 text-lg font-black text-[#14213D]">
                        {hasSeatSelection ? allSeats.length : "-"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {hasSeatSelection && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center gap-2 border-b border-slate-100 bg-[#F8FAFC] px-5 py-4">
                    <Armchair size={18} className="text-[#112250]" />
                    <h3 className="text-sm font-bold text-[#14213D]">Daftar Kursi</h3>
                  </div>
                  <div className="p-5">
                    <div className="flex flex-wrap gap-2.5">
                      {allSeats.map((seat) => (
                        <span
                          key={seat.key}
                          className="inline-flex items-center gap-2 rounded-xl border border-[#DDE4ED] bg-[#F8FAFC] px-3 py-2 text-[12px] font-bold text-[#112250] shadow-sm transition-all hover:border-[#112250] hover:bg-white hover:shadow-md"
                        >
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#112250] text-[9px] text-white">
                            <Hash size={10} />
                          </span>
                          {seat.label}
                          {seat.section ? (
                            <span className="text-[10px] font-medium text-slate-500">
                              · {seat.section}
                            </span>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 bg-[#F8FAFC] px-5 py-4">
                  <Wallet size={18} className="text-[#112250]" />
                  <h3 className="text-sm font-bold text-[#14213D]">Rincian Biaya</h3>
                </div>
                <div className="p-5">
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between gap-3">
                      <span className="font-medium text-slate-500">Subtotal</span>
                      <span className="font-bold text-slate-800">{formatRupiah(subtotal)}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="font-medium text-slate-500">Biaya Layanan</span>
                      <span className="font-bold text-slate-800">{formatRupiah(serviceFee)}</span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5">
                      <span className="text-sm font-black text-[#14213D]">Total</span>
                      <span className="text-lg font-black text-[#112250]">
                        {formatRupiah(total)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DDE4ED] bg-white p-6 shadow-[0_8px_30px_rgba(17,34,80,0.05)]">
            <div className="mb-5">
              <h2 className="text-lg font-bold text-[#14213D]">
                Preferensi Pembayaran
              </h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Pilih metode pembayaran yang ingin Anda gunakan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PAYMENT_METHODS.map((method) => {
                const Icon = method.icon;
                const active = selectedMethod === method.value;

                return (
                  <button
                    key={method.value}
                    type="button"
                    disabled={processing}
                    onClick={() => setSelectedMethod(method.value)}
                    className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all duration-200 ${
                      active
                        ? "border-[#112250] bg-[#F8FAFC] ring-1 ring-[#112250] shadow-sm"
                        : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                        active
                          ? "bg-[#112250] text-white"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span
                      className={`text-sm font-bold ${
                        active ? "text-[#112250]" : "text-slate-700"
                      }`}
                    >
                      {method.label}
                    </span>

                    {active && (
                      <CheckCircle2
                        size={16}
                        className="ml-auto text-[#112250]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
              <Info size={14} className="mt-0.5 shrink-0 text-[#112250]" />
              <p className="text-[11px] leading-5 text-slate-500">
                Metode pembayaran akhir tetap ditentukan di jendela Midtrans.
                Preferensi ini hanya membantu Anda mengingat pilihan awal.
              </p>
            </div>
          </section>

          <section className="rounded-[24px] border border-[#DDE4ED] bg-[#F8FAFC] p-5 shadow-inner">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
                <ShieldCheck size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-[#14213D]">
                  Transaksi Anda Dilindungi
                </p>
                <p className="mt-1 text-[11px] leading-5 text-slate-500">
                  Pembayaran diproses melalui sistem Midtrans. Konfirmasi akhir
                  transaksi dilakukan oleh backend berdasarkan status pembayaran
                  yang diverifikasi secara aman.
                </p>
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          <section className="relative overflow-hidden rounded-[28px] border border-[#DDE4ED] bg-white shadow-[0_24px_80px_-15px_rgba(17,34,80,0.15)]">
            <div className="absolute top-0 right-0 h-40 w-40 translate-x-1/3 -translate-y-1/3 rounded-full bg-gradient-to-br from-[#EEF3F9] to-transparent blur-2xl" />

            <div className="relative border-b border-slate-100 bg-white/80 p-6 backdrop-blur-md">
              <div className="flex items-center gap-4">
                <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#112250] to-[#1A326A] text-white shadow-lg shadow-[#112250]/30">
                  <Sparkles size={22} />
                </div>
                <div>
                  <h2 className="text-lg font-black tracking-tight text-[#112250]">
                    Ringkasan
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    Konfirmasi rincian transaksi.
                  </p>
                </div>
              </div>
            </div>

            <div className="relative p-6">
              <div className="mb-5 flex items-center justify-between gap-3 border-b border-dashed border-slate-200 pb-5">
                <span className="text-sm font-semibold text-slate-500">
                  Status Pesanan
                </span>
                <span
                  className={`rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${getStatusColor(
                    paymentResult
                  )}`}
                >
                  {paymentResult}
                </span>
              </div>

              <div className="mb-5 space-y-3.5">
                {checkoutItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex justify-between gap-4 text-sm"
                  >
                    <span className="text-slate-500">
                      {item.categoryName} × {item.quantity}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-500">Biaya Layanan</span>
                  <span className="font-semibold text-slate-900">
                    {formatRupiah(serviceFee)}
                  </span>
                </div>
              </div>

              <div className="mb-5 flex items-center justify-between gap-4 border-t border-dashed border-slate-200 pt-5">
                <span className="text-sm font-bold text-[#14213D]">
                  Total Pembayaran
                </span>
                <span className="text-2xl font-black text-[#112250] [text-shadow:0_0_20px_rgba(17,34,80,0.3)]">
                  {formatRupiah(total)}
                </span>
              </div>

              <div className="space-y-2.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Kode Pesanan
                  </span>
                  <span className="break-all text-xs font-bold text-slate-800">
                    {orderCode}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Jumlah Tiket
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {totalQuantity} tiket
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Metode
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    {paymentMethodLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Lingkungan
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <CircleDot
                      size={10}
                      className={
                        IS_PRODUCTION ? "text-emerald-500" : "text-amber-500"
                      }
                    />
                    {IS_PRODUCTION ? "Production" : "Sandbox"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handlePayment}
                disabled={
                  processing ||
                  !snapReady ||
                  paymentResult === "Paid" ||
                  paymentResult === "Expired" ||
                  paymentResult === "Cancelled"
                }
                className="group relative mt-6 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[#112250] px-5 py-4 text-sm font-bold text-white shadow-[0_8px_20px_rgba(17,34,80,0.25)] transition hover:bg-[#1A326A] hover:shadow-[0_12px_28px_rgba(17,34,80,0.35)] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
              >
                {processing || !snapReady ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {processing ? "Memproses..." : "Memuat Midtrans..."}
                  </>
                ) : (
                  <>
                    <span className="relative z-10 flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5" />
                      Bayar Sekarang
                      <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </span>
                    <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleManualCheck}
                disabled={checkingStatus || processing}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 hover:text-[#112250] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checkingStatus ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memeriksa Status...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Periksa Status Pembayaran
                  </>
                )}
              </button>

              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/50 p-3.5">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <p className="text-[11px] font-medium leading-5 text-slate-600">
                    Status pembayaran akan diverifikasi langsung melalui backend
                    TicketVerse dan Midtrans. Tiket hanya diterbitkan setelah
                    pembayaran dinyatakan berhasil.
                  </p>
                </div>
              </div>

              <p className="mt-4 text-center text-[10px] font-medium leading-4 text-slate-400">
                Pembayaran menggunakan{" "}
                {IS_PRODUCTION ? "Midtrans Production" : "Midtrans Sandbox"}.
                Jangan menutup halaman ini sebelum transaksi selesai.
              </p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}