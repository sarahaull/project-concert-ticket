import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  RefreshControl,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import eventService from "../../src/services/event.service";

const { width } = Dimensions.get("window");

const API_URL = String(process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");
const API_HOST = API_URL.replace(/\/api$/i, "");

const SERVICE_FEE = 5000;

// --- BLUE MONOCHROMATIC PALETTE ---
const BLUE = {
  midnight: "#0F172A",
  midnightLight: "#1E293B",
  royal: "#2563EB",
  royalDark: "#1D4ED8",
  royalLight: "#EFF6FF",
  royalSoft: "#DBEAFE",
  sky: "#38BDF8",
  ice: "#F0F9FF",
  silver: "#94A3B8",
  silverLight: "#E2E8F0",
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  text: "#334155",
  white: "#FFFFFF",
  danger: "#EF4444",
};

const unwrap = (response) => {
  let result = response?.data ?? response;
  for (let i = 0; i < 4; i++) {
    if (result && !Array.isArray(result) && typeof result === "object" && result.data !== undefined) {
      result = result.data;
    } else {
      break;
    }
  }
  return result;
};

const getImageUrl = (value) => {
  if (!value) return null;
  let path = value;
  if (typeof value === "object") {
    path = value.url || value.path || value.image_url || value.image || value.filename || null;
  }
  if (typeof path !== "string") return null;
  const image = path.trim();
  if (!image) return null;
  if (/^https?:\/\//i.test(image)) return image;
  if (image.startsWith("//")) return `https:${image}`;
  
  const cleanImage = image.replace(/^\/+/, "").replace(/^uploads\//i, "");
  if (!API_HOST) return cleanImage;
  return `${API_HOST}/uploads/${cleanImage}`;
};

const getSeatMap = (event) => {
  return getImageUrl(
    event?.seat_map_image || event?.seatMapImage || event?.seat_map || event?.seatMap || event?.layout_image || event?.layoutImage
  );
};

const rupiah = (value) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value) || 0);

const formatDate = (date) => {
  if (!date) return "Tanggal belum tersedia";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "Tanggal belum tersedia";
  return d.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
};

const formatDateTime = (date) => {
  if (!date) return "Belum ditentukan";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "Belum ditentukan";
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

const statusLabel = (status) => {
  const map = { "Coming Soon": "Segera Hadir", Available: "Tersedia", Limited: "Terbatas", "Sold Out": "Habis" };
  return map[status] || status || "—";
};

const statusColor = (status) => {
  const map = {
    "Coming Soon": { bg: BLUE.royalLight, fg: BLUE.royal },
    Available: { bg: BLUE.royalLight, fg: BLUE.royal },
    Limited: { bg: "#FFFBEB", fg: "#D97706" },
    "Sold Out": { bg: "#FEF2F2", fg: BLUE.danger },
  };
  return map[status] || { bg: BLUE.royalLight, fg: BLUE.royal };
};

const getEventPayload = (response) => {
  const result = unwrap(response);
  return result?.event ?? result;
};

const getStock = (item) => {
  const value = item?.remaining_ticket ?? item?.remainingTicket ?? item?.stock ?? item?.available_quantity ?? 0;
  return Math.max(0, Number(value) || 0);
};

const getSeatStatus = (seat) => {
  const value = String(seat?.status || "").toLowerCase();
  if (["booked", "reserved", "sold", "terpesan", "terjual", "occupied"].includes(value)) return "booked";
  if (["blocked", "unavailable", "disabled", "terisi"].includes(value)) return "unavailable";
  return "available";
};

const getSeatLabel = (seat) => {
  return `${seat?.row_label || ""}${seat?.seat_number || ""}` || String(seat?.id || "");
};

export default function EventDetailScreen() {
  const params = useLocalSearchParams();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;

  const [event, setEvent] = useState(null);
  const [categories, setCategories] = useState([]);
  const [sections, setSections] = useState([]);
  const [seats, setSeats] = useState([]);

  const [selected, setSelected] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedSeats, setSelectedSeats] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadData = useCallback(async (isRefresh = false) => {
    if (!id) {
      setErrorMessage("ID event tidak ditemukan.");
      setLoading(false);
      return;
    }

    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      setErrorMessage("");

      const response = await eventService.getById(id);
      const eventData = getEventPayload(response);

      if (!eventData || !(eventData.id ?? eventData.event_id)) {
        setEvent(null);
        setCategories([]);
        setSections([]);
        setSeats([]);
        setSelected(null);
        return;
      }

      const eventCategories = Array.isArray(eventData.ticket_categories) ? eventData.ticket_categories : [];
      const eventSections = Array.isArray(eventData.sections) ? eventData.sections : [];
      const eventSeats = Array.isArray(eventData.seats) ? eventData.seats : [];

      setEvent(eventData);
      setCategories(eventCategories);
      setSections(eventSections);
      setSeats(eventSeats);

      setSelected((current) => {
        const currentCategory = eventCategories.find((item) => String(item.id) === String(current?.id) && getStock(item) > 0);
        return currentCategory || eventCategories.find((item) => getStock(item) > 0) || null;
      });

      setSelectedSeats([]);
      setQuantity(1);
    } catch (error) {
      console.error("EVENT DETAIL ERROR:", error?.response?.data || error?.message || error);
      const message = error?.response?.data?.message || error?.message || "Gagal mengambil detail event. Periksa koneksi server.";
      setErrorMessage(message);

      if (!isRefresh) {
        setEvent(null);
        setCategories([]);
        setSections([]);
        setSeats([]);
        setSelected(null);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stock = useMemo(() => getStock(selected), [selected]);
  const price = Number(selected?.price || 0);
  const subtotal = price * quantity;
  const total = subtotal + SERVICE_FEE;

  const selectedSections = useMemo(() => {
    if (!selected) return [];
    return sections.filter((section) => String(section.ticket_category_id) === String(selected.id));
  }, [sections, selected]);

  const isNumbered = useMemo(() => {
    return selectedSections.some((section) => String(section.seat_mode || "").toUpperCase() === "NUMBERED");
  }, [selectedSections]);

  const seatMap = useMemo(() => getSeatMap(event), [event]);

  const availableSeatsForSelected = useMemo(() => {
    if (!selected) return [];
    const sectionIds = selectedSections.map((section) => String(section.id));
    return seats.filter((seat) => sectionIds.includes(String(seat.section_id)));
  }, [seats, selectedSections, selected]);

  const seatSummary = useMemo(() => {
    const available = availableSeatsForSelected.filter((seat) => getSeatStatus(seat) === "available").length;
    const booked = availableSeatsForSelected.filter((seat) => getSeatStatus(seat) === "booked").length;
    const unavailable = availableSeatsForSelected.filter((seat) => getSeatStatus(seat) === "unavailable").length;
    return { available, booked, unavailable, total: availableSeatsForSelected.length };
  }, [availableSeatsForSelected]);

  const isSoldOut = categories.length > 0 && categories.every((item) => getStock(item) <= 0);

  const changeQuantity = (amount) => {
    const next = quantity + amount;
    if (next < 1 || next > stock) return;
    setQuantity(next);
    setSelectedSeats((previous) => previous.slice(0, next));
  };

  const handleSelectCategory = (item) => {
    if (getStock(item) <= 0) {
      Alert.alert("Tiket Habis", "Kategori tiket ini sudah habis.");
      return;
    }
    setSelected(item);
    setQuantity(1);
    setSelectedSeats([]);
  };

  const toggleSeat = (seat) => {
    if (getSeatStatus(seat) !== "available") return;

    setSelectedSeats((previous) => {
      const seatId = String(seat.id);
      const alreadySelected = previous.some((id) => String(id) === seatId);

      if (alreadySelected) {
        return previous.filter((id) => String(id) !== seatId);
      }

      if (previous.length >= quantity) {
        Alert.alert("Maksimal Kursi", `Kamu hanya dapat memilih ${quantity} kursi.`);
        return previous;
      }

      return [...previous, seat.id];
    });
  };

  const handleContinue = () => {
    if (!selected) {
      Alert.alert("Pilih Tiket", "Silakan pilih kategori tiket terlebih dahulu.");
      return;
    }
    if (stock <= 0) {
      Alert.alert("Tiket Habis", "Stok tiket tidak tersedia.");
      return;
    }
    if (quantity < 1 || quantity > stock) {
      Alert.alert("Jumlah Tidak Valid", "Jumlah tiket melebihi stok.");
      return;
    }
    if (isNumbered && selectedSeats.length !== quantity) {
      Alert.alert("Pilih Kursi", `Silakan pilih ${quantity} kursi terlebih dahulu.`);
      return;
    }

    const eventId = event?.id ?? event?.event_id;

    if (!eventId || !selected?.id) {
      Alert.alert("Kesalahan", "Data event atau kategori tidak valid.");
      return;
    }

    router.push({
      pathname: "/checkout",
      params: {
        eventId: String(eventId),
        categoryId: String(selected.id),
        quantity: String(quantity),
        seatIds: selectedSeats.join(","),
      },
    });
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={BLUE.royal} />
        <Text style={styles.muted}>Memuat detail event...</Text>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.center}>
        <View style={styles.emptyIcon}>
          <Ionicons name="calendar-outline" size={42} color={BLUE.silver} />
        </View>
        <Text style={styles.emptyTitle}>Event tidak ditemukan</Text>
        <Text style={styles.emptyDescription}>
          {errorMessage || "Event mungkin sudah tidak tersedia."}
        </Text>
        <Pressable style={styles.retryButton} onPress={() => loadData()}>
          <Ionicons name="refresh" size={18} color={BLUE.white} />
          <Text style={styles.retryText}>Coba Lagi</Text>
        </Pressable>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.link}>Kembali</Text>
        </Pressable>
      </View>
    );
  }

  const poster = getImageUrl(event.poster || event.image || event.event_poster);
  const eventName = event.event_name || event.name || "Event Tanpa Nama";
  const venue = event.venue_name || event.location || "Lokasi belum tersedia";
  const city = event.city || null;
  const description = event.description || "";
  const eventDate = event.event_date || event.date;
  const eventTime = event.event_time || event.time;
  const artistName = event.artist_name || event.artist?.artist_name;
  const categoryName = event.category_name;
  const saleStart = event.ticket_sale_start;
  const saleEnd = event.ticket_sale_end;
  const eventStatus = event.status;
  const sc = statusColor(eventStatus);

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadData(true)} colors={[BLUE.royal]} />}
      >
        <Pressable style={styles.back} onPress={() => router.back()}>
          <View style={styles.backIconWrapper}>
            <Ionicons name="arrow-back" size={20} color={BLUE.midnight} />
          </View>
          <Text style={styles.backText}>Detail Event</Text>
        </Pressable>

        <View style={styles.posterContainer}>
          {poster ? (
            <Image source={{ uri: poster }} style={styles.poster} resizeMode="cover" />
          ) : (
            <View style={[styles.poster, styles.posterEmpty]}>
              <Ionicons name="musical-notes" size={48} color={BLUE.silver} />
              <Text style={styles.muted}>Poster tidak tersedia</Text>
            </View>
          )}
          <LinearGradient colors={["transparent", "rgba(15,23,42,0.85)"]} style={styles.posterGradient} />
          {eventStatus && (
            <View style={[styles.statusBadge, { backgroundColor: sc.bg }]}>
              <Text style={[styles.statusText, { color: sc.fg }]}>{statusLabel(eventStatus)}</Text>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>{eventName}</Text>

          {categoryName && (
            <View style={styles.chipRow}>
              <View style={styles.chip}>
                <Ionicons name="pricetag" size={12} color={BLUE.royal} />
                <Text style={styles.chipText}>{categoryName}</Text>
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="calendar" size={18} color={BLUE.royal} />
            </View>
            <Text style={styles.info}>{formatDate(eventDate)}{eventTime ? ` • ${eventTime}` : ""}</Text>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="location" size={18} color={BLUE.royal} />
            </View>
            <Text style={styles.info}>{venue}{city ? `, ${city}` : ""}</Text>
          </View>

          {artistName && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrapper}>
                <Ionicons name="musical-notes" size={18} color={BLUE.royal} />
              </View>
              <Text style={styles.info}>{artistName}</Text>
            </View>
          )}

          {(saleStart || saleEnd) && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrapper}>
                <Ionicons name="time" size={18} color={BLUE.royal} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.infoLabel}>Penjualan Tiket</Text>
                <Text style={styles.info}>{formatDateTime(saleStart)} → {formatDateTime(saleEnd)}</Text>
              </View>
            </View>
          )}
        </View>

        {description ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Tentang Event</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.seatMapHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Denah Lokasi</Text>
              <Text style={styles.muted}>Lihat tata letak area dan posisi kursi.</Text>
            </View>
            <Ionicons name="map" size={24} color={BLUE.royal} />
          </View>

          {seatMap ? (
            <View style={styles.seatMapImageContainer}>
              <Image source={{ uri: seatMap }} style={styles.seatMapImage} resizeMode="contain" />
            </View>
          ) : (
            <View style={styles.emptyMap}>
              <Ionicons name="image" size={40} color={BLUE.silver} />
              <Text style={styles.emptyCardTitle}>Denah Belum Tersedia</Text>
              <Text style={styles.muted}>Organizer belum mengunggah gambar denah.</Text>
            </View>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pilih Kategori Tiket</Text>
          <Text style={styles.categoryCount}>{categories.length} Kategori</Text>
        </View>

        {categories.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="ticket" size={36} color={BLUE.silver} />
            <Text style={styles.emptyCardTitle}>Tiket Belum Tersedia</Text>
            <Text style={styles.muted}>Belum ada kategori tiket untuk event ini.</Text>
          </View>
        ) : (
          categories.map((item) => {
            const itemStock = getStock(item);
            const active = String(selected?.id) === String(item.id);
            const soldOut = itemStock <= 0;
            const quota = Number(item.quota) || 0;

            const itemSections = sections.filter((section) => String(section.ticket_category_id) === String(item.id));
            const numbered = itemSections.some((section) => String(section.seat_mode).toUpperCase() === "NUMBERED");

            return (
              <Pressable
                key={String(item.id)}
                disabled={soldOut}
                onPress={() => handleSelectCategory(item)}
                style={[styles.category, active && styles.categoryActive, soldOut && styles.soldOut]}
              >
                <View style={styles.categoryTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.categoryName, active && { color: BLUE.royalDark }]}>
                      {item.category_name || item.name || "Kategori Tiket"}
                    </Text>
                    <Text style={styles.muted}>
                      {soldOut ? "Tiket habis" : `${itemStock} tiket tersedia${quota ? ` dari ${quota}` : ""}`}
                    </Text>
                  </View>
                  <View style={[styles.radioCircle, active && styles.radioCircleActive]}>
                    {active && <View style={styles.radioInner} />}
                  </View>
                </View>

                <View style={styles.categoryFooter}>
                  <Text style={[styles.price, active && { color: BLUE.royal }]}>{rupiah(item.price)}</Text>
                  <View style={styles.badgeRow}>
                    {numbered && (
                      <View style={styles.numberedBadge}>
                        <Text style={styles.numberedText}>NUMBERED</Text>
                      </View>
                    )}
                    {soldOut && (
                      <View style={styles.soldOutBadge}>
                        <Text style={styles.soldOutText}>SOLD OUT</Text>
                      </View>
                    )}
                  </View>
                </View>
              </Pressable>
            );
          })
        )}

        {selected && isNumbered ? (
          <View style={styles.card}>
            <View style={styles.seatMapHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Pemilihan Kursi</Text>
                <Text style={styles.muted}>{selected.category_name || selected.name}</Text>
              </View>
              <View style={styles.numberedBadge}>
                <Text style={styles.numberedText}>NUMBERED</Text>
              </View>
            </View>

            <View style={styles.stageContainer}>
              <LinearGradient colors={[BLUE.midnight, BLUE.royal]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.stage}>
                <Ionicons name="musical-notes" size={16} color={BLUE.white} />
                <Text style={styles.stageText}>STAGE / PANGGUNG</Text>
              </LinearGradient>
            </View>

            <View style={styles.legendContainer}>
              <View style={styles.legendItem}>
                <View style={[styles.legendBox, styles.legendAvailable]} />
                <Text style={styles.legendText}>Tersedia</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendBox, styles.legendSelected]} />
                <Text style={styles.legendText}>Dipilih</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendBox, styles.legendBooked]} />
                <Text style={styles.legendText}>Terpesan</Text>
              </View>
            </View>

            <View style={styles.seatSummary}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{seatSummary.available}</Text>
                <Text style={styles.summaryLabel}>Tersedia</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{seatSummary.booked}</Text>
                <Text style={styles.summaryLabel}>Terpesan</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryNumber}>{selectedSeats.length}/{quantity}</Text>
                <Text style={styles.summaryLabel}>Dipilih</Text>
              </View>
            </View>

            {selectedSections.map((section) => {
              const sectionSeats = availableSeatsForSelected.filter((seat) => String(seat.section_id) === String(section.id));

              return (
                <View key={String(section.id)} style={styles.sectionSeatContainer}>
                  <View style={styles.sectionSeatHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionSeatName}>{section.section_name}</Text>
                      <Text style={styles.muted}>{section.section_code}</Text>
                    </View>
                    <Text style={styles.categoryCount}>{sectionSeats.length} Kursi</Text>
                  </View>

                  <View style={styles.seatGrid}>
                    {sectionSeats.map((seat) => {
                      const seatId = String(seat.id);
                      const isSelected = selectedSeats.some((id) => String(id) === seatId);
                      const seatStatus = getSeatStatus(seat);
                      const isBooked = seatStatus === "booked";
                      const isUnavailable = seatStatus === "unavailable";

                      return (
                        <Pressable
                          key={seatId}
                          disabled={isBooked || isUnavailable}
                          onPress={() => toggleSeat(seat)}
                          style={[
                            styles.seatBox,
                            isBooked && styles.seatBooked,
                            isUnavailable && styles.seatUnavailable,
                            isSelected && styles.seatSelected,
                          ]}
                        >
                          <Text style={[styles.seatText, isSelected && styles.seatTextSelected, (isBooked || isUnavailable) && styles.seatTextBooked]}>
                            {getSeatLabel(seat)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {sectionSeats.length === 0 && (
                    <Text style={styles.muted}>Belum ada kursi pada section ini.</Text>
                  )}
                </View>
              );
            })}

            {selectedSections.length === 0 && (
              <View style={styles.emptySeats}>
                <Ionicons name="grid" size={35} color={BLUE.silver} />
                <Text style={styles.emptyCardTitle}>Section Belum Tersedia</Text>
                <Text style={styles.muted}>Belum ada section untuk kategori tiket ini.</Text>
              </View>
            )}

            <Text style={styles.selectedSeatText}>
              Kursi terpilih:{" "}
              <Text style={{ color: BLUE.royal, fontWeight: "800" }}>
                {selectedSeats.length > 0
                  ? availableSeatsForSelected
                      .filter((seat) => selectedSeats.some((id) => String(id) === String(seat.id)))
                      .map(getSeatLabel)
                      .join(", ")
                  : "Belum ada"}
              </Text>
            </Text>
          </View>
        ) : null}

        {selected && stock > 0 ? (
          <View style={styles.card}>
            <View style={styles.quantityRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.categoryName}>Jumlah Tiket</Text>
                <Text style={styles.muted}>Maksimal {stock} tiket</Text>
              </View>

              <View style={styles.quantityControl}>
                <Pressable style={[styles.quantityButton, quantity <= 1 && styles.quantityDisabled]} onPress={() => changeQuantity(-1)} disabled={quantity <= 1}>
                  <Ionicons name="remove" size={20} color={BLUE.midnight} />
                </Pressable>
                <Text style={styles.quantity}>{quantity}</Text>
                <Pressable style={[styles.quantityButton, quantity >= stock && styles.quantityDisabled]} onPress={() => changeQuantity(1)} disabled={quantity >= stock}>
                  <Ionicons name="add" size={20} color={BLUE.midnight} />
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

        {isSoldOut ? (
          <View style={styles.emptyCard}>
            <Ionicons name="alert-circle" size={28} color={BLUE.danger} />
            <Text style={styles.emptyCardTitle}>Semua Tiket Habis</Text>
            <Text style={styles.muted}>Silakan pilih event lainnya.</Text>
          </View>
        ) : null}

        <View style={{ height: 120 }} />
      </ScrollView>

      <View style={styles.bottom}>
        <View style={styles.totalContainer}>
          <Text style={styles.totalLabel}>Total Pembayaran</Text>
          <Text style={styles.total}>{rupiah(total)}</Text>
          <Text style={styles.totalDetail}>
            {quantity} × {rupiah(price)} + biaya layanan {rupiah(SERVICE_FEE)}
          </Text>
        </View>

        <Pressable
          style={[styles.primaryButton, (!selected || stock <= 0 || (isNumbered && selectedSeats.length !== quantity)) && styles.disabled]}
          disabled={!selected || stock <= 0 || (isNumbered && selectedSeats.length !== quantity)}
          onPress={handleContinue}
        >
          <Text style={styles.primaryButtonText}>Lanjutkan</Text>
          <Ionicons name="arrow-forward" size={18} color={BLUE.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BLUE.bg },
  content: { padding: 20, paddingTop: 10, paddingBottom: 30 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: BLUE.bg, padding: 25 },
  
  back: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  backIconWrapper: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: BLUE.surface,
    justifyContent: "center", alignItems: "center",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2,
    borderWidth: 1, borderColor: BLUE.silverLight,
  },
  backText: { color: BLUE.midnight, fontSize: 17, fontWeight: "800" },
  
  posterContainer: {
    position: "relative", marginBottom: 16, borderRadius: 24, overflow: "hidden",
    shadowColor: "#000", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.15, shadowRadius: 15, elevation: 8,
  },
  poster: { width: "100%", height: 260, backgroundColor: BLUE.silverLight },
  posterGradient: { position: "absolute", left: 0, right: 0, bottom: 0, height: 120 },
  posterEmpty: { justifyContent: "center", alignItems: "center" },
  statusBadge: { position: "absolute", top: 16, left: 16, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: "900", letterSpacing: 0.5 },
  
  card: {
    backgroundColor: BLUE.surface, padding: 20, borderRadius: 24, marginBottom: 16,
    shadowColor: BLUE.midnight, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.04, shadowRadius: 10, elevation: 3,
    borderWidth: 1, borderColor: BLUE.silverLight,
  },
  title: { fontSize: 24, fontWeight: "900", color: BLUE.midnight, marginBottom: 12, letterSpacing: -0.5, lineHeight: 32 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: BLUE.royalLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  chipText: { color: BLUE.royalDark, fontSize: 12, fontWeight: "800" },
  
  infoRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  infoIconWrapper: { width: 36, height: 36, borderRadius: 12, backgroundColor: BLUE.ice, justifyContent: "center", alignItems: "center" },
  info: { flex: 1, color: BLUE.text, fontSize: 13, fontWeight: "600", lineHeight: 20 },
  infoLabel: { color: BLUE.silver, fontSize: 11, fontWeight: "700", marginBottom: 2 },
  
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, marginTop: 8 },
  sectionTitle: { fontSize: 18, color: BLUE.midnight, fontWeight: "900", letterSpacing: -0.3 },
  categoryCount: { fontSize: 12, color: BLUE.silver, fontWeight: "700" },
  description: { color: BLUE.text, lineHeight: 24, fontSize: 14, marginTop: 10 },
  
  category: {
    backgroundColor: BLUE.surface, padding: 18, borderRadius: 20, borderWidth: 1.5, borderColor: BLUE.silverLight, marginBottom: 12,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 2,
  },
  categoryActive: { borderColor: BLUE.royal, backgroundColor: BLUE.royalLight, shadowColor: BLUE.royal, shadowOpacity: 0.15, elevation: 4 },
  categoryTop: { flexDirection: "row", alignItems: "center" },
  categoryName: { fontSize: 16, color: BLUE.midnight, fontWeight: "900", marginBottom: 4 },
  categoryFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 16 },
  price: { color: BLUE.royalDark, fontSize: 18, fontWeight: "900" },
  
  radioCircle: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: BLUE.silverLight, justifyContent: "center", alignItems: "center", backgroundColor: BLUE.surface },
  radioCircleActive: { borderColor: BLUE.royal },
  radioInner: { width: 12, height: 12, borderRadius: 6, backgroundColor: BLUE.royal },
  
  badgeRow: { flexDirection: "row", gap: 8 },
  soldOut: { opacity: 0.6, backgroundColor: BLUE.bg },
  soldOutBadge: { backgroundColor: "#FEF2F2", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  soldOutText: { color: BLUE.danger, fontSize: 10, fontWeight: "900" },
  numberedBadge: { backgroundColor: BLUE.royalLight, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  numberedText: { color: BLUE.royal, fontSize: 10, fontWeight: "900" },
  
  seatMapHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 16 },
  seatMapImageContainer: { backgroundColor: BLUE.bg, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: BLUE.silverLight },
  seatMapImage: { width: "100%", height: 200 },
  emptyMap: {
    alignItems: "center", justifyContent: "center", padding: 30,
    backgroundColor: BLUE.bg, borderRadius: 16, borderWidth: 1, borderColor: BLUE.silverLight, borderStyle: "dashed",
  },
  
  stageContainer: { alignItems: "center", marginBottom: 20 },
  stage: {
    width: "80%", paddingVertical: 14, borderRadius: 16, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 10,
    shadowColor: BLUE.royal, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 10, elevation: 6,
  },
  stageText: { color: BLUE.white, fontSize: 13, fontWeight: "900", letterSpacing: 2 },
  
  legendContainer: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", gap: 16, marginBottom: 20 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  legendBox: { width: 14, height: 14, borderRadius: 4 },
  legendAvailable: { backgroundColor: BLUE.surface, borderWidth: 1.5, borderColor: BLUE.silverLight },
  legendSelected: { backgroundColor: BLUE.royal },
  legendBooked: { backgroundColor: BLUE.silver },
  legendText: { fontSize: 11, color: BLUE.text, fontWeight: "700" },
  
  seatSummary: {
    flexDirection: "row", justifyContent: "space-around", alignItems: "center",
    backgroundColor: BLUE.ice, borderRadius: 16, paddingVertical: 16, marginBottom: 20,
    borderWidth: 1, borderColor: BLUE.royalSoft,
  },
  summaryItem: { alignItems: "center", flex: 1 },
  summaryNumber: { color: BLUE.midnight, fontSize: 18, fontWeight: "900" },
  summaryLabel: { color: BLUE.silver, fontSize: 11, fontWeight: "600", marginTop: 4 },
  summaryDivider: { height: 30, width: 1, backgroundColor: BLUE.silverLight },
  
  sectionSeatContainer: { marginBottom: 20, padding: 16, backgroundColor: BLUE.bg, borderRadius: 16, borderWidth: 1, borderColor: BLUE.silverLight },
  sectionSeatHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  sectionSeatName: { fontSize: 15, color: BLUE.midnight, fontWeight: "900" },
  
  seatGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10, width: "100%" },
  seatBox: {
    width: Math.min(48, (width - 100) / 5), aspectRatio: 1, borderRadius: 10,
    backgroundColor: BLUE.surface, justifyContent: "center", alignItems: "center",
    borderWidth: 1.5, borderColor: BLUE.silverLight,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 2, elevation: 1,
  },
  seatSelected: { backgroundColor: BLUE.royal, borderColor: BLUE.royal, shadowColor: BLUE.royal, shadowOpacity: 0.3, elevation: 4 },
  seatBooked: { backgroundColor: BLUE.silverLight, borderColor: BLUE.silverLight, opacity: 0.7 },
  seatUnavailable: { backgroundColor: BLUE.bg, borderColor: BLUE.silverLight, opacity: 0.5 },
  seatText: { fontSize: 10, fontWeight: "800", color: BLUE.text },
  seatTextSelected: { color: BLUE.white },
  seatTextBooked: { color: BLUE.silver },
  
  selectedSeatText: { color: BLUE.text, fontSize: 13, fontWeight: "600", marginTop: 16, lineHeight: 20 },
  emptySeats: {
    alignItems: "center", padding: 25, backgroundColor: BLUE.bg,
    borderRadius: 16, borderWidth: 1, borderColor: BLUE.silverLight, borderStyle: "dashed",
  },
  
  quantityRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  quantityControl: { flexDirection: "row", alignItems: "center", gap: 16 },
  quantityButton: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: BLUE.royalLight,
    justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: BLUE.royalSoft,
  },
  quantityDisabled: { opacity: 0.4 },
  quantity: { color: BLUE.midnight, fontSize: 20, fontWeight: "900", minWidth: 28, textAlign: "center" },
  
  bottom: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    backgroundColor: BLUE.midnight, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 30,
    flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 16,
    shadowColor: "#000", shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.2, shadowRadius: 15, elevation: 20,
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
  },
  totalContainer: { flex: 1 },
  totalLabel: { color: BLUE.silver, fontSize: 12, fontWeight: "600" },
  total: { color: BLUE.white, fontSize: 22, fontWeight: "900", marginTop: 4, letterSpacing: -0.5 },
  totalDetail: { color: "#64748B", fontSize: 11, marginTop: 4, fontWeight: "500" },
  
  primaryButton: {
    backgroundColor: BLUE.royal, borderRadius: 16, paddingHorizontal: 24, paddingVertical: 16,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
    shadowColor: BLUE.royal, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.4, shadowRadius: 10, elevation: 8,
  },
  primaryButtonText: { color: BLUE.white, fontWeight: "900", fontSize: 15, letterSpacing: 0.5 },
  disabled: { opacity: 0.5, shadowOpacity: 0, elevation: 0 },
  
  emptyCard: {
    backgroundColor: BLUE.surface, borderRadius: 24, padding: 30, alignItems: "center", marginBottom: 16,
    borderWidth: 1, borderColor: BLUE.silverLight,
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.03, shadowRadius: 8, elevation: 2,
  },
  emptyCardTitle: { fontSize: 16, fontWeight: "900", color: BLUE.midnight, marginTop: 12, textAlign: "center" },
  emptyDescription: { color: BLUE.silver, fontSize: 13, textAlign: "center", lineHeight: 20, marginTop: 8 },
  emptyIcon: { width: 85, height: 85, borderRadius: 25, backgroundColor: BLUE.royalLight, justifyContent: "center", alignItems: "center", marginBottom: 18 },
  emptyTitle: { fontSize: 20, color: BLUE.midnight, fontWeight: "900", textAlign: "center" },
  retryButton: {
    marginTop: 24, backgroundColor: BLUE.royal, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 14,
    flexDirection: "row", alignItems: "center", gap: 10,
    shadowColor: BLUE.royal, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4,
  },
  retryText: { color: BLUE.white, fontWeight: "800", fontSize: 14 },
  backButton: { marginTop: 16, padding: 10 },
  link: { color: BLUE.royal, fontWeight: "800", fontSize: 14 },
  muted: { color: BLUE.silver, fontSize: 12, marginTop: 4, lineHeight: 18 },
});