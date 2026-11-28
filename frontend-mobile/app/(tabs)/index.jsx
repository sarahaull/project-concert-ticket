import { useCallback, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  StatusBar,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import api from "../../src/services/api";
import { getSavedUser, logoutCustomer } from "../../src/services/auth.service";

const { width } = Dimensions.get("window");

const API_BASE_URL = String(process.env.EXPO_PUBLIC_API_URL || "").replace(/\/+$/, "");
const API_HOST = API_BASE_URL.replace(/\/api$/i, "");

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
};

const EMPTY_STATS = { total: 0, active: 0, expired: 0, totalSpent: 0 };

const getImageUrl = (path) => {
  if (!path) return null;
  const value = String(path).trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const cleanPath = value.replace(/^\/?api(?=\/)/i, "");
  if (!API_HOST) return cleanPath;
  return `${API_HOST}/${cleanPath.replace(/^\/+/, "")}`;
};

const getResponseData = (response) => response?.data || {};
const getArray = (data, key) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.[key])) return data[key];
  return [];
};

const isPaid = (status) => ["paid", "success", "settlement", "completed"].includes(String(status || "").trim().toLowerCase());

const formatDate = (value) => {
  if (!value) return "Tanggal belum tersedia";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
};

const getDateParts = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: String(date.getDate()),
    month: date.toLocaleDateString("id-ID", { month: "short" }).toUpperCase(),
  };
};

const formatRupiah = (value) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));

const getEventName = (event) => event?.event_name || event?.name || "Event";
const getEventDate = (event) => event?.event_date || event?.date || null;
const getEventPoster = (event) => event?.poster || event?.image || event?.event_poster || null;
const getTicketQuantity = (ticket) => Math.max(0, Number(ticket?.quantity || 1));

const getUniqueOrders = (orders) => {
  const unique = new Map();
  orders.forEach((order) => {
    const id = order?.id ?? order?.order_code;
    if (id !== undefined && id !== null) {
      if (!unique.has(String(id))) unique.set(String(id), order);
    }
  });
  return Array.from(unique.values());
};

const calculateStats = (tickets, orders) => {
  const now = new Date();
  let total = 0, active = 0, expired = 0;
  tickets.forEach((ticket) => {
    const quantity = getTicketQuantity(ticket);
    total += quantity;
    const paid = isPaid(ticket.payment_status);
    const eventDate = ticket.event_date ? new Date(ticket.event_date) : null;
    const hasValidDate = eventDate && !Number.isNaN(eventDate.getTime());
    if (paid && (!hasValidDate || eventDate >= now)) active += quantity;
    else if (paid && hasValidDate && eventDate < now) expired += quantity;
  });
  const totalSpent = getUniqueOrders(orders).reduce((sum, order) => {
    if (!isPaid(order.payment_status)) return sum;
    return sum + Number(order.total_price || 0);
  }, 0);
  return { total, active, expired, totalSpent };
};

function Float({ amplitude = 6, duration = 3000, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={[style, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -amplitude] }) }] }]}>
      {children}
    </Animated.View>
  );
}

function Pulse({ style, minScale = 0.95, maxScale = 1.05, duration = 2500, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return (
    <Animated.View style={[style, { transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [minScale, maxScale] }) }], opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }]}>
      {children}
    </Animated.View>
  );
}

function Reveal({ delay = 0, distance = 30, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 800, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

function PressableScale({ onPress, style, children, scaleTo = 0.96 }) {
  const scale = useRef(new Animated.Value(1)).current;
  const animateTo = (toValue) => Animated.spring(scale, { toValue, friction: 6, tension: 160, useNativeDriver: true }).start();
  return (
    <Pressable onPress={onPress} onPressIn={() => animateTo(scaleTo)} onPressOut={() => animateTo(1)}>
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

function RemoteImage({ path, style, fallbackStyle, icon = "image-outline", iconColor = BLUE.royal, iconSize = 30 }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = getImageUrl(path);
  if (!imageUrl || failed) {
    return (
      <View style={[styles.imageFallback, style, fallbackStyle]}>
        <Ionicons name={icon} size={iconSize} color={iconColor} />
      </View>
    );
  }
  return <Image source={{ uri: imageUrl }} style={style} resizeMode="cover" onError={() => setFailed(true)} />;
}

function SectionHeading({ eyebrow, title, onSeeAll, icon }) {
  return (
    <View style={styles.sectionHeading}>
      <View style={{ flex: 1 }}>
        <Text style={styles.sectionEyebrow}>{eyebrow}</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {onSeeAll ? (
        <PressableScale onPress={onSeeAll} style={styles.seeAllButton}>
          <Text style={styles.seeAllText}>Semua</Text>
          <Ionicons name="arrow-forward" size={13} color={BLUE.royal} />
        </PressableScale>
      ) : null}
      {icon ? (
        <View style={styles.sectionIcon}>
          <Ionicons name={icon} size={18} color={BLUE.royal} />
        </View>
      ) : null}
    </View>
  );
}

function EventTicket({ event }) {
  const parts = getDateParts(getEventDate(event));
  return (
    <PressableScale onPress={() => router.push(`/events/${event.id}`)} style={styles.eventCard}>
      <View style={styles.eventImageArea}>
        <RemoteImage path={getEventPoster(event)} style={styles.eventImage} fallbackStyle={styles.eventImageFallback} icon="musical-notes" iconColor="#FFFFFF" iconSize={38} />
        <LinearGradient colors={["rgba(15,23,42,0.1)", "rgba(15,23,42,0.85)"]} style={styles.eventImageOverlay} />
        
        <View style={styles.eventTopRow}>
          <View style={styles.eventCategoryBadge}>
            <Ionicons name="pricetag" size={10} color={BLUE.royal} />
            <Text style={styles.eventCategoryText}>{event.category_name || "EVENT"}</Text>
          </View>
        </View>

        <View style={styles.eventImageContent}>
          <Text style={styles.eventName} numberOfLines={2}>{getEventName(event)}</Text>
          <View style={styles.eventDateMeta}>
            <Ionicons name="calendar-outline" size={13} color={BLUE.royalSoft} />
            <Text style={styles.eventDateMetaText}>{formatDate(getEventDate(event))}</Text>
          </View>
        </View>
      </View>

      <View style={styles.eventPerforation}>
        <View style={styles.eventNotchLeft} />
        <View style={styles.eventDashedLine} />
        <View style={styles.eventNotchRight} />
      </View>

      <View style={styles.eventInformation}>
        {parts ? (
          <View style={styles.dateBlock}>
            <Text style={styles.dateDay}>{parts.day}</Text>
            <Text style={styles.dateMonth}>{parts.month}</Text>
          </View>
        ) : (
          <View style={styles.dateBlock}>
            <Ionicons name="calendar-outline" size={19} color={BLUE.royal} />
          </View>
        )}
        <View style={styles.eventVenue}>
          <Text style={styles.venueLabel}>VENUE</Text>
          <Text style={styles.venueName} numberOfLines={1}>{event.venue_name || "Lokasi belum tersedia"}</Text>
        </View>
        <LinearGradient colors={[BLUE.royal, BLUE.royalDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.ticketExplore}>
          <Text style={styles.ticketExploreText}>Pesan</Text>
          <Ionicons name="arrow-forward" size={13} color={BLUE.white} />
        </LinearGradient>
      </View>
    </PressableScale>
  );
}

function AutoSlideBanner({ banners }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollViewRef = useRef(null);
  const autoSlideTimer = useRef(null);

  const bannerWidth = width * 0.85;
  const bannerSpacing = 14;
  const snapToInterval = bannerWidth + bannerSpacing;

  useEffect(() => {
    if (banners.length <= 1) return;

    autoSlideTimer.current = setInterval(() => {
      setActiveIndex((prevIndex) => {
        const nextIndex = (prevIndex + 1) % banners.length;
        
        scrollViewRef.current?.scrollTo({
          x: nextIndex * snapToInterval,
          animated: true,
        });

        return nextIndex;
      });
    }, 4000);

    return () => {
      if (autoSlideTimer.current) clearInterval(autoSlideTimer.current);
    };
  }, [banners.length, snapToInterval]);

  const handleScroll = (event) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const newIndex = Math.round(offsetX / snapToInterval);
    
    if (newIndex !== activeIndex && newIndex >= 0 && newIndex < banners.length) {
      setActiveIndex(newIndex);
    }
  };

  if (banners.length === 0) return null;

  return (
    <View style={styles.bannerSection}>
      <View style={styles.sectionHorizontalPadding}>
        <Reveal delay={200}>
          <SectionHeading eyebrow="HIGHLIGHTS" title="Informasi Terbaru" />
        </Reveal>
      </View>
      
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapToInterval}
        decelerationRate="fast"
        contentContainerStyle={styles.bannerScroll}
        onMomentumScrollEnd={handleScroll}
        onScrollBeginDrag={() => {
          if (autoSlideTimer.current) clearInterval(autoSlideTimer.current);
        }}
        onScrollEndDrag={() => {
          autoSlideTimer.current = setInterval(() => {
            setActiveIndex((prevIndex) => {
              const nextIndex = (prevIndex + 1) % banners.length;
              scrollViewRef.current?.scrollTo({
                x: nextIndex * snapToInterval,
                animated: true,
              });
              return nextIndex;
            });
          }, 4000);
        }}
      >
        {banners.map((banner, index) => (
          <Reveal key={banner.id} delay={300 + index * 100}>
            <PressableScale
              style={[styles.bannerCard, { width: bannerWidth, marginRight: bannerSpacing }]}
              onPress={() => {
                if (banner.button_link) {
                  router.push(banner.button_link);
                }
              }}
            >
              <RemoteImage
                path={banner.image}
                style={styles.bannerImage}
                fallbackStyle={styles.bannerImageFallback}
                icon="image-outline"
                iconColor={BLUE.silver}
                iconSize={40}
              />
              <LinearGradient
                colors={["rgba(15,23,42,0.1)", "rgba(15,23,42,0.85)", "rgba(15,23,42,0.95)"]}
                locations={[0, 0.6, 1]}
                style={styles.bannerOverlay}
              >
                <View style={styles.bannerBadge}>
                  <View style={styles.bannerBadgeDot} />
                  <Text style={styles.bannerBadgeText}>TICKETVERSE</Text>
                </View>
                <Text style={styles.bannerTitle} numberOfLines={2}>{banner.title}</Text>
                {banner.subtitle && (
                  <Text style={styles.bannerSubtitle} numberOfLines={2}>{banner.subtitle}</Text>
                )}
                {banner.button_text && (
                  <View style={styles.bannerButton}>
                    <Text style={styles.bannerButtonText}>{banner.button_text}</Text>
                    <Ionicons name="arrow-forward" size={12} color={BLUE.white} />
                  </View>
                )}
              </LinearGradient>
            </PressableScale>
          </Reveal>
        ))}
      </ScrollView>

      {banners.length > 1 && (
        <View style={styles.paginationContainer}>
          {banners.map((_, index) => (
            <View
              key={index}
              style={[
                styles.paginationDot,
                activeIndex === index && styles.paginationDotActive,
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export default function CustomerDashboard() {
  const [user, setUser] = useState(null);
  const [banners, setBanners] = useState([]);
  const [events, setEvents] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [avatarImageFailed, setAvatarImageFailed] = useState(false);

  useEffect(() => {
    setAvatarImageFailed(false);
  }, [user?.photo]);

  const scrollY = useRef(new Animated.Value(0)).current;

  const loadDashboard = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const savedUser = await getSavedUser();
      setUser(savedUser || null);

      const results = await Promise.allSettled([
        api.get("/banners/home"),
        api.get("/events"),
        api.get("/tickets"),
        api.get("/orders"),
        api.get("/users/profile"),
      ]);

      const [bannerResult, eventResult, ticketResult, orderResult, profileResult] = results;
      let loadedTickets = tickets, loadedOrders = orders;

      if (bannerResult.status === "fulfilled") {
        const data = getResponseData(bannerResult.value);
        setBanners(
          getArray(data, "banners")
            .filter((b) => b.is_active === undefined || b.is_active === true || Number(b.is_active) === 1)
            .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0))
        );
      }
      if (eventResult.status === "fulfilled") {
        const data = getResponseData(eventResult.value);
        setEvents(getArray(data, "events"));
      }
      if (ticketResult.status === "fulfilled") {
        const data = getResponseData(ticketResult.value);
        loadedTickets = getArray(data, "tickets");
        setTickets(loadedTickets);
      }
      if (orderResult.status === "fulfilled") {
        const data = getResponseData(orderResult.value);
        loadedOrders = getArray(data, "orders");
        setOrders(loadedOrders);
      }
      if (profileResult.status === "fulfilled") {
        const data = getResponseData(profileResult.value);
        const profile = data.user || data.profile || null;
        setUser(profile || savedUser || null);
      } else setUser(savedUser || null);

      if (ticketResult.status === "fulfilled" || orderResult.status === "fulfilled") {
        setStats(calculateStats(loadedTickets, loadedOrders));
      }
    } catch (error) {
      console.error("DASHBOARD ERROR:", error);
      Alert.alert("Informasi", "Dashboard gagal memuat data.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [])
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <Pulse duration={1500}>
          <View style={styles.loadingRing}>
            <ActivityIndicator size="large" color={BLUE.royal} />
          </View>
        </Pulse>
        <Text style={styles.loadingTitle}>TICKETVERSE</Text>
        <Text style={styles.loadingText}>Menyiapkan dashboard Anda...</Text>
      </View>
    );
  }

  const displayName = user?.fullname || user?.name || user?.full_name || "Customer";

  const heroTranslateY = scrollY.interpolate({
    inputRange: [0, 200],
    outputRange: [0, 50],
    extrapolate: "clamp",
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={BLUE.midnight} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadDashboard(true)} tintColor={BLUE.royal} />}
      >
        <View style={styles.topCurvedSection}>
          <Animated.View style={[StyleSheet.absoluteFillObject, { transform: [{ translateY: heroTranslateY }] }]}>
            <LinearGradient colors={[BLUE.midnight, BLUE.royalDark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFillObject} />
          </Animated.View>

          <View style={styles.header}>
            <View style={styles.headerUser}>
              <Reveal delay={100} distance={10}>
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={12} color={BLUE.royalSoft} />
                  <Text style={styles.greeting}>Your Location</Text>
                </View>
              </Reveal>
              <Reveal delay={200} distance={15}>
                <Text style={styles.username} numberOfLines={1}>{displayName}</Text>
              </Reveal>
            </View>
            <View style={styles.headerActions}>
              <Reveal delay={300}>
                <PressableScale onPress={() => router.push("/notifications")} style={styles.headerIcon}>
                  <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
                  <View style={styles.notificationDot} />
                </PressableScale>
              </Reveal>
              <Reveal delay={400}>
                <PressableScale onPress={() => router.push("/profile")} style={styles.avatar}>
                  {user?.photo && !avatarImageFailed ? (
                    <Image source={{ uri: getImageUrl(user.photo) }} style={styles.avatarImage} resizeMode="cover" onError={() => setAvatarImageFailed(true)} />
                  ) : (
                    <LinearGradient colors={[BLUE.royal, BLUE.sky]} style={styles.avatarGradient}>
                      <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
                    </LinearGradient>
                  )}
                </PressableScale>
              </Reveal>
            </View>
          </View>

          <Reveal delay={500} distance={20}>
            <PressableScale onPress={() => router.push("/(tabs)/explore")}>
              <View style={styles.searchWrapper}>
                <Ionicons name="search" size={20} color={BLUE.silver} style={styles.searchIcon} />
                <Text style={styles.searchInputPlaceholder}>Cari event atau konser...</Text>
                <View style={styles.searchActionIcon}>
                  <Ionicons name="options-outline" size={16} color={BLUE.royal} />
                </View>
              </View>
            </PressableScale>
          </Reveal>

          <View style={styles.heroContent}>
            <Reveal delay={600}>
              <View style={styles.welcomeLabel}>
                <Pulse duration={1800} minScale={0.6} maxScale={1}>
                </Pulse>
              </View>
            </Reveal>
            <Reveal delay={700}>
              <Text style={styles.welcomeTitle}>Curated moments{"\n"}for the extraordinary.</Text>
            </Reveal>
            <Reveal delay={800}>
              <Text style={styles.welcomeDescription}>
                Akses koleksi event terbaik dengan pengalaman yang tak terlupakan.
              </Text>
            </Reveal>
            <Reveal delay={900}>
              <PressableScale onPress={() => router.push("/(tabs)/explore")} style={styles.exploreButton}>
                <Text style={styles.exploreButtonText}>Explore Events</Text>
                <View style={styles.exploreArrow}>
                  <Ionicons name="arrow-forward" size={14} color={BLUE.white} />
                </View>
              </PressableScale>
            </Reveal>
          </View>

          <Float amplitude={8} duration={4000} style={styles.heroDecorationIcon}>
            <Ionicons name="musical-notes" size={86} color="rgba(255,255,255,0.05)" />
          </Float>
        </View>

        <View style={styles.statsSection}>
          <Reveal delay={200}>
            <SectionHeading eyebrow="OVERVIEW" title="Aktivitas Tiket" icon="analytics-outline" />
          </Reveal>
          <View style={styles.statsGrid}>
            {[
              { label: "TOTAL TIKET", value: stats.total, icon: "ticket-outline", color: BLUE.royal, background: BLUE.royalLight },
              { label: "AKTIF", value: stats.active, icon: "checkmark-circle-outline", color: BLUE.royal, background: BLUE.royalLight },
              { label: "SELESAI", value: stats.expired, icon: "time-outline", color: BLUE.royal, background: BLUE.royalLight },
            ].map((item, index) => (
              <Reveal key={item.label} delay={300 + index * 100} style={{ flex: 1 }}>
                <PressableScale style={styles.statCard}>
                  <View style={[styles.statIcon, { backgroundColor: item.background }]}>
                    <Ionicons name={item.icon} size={19} color={item.color} />
                  </View>
                  <Text style={styles.statValue}>{item.value}</Text>
                  <Text style={styles.statLabel}>{item.label}</Text>
                  <View style={[styles.statAccent, { backgroundColor: item.color }]} />
                </PressableScale>
              </Reveal>
            ))}
          </View>
        </View>

        <AutoSlideBanner banners={banners} />

        <View style={styles.section}>
          <View style={styles.sectionHorizontalPadding}>
            <Reveal delay={200}>
              <SectionHeading eyebrow="CURATED" title="Event Pilihan" onSeeAll={() => router.push("/(tabs)/explore")} />
            </Reveal>
          </View>

          {events.length === 0 ? (
            <Reveal delay={300}>
              <View style={styles.emptyCard}>
                <View style={styles.emptyIcon}>
                  <Ionicons name="calendar-outline" size={28} color={BLUE.royal} />
                </View>
                <Text style={styles.emptyTitle}>Belum ada event</Text>
                <Text style={styles.emptyDescription}>Event yang telah dipublikasikan akan muncul di sini.</Text>
              </View>
            </Reveal>
          ) : (
            <View style={styles.eventList}>
              {events.slice(0, 3).map((event, index) => (
                <Reveal key={event.id} delay={300 + index * 100}>
                  <EventTicket event={event} />
                </Reveal>
              ))}
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHorizontalPadding}>
            <Reveal delay={200}>
              <SectionHeading eyebrow="FINANCIAL" title="Ringkasan Pengeluaran" />
            </Reveal>
          </View>
          <Reveal delay={300}>
            <PressableScale>
              <LinearGradient colors={[BLUE.midnight, BLUE.royalDark]} style={styles.spendingCard}>
                <View style={styles.spendingIcon}>
                  <Ionicons name="wallet-outline" size={24} color={BLUE.white} />
                </View>
                <View style={styles.spendingInfo}>
                  <Text style={styles.spendingLabel}>TOTAL PENGELUARAN</Text>
                  <Text style={styles.spendingValue}>{formatRupiah(stats.totalSpent)}</Text>
                </View>
                <View style={styles.spendingTrend}>
                  <Ionicons name="trending-up" size={19} color={BLUE.royal} />
                </View>
              </LinearGradient>
            </PressableScale>
          </Reveal>
        </View>

        <Reveal delay={300}>
          <View style={styles.footer}>
            <View style={styles.footerDivider} />
            <View style={styles.footerLogo}>
              <Ionicons name="ticket" size={15} color={BLUE.royal} />
              <Text style={styles.footerBrand}>TICKETVERSE</Text>
            </View>
            <Text style={styles.footerText}>Your Premium Event Experience</Text>
          </View>
        </Reveal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: BLUE.bg },
  scrollContent: { paddingBottom: 120 },
  loadingContainer: { flex: 1, backgroundColor: BLUE.bg, justifyContent: "center", alignItems: "center" },
  loadingRing: { width: 68, height: 68, borderRadius: 20, backgroundColor: BLUE.surface, justifyContent: "center", alignItems: "center", marginBottom: 16 },
  loadingTitle: { color: BLUE.midnight, fontSize: 16, fontWeight: "900", letterSpacing: 3 },
  loadingText: { color: BLUE.silver, fontSize: 11, marginTop: 8 },

  topCurvedSection: {
    backgroundColor: BLUE.midnight,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    paddingTop: 60,
    paddingBottom: 30,
    overflow: "hidden",
    shadowColor: BLUE.midnight,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
    zIndex: 1,
  },

  header: { paddingHorizontal: 22, paddingBottom: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", zIndex: 2 },
  headerUser: { flex: 1, minWidth: 0, marginRight: 10 },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  greeting: { color: BLUE.royalSoft, fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  username: { color: BLUE.white, fontSize: 22, fontWeight: "900", marginTop: 5 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  headerIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.1)", justifyContent: "center", alignItems: "center", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  notificationDot: { position: "absolute", width: 8, height: 8, borderRadius: 4, backgroundColor: BLUE.danger, right: 10, top: 9, borderWidth: 2, borderColor: BLUE.midnight },
  avatar: { width: 42, height: 42, borderRadius: 14, overflow: "hidden", borderWidth: 2, borderColor: "rgba(255,255,255,0.2)" },
  avatarImage: { width: "100%", height: "100%" },
  avatarGradient: { flex: 1, alignItems: "center", justifyContent: "center" },
  avatarText: { color: BLUE.white, fontSize: 17, fontWeight: "900" },

  searchWrapper: {
    marginHorizontal: 22,
    marginTop: 5,
    marginBottom: 22,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BLUE.surface,
    borderRadius: 15,
    paddingHorizontal: 16,
    height: 52,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
    zIndex: 2,
  },
  searchIcon: { marginRight: 10 },
  searchInputPlaceholder: { flex: 1, fontSize: 14, color: BLUE.silver, fontWeight: "600" },
  searchActionIcon: { width: 28, height: 28, borderRadius: 8, backgroundColor: BLUE.royalLight, alignItems: "center", justifyContent: "center" },

  heroContent: { paddingHorizontal: 22, zIndex: 2 },
  welcomeLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
  welcomeLabelDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE.sky },
  welcomeEyebrow: { color: BLUE.royalSoft, fontSize: 9, fontWeight: "900", letterSpacing: 1.7 },
  welcomeTitle: { color: BLUE.white, fontSize: 26, fontWeight: "900", lineHeight: 32, marginTop: 14, letterSpacing: -0.6 },
  welcomeDescription: { color: BLUE.silver, fontSize: 12, lineHeight: 19, marginTop: 10, maxWidth: 260 },
  exploreButton: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", backgroundColor: BLUE.white, borderRadius: 12, paddingLeft: 20, paddingRight: 8, paddingVertical: 8, marginTop: 20, gap: 10 },
  exploreButtonText: { color: BLUE.midnight, fontSize: 13, fontWeight: "900" },
  exploreArrow: { width: 26, height: 26, borderRadius: 8, backgroundColor: BLUE.royal, alignItems: "center", justifyContent: "center" },
  heroDecorationIcon: { position: "absolute", right: -10, bottom: 30, opacity: 0.8 },

  statsSection: { paddingHorizontal: 22, marginTop: 30 },
  section: { marginTop: 34 },
  sectionHorizontalPadding: { paddingHorizontal: 22 },
  sectionHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 17, minHeight: 42 },
  sectionEyebrow: { color: BLUE.royal, fontSize: 9, fontWeight: "900", letterSpacing: 1.7, marginBottom: 5 },
  sectionTitle: { color: BLUE.midnight, fontSize: 19, fontWeight: "900", letterSpacing: -0.4 },
  sectionIcon: { width: 37, height: 37, borderRadius: 12, backgroundColor: BLUE.royalLight, justifyContent: "center", alignItems: "center" },
  seeAllButton: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: BLUE.royalLight, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: BLUE.royalSoft },
  seeAllText: { color: BLUE.royal, fontSize: 10, fontWeight: "900" },

  statsGrid: { flexDirection: "row", gap: 9 },
  statCard: { width: "100%", backgroundColor: BLUE.surface, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: BLUE.silverLight, overflow: "hidden" },
  statIcon: { width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  statValue: { color: BLUE.midnight, fontSize: 24, fontWeight: "900", marginTop: 12 },
  statLabel: { color: BLUE.silver, fontSize: 8, marginTop: 5, fontWeight: "900", letterSpacing: 0.7 },
  statAccent: { position: "absolute", left: 0, right: 0, bottom: 0, height: 3 },

  bannerSection: { marginTop: 34 },
  bannerScroll: { paddingHorizontal: 22, paddingBottom: 5 },
  bannerCard: {
    height: 180,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: BLUE.midnight,
    elevation: 6,
    shadowColor: BLUE.midnight,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  bannerImage: { width: "100%", height: "100%", position: "absolute" },
  bannerImageFallback: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center", backgroundColor: BLUE.midnightLight },
  bannerOverlay: { flex: 1, justifyContent: "flex-end", padding: 20 },
  bannerBadge: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: "rgba(37,99,235,0.6)", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, marginBottom: 10 },
  bannerBadgeDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: BLUE.white },
  bannerBadgeText: { color: BLUE.white, fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  bannerTitle: { color: BLUE.white, fontSize: 19, fontWeight: "900", letterSpacing: -0.3, lineHeight: 24 },
  bannerSubtitle: { color: BLUE.silverLight, fontSize: 11, marginTop: 6, lineHeight: 16 },
  bannerButton: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", backgroundColor: BLUE.royal, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, marginTop: 12 },
  bannerButtonText: { color: BLUE.white, fontSize: 10, fontWeight: "900" },

  paginationContainer: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 6, marginTop: 14 },
  paginationDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE.silverLight },
  paginationDotActive: { width: 20, height: 6, borderRadius: 3, backgroundColor: BLUE.royal },

  eventList: { paddingHorizontal: 22, gap: 18 },
  eventCard: {
    width: "100%",
    backgroundColor: BLUE.surface,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: BLUE.royalSoft,
    elevation: 4,
    shadowColor: BLUE.royal,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  eventImageArea: {
    height: 180,
    width: "100%",
    position: "relative",
    backgroundColor: BLUE.midnightLight,
    overflow: "hidden",
  },
  eventImage: { width: "100%", height: "100%", position: "absolute" },
  eventImageFallback: { width: "100%", height: "100%", alignItems: "center", justifyContent: "center", backgroundColor: BLUE.midnightLight },
  eventImageOverlay: { ...StyleSheet.absoluteFillObject },
  eventTopRow: { position: "absolute", top: 16, left: 16, right: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  eventCategoryBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.95)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    maxWidth: "75%",
  },
  eventCategoryText: { color: BLUE.royal, fontSize: 9, fontWeight: "900", letterSpacing: 0.8 },
  eventImageContent: { position: "absolute", bottom: 20, left: 20, right: 20 },
  eventName: { color: BLUE.white, fontSize: 22, fontWeight: "900", lineHeight: 28, letterSpacing: -0.5 },
  eventDateMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  eventDateMetaText: { color: BLUE.royalSoft, fontSize: 11, fontWeight: "700" },

  eventPerforation: {
    height: 28,
    justifyContent: "center",
    position: "relative",
    paddingHorizontal: 20,
    backgroundColor: BLUE.surface,
  },
  eventDashedLine: {
    width: "100%",
    height: 1,
    borderTopWidth: 1.5,
    borderColor: BLUE.silverLight,
    borderStyle: "dashed",
  },
  eventNotchLeft: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BLUE.bg,
    borderRightWidth: 1.5,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: BLUE.royalSoft,
    left: -13,
    top: 2,
    zIndex: 10,
  },
  eventNotchRight: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: BLUE.bg,
    borderLeftWidth: 1.5,
    borderTopWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: BLUE.royalSoft,
    right: -13,
    top: 2,
    zIndex: 10,
  },

  eventInformation: {
    width: "100%",
    minHeight: 80,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    gap: 14,
    backgroundColor: BLUE.surface,
  },
  dateBlock: {
    width: 48,
    height: 52,
    borderRadius: 14,
    backgroundColor: BLUE.royalLight,
    borderWidth: 1,
    borderColor: BLUE.royalSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  dateDay: { color: BLUE.midnight, fontSize: 20, fontWeight: "900", lineHeight: 22 },
  dateMonth: { color: BLUE.royal, fontSize: 9, fontWeight: "900", marginTop: 2 },
  eventVenue: { flex: 1, minWidth: 0 },
  venueLabel: { color: BLUE.silver, fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  venueName: { color: BLUE.midnight, fontSize: 12, fontWeight: "800", marginTop: 4 },
  ticketExplore: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: BLUE.royal,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  ticketExploreText: { color: BLUE.white, fontSize: 11, fontWeight: "900" },

  emptyCard: { marginHorizontal: 22, padding: 27, backgroundColor: BLUE.surface, borderRadius: 20, alignItems: "center", borderWidth: 1, borderColor: BLUE.silverLight },
  emptyIcon: { width: 62, height: 62, borderRadius: 19, backgroundColor: BLUE.royalLight, justifyContent: "center", alignItems: "center" },
  emptyTitle: { color: BLUE.midnight, fontSize: 15, fontWeight: "900", marginTop: 14 },
  emptyDescription: { color: BLUE.silver, textAlign: "center", fontSize: 10, marginTop: 7, lineHeight: 17 },

  spendingCard: { marginHorizontal: 22, borderRadius: 20, padding: 20, flexDirection: "row", alignItems: "center", gap: 12, overflow: "hidden" },
  spendingIcon: { width: 48, height: 48, borderRadius: 14, backgroundColor: BLUE.royal, alignItems: "center", justifyContent: "center" },
  spendingInfo: { flex: 1, minWidth: 0 },
  spendingLabel: { color: BLUE.royalSoft, fontSize: 8, fontWeight: "900", letterSpacing: 1.2 },
  spendingValue: { color: BLUE.white, fontSize: 19, fontWeight: "900", marginTop: 6 },
  spendingTrend: { width: 34, height: 34, borderRadius: 10, backgroundColor: BLUE.royalDark, justifyContent: "center", alignItems: "center" },

  footer: { alignItems: "center", marginTop: 38, marginBottom: 25, paddingHorizontal: 22 },
  footerDivider: { width: 42, height: 2, backgroundColor: BLUE.royal, opacity: 0.4, marginBottom: 18 },
  footerLogo: { flexDirection: "row", alignItems: "center", gap: 7 },
  footerBrand: { color: BLUE.midnight, fontSize: 10, fontWeight: "900", letterSpacing: 2 },
  footerText: { color: BLUE.silver, fontSize: 10, marginTop: 7 },
});