
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  Pressable,
  ScrollView,
  Animated,
  Dimensions,
  Image,
  Easing,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import api from "../src/services/api";

const { width, height } = Dimensions.get("window");

const SCREEN_WIDTH = width || 375;
const SCREEN_HEIGHT = height || 812;
const IS_SMALL_DEVICE = SCREEN_WIDTH < 360;

const H_PADDING = 20;
const CARD_WIDTH = Math.min(SCREEN_WIDTH * 0.86, 348);
const HERO_TITLE_SIZE = IS_SMALL_DEVICE ? 34 : 42;
const NOTCH_SIZE = 26;

const API_BASE_URL = String(
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:5000/api"
).replace(/\/+$/, "");

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

const getImageUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_ORIGIN}/${String(path).replace(/^\/+/, "")}`;
};

const formatRupiah = (value) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const formatEventDate = (value) => {
  if (!value) return "Tanggal belum tersedia";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getEventAvailability = (event, categories = []) => {
  const remaining = categories.reduce(
    (total, item) => total + (Number(item.remaining_ticket) || 0),
    0
  );

  if (
    String(event.status || "").toLowerCase() === "sold out" ||
    (categories.length && remaining <= 0)
  ) {
    return {
      label: "Sold Out",
      color: "#F87171",
      bg: "rgba(248,113,113,0.15)",
      border: "rgba(248,113,113,0.4)",
    };
  }

  if (
    String(event.status || "").toLowerCase() === "limited" ||
    (categories.length && remaining <= 20)
  ) {
    return {
      label: "Limited",
      color: "#FBBF24",
      bg: "rgba(251,191,36,0.15)",
      border: "rgba(251,191,36,0.4)",
    };
  }

  if (String(event.status || "").toLowerCase() === "coming soon") {
    return {
      label: "Coming Soon",
      color: "#60A5FA",
      bg: "rgba(96,165,250,0.15)",
      border: "rgba(96,165,250,0.4)",
    };
  }

  return {
    label: event.status || "Available",
    color: "#34D399",
    bg: "rgba(52,211,153,0.15)",
    border: "rgba(52,211,153,0.4)",
  };
};

const PREMIUM = {
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  midnight: "#0F172A",
  midnightLight: "#1E293B",
  royal: "#2563EB",
  royalLight: "#EFF6FF",
  royalDark: "#1D4ED8",
  royalSoft: "#DBEAFE",
  silver: "#94A3B8",
  silverLight: "#E2E8F0",
  text: "#334155",
  success: "#10B981",
  white: "#FFFFFF",
  charcoal: "#334155",
  platinum: "#F1F5F9",
};

const SNOWFLAKES = Array.from({ length: 40 }).map((_, i) => ({
  id: i,
  x: Math.random() * SCREEN_WIDTH,
  size: 2 + Math.random() * 5,
  duration: 7000 + Math.random() * 7000,
  delay: Math.random() * 6000,
  drift: (Math.random() - 0.5) * 60,
  opacity: 0.25 + Math.random() * 0.65,
}));

// Cek login dari token
const isUserLoggedIn = () => {
  try {
    if (typeof window === "undefined") return false;
    return Boolean(window.localStorage.getItem("token"));
  } catch (error) {
    return false;
  }
};

function Float({ amplitude = 6, duration = 2800, style, children }) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -amplitude],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function Pulse({
  minScale = 0.7,
  maxScale = 1,
  duration = 1200,
  style,
  children,
}) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      style={[
        style,
        {
          transform: [
            {
              scale: v.interpolate({
                inputRange: [0, 1],
                outputRange: [minScale, maxScale],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function TwinkleStar({ top, left, size, delay, color }) {
  const v = useRef(new Animated.Value(0)).current;
  const safeLeft = Math.min(left, SCREEN_WIDTH - 20);

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: 1600,
          delay,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        top,
        left: safeLeft,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: v.interpolate({
          inputRange: [0, 1],
          outputRange: [0.1, 0.9],
        }),
        transform: [
          {
            scale: v.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1.4],
            }),
          },
        ],
      }}
    />
  );
}

function FadeInSlide({
  delay = 0,
  duration = 600,
  distance = 30,
  style,
  children,
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

function ScalePressable({ onPress, style, scaleTo = 0.96, children }) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (toValue) =>
    Animated.spring(scale, {
      toValue,
      friction: 8,
      tension: 200,
      useNativeDriver: true,
    }).start();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => animateTo(scaleTo)}
      onPressOut={() => animateTo(1)}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

function Snowflake({ x, size, duration, delay, drift, opacity }) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: x,
        top: -20,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: PREMIUM.white,
        opacity: v.interpolate({
          inputRange: [0, 0.1, 0.9, 1],
          outputRange: [0, opacity, opacity, 0],
        }),
        transform: [
          {
            translateY: v.interpolate({
              inputRange: [0, 1],
              outputRange: [-20, SCREEN_HEIGHT + 40],
            }),
          },
          {
            translateX: v.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [0, drift, drift * 0.5],
            }),
          },
        ],
      }}
    />
  );
}

function SnowLayer() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {SNOWFLAKES.map((s) => (
        <Snowflake key={s.id} {...s} />
      ))}
    </View>
  );
}

function EventCard({ event, ticketCategories = [], onPress, index = 0 }) {
  const posterUrl = getImageUrl(event.poster);

  const availableTickets = ticketCategories.reduce(
    (t, i) => t + (Number(i.remaining_ticket) || 0),
    0
  );

  const prices = ticketCategories
    .map((i) => Number(i.price))
    .filter((p) => Number.isFinite(p) && p >= 0);

  const lowestPrice = prices.length ? Math.min(...prices) : null;
  const availability = getEventAvailability(event, ticketCategories);

  const shine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(shine, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(shine, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <FadeInSlide delay={index * 120} distance={40}>
      <ScalePressable onPress={onPress} scaleTo={0.975}>
        <View style={styles.cardWrapper}>
          <LinearGradient
            colors={[PREMIUM.royal, PREMIUM.royalDark, PREMIUM.midnight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.cardBorderGradient}
          >
            <View style={styles.cardInner}>
              <View style={styles.cardTop}>
                {posterUrl ? (
                  <Image
                    source={{ uri: posterUrl }}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View
                    style={[
                      styles.cardImage,
                      { backgroundColor: PREMIUM.midnightLight },
                    ]}
                  />
                )}

                <LinearGradient
                  colors={[
                    "rgba(15,23,42,0.1)",
                    "rgba(15,23,42,0.65)",
                    "rgba(15,23,42,0.95)",
                  ]}
                  locations={[0, 0.55, 1]}
                  style={StyleSheet.absoluteFillObject}
                />

                <Animated.View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFillObject,
                    {
                      opacity: shine.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.1, 0.35],
                      }),
                    },
                  ]}
                >
                  <LinearGradient
                    colors={[
                      "rgba(255,255,255,0)",
                      "rgba(255,255,255,0.45)",
                      "rgba(255,255,255,0)",
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFillObject}
                  />
                </Animated.View>

                <View style={styles.cardHeader}>
                  <View style={styles.cardTypeBadge}>
                    <Ionicons name="pricetag" size={9} color="#BFDBFE" />
                    <Text style={styles.cardTypeText} numberOfLines={1}>
                      {event.category_name || "EVENT"}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.cardStatusBadge,
                      {
                        backgroundColor: availability.bg,
                        borderColor: availability.border,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: availability.color },
                      ]}
                    />
                    <Text
                      style={[
                        styles.cardStatusText,
                        { color: availability.color },
                      ]}
                    >
                      {availability.label}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardTitleArea}>
                  <View style={styles.artistRow}>
                    <View style={styles.artistAvatar}>
                      <Ionicons name="mic" size={10} color={PREMIUM.white} />
                    </View>

                    <Text style={styles.cardArtist} numberOfLines={1}>
                      {event.artist_name || "Artist"}
                    </Text>
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {event.event_name || "Untitled Event"}
                  </Text>
                </View>
              </View>

              <View style={styles.cardDivider}>
                <View style={styles.dashedLine} />
                <View style={[styles.notch, { left: -NOTCH_SIZE / 2 }]} />
                <View style={[styles.notch, { right: -NOTCH_SIZE / 2 }]} />
                <View style={styles.dividerAccentLeft} />
                <View style={styles.dividerAccentRight} />
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.infoRow}>
                  <View style={styles.infoIconBox}>
                    <Ionicons
                      name="calendar-outline"
                      size={11}
                      color={PREMIUM.royal}
                    />
                  </View>
                  <Text style={styles.infoText} numberOfLines={1}>
                    {formatEventDate(event.event_date)}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <View style={styles.infoIconBox}>
                    <Ionicons
                      name="location-outline"
                      size={11}
                      color={PREMIUM.royal}
                    />
                  </View>
                  <Text style={styles.infoText} numberOfLines={1}>
                    {[event.venue_name, event.city].filter(Boolean).join(", ") ||
                      "Lokasi belum tersedia"}
                  </Text>
                </View>

                <View style={styles.cardFooter}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.priceLabel}>MULAI DARI</Text>
                    <Text style={styles.priceValue}>
                      {lowestPrice === null ? "-" : formatRupiah(lowestPrice)}
                    </Text>

                    <View style={styles.stockRow}>
                      <Ionicons
                        name="ticket-outline"
                        size={9}
                        color={PREMIUM.success}
                      />
                      <Text style={styles.stockText}>
                        {ticketCategories.length
                          ? `${availableTickets.toLocaleString("id-ID")} tiket tersisa`
                          : "Belum ada tiket"}
                      </Text>
                    </View>
                  </View>

                  <ScalePressable onPress={onPress} scaleTo={0.93}>
                    <LinearGradient
                      colors={[PREMIUM.royal, PREMIUM.royalDark]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.btnPesanGradient}
                    >
                      <Text style={styles.btnPesanText}>Pesan</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={12}
                        color={PREMIUM.white}
                      />
                    </LinearGradient>
                  </ScalePressable>
                </View>
              </View>
            </View>
          </LinearGradient>
        </View>
      </ScalePressable>
    </FadeInSlide>
  );
}

function SectionHeader({ eyebrow, title, subtitle }) {
  return (
    <FadeInSlide delay={100} distance={20}>
      <View style={styles.sectionHeader}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.sectionTitle}>{title}</Text>
        {subtitle && (
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        )}
      </View>
    </FadeInSlide>
  );
}

function SeatBlink({ delay, color }) {
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: 800,
          delay,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <Animated.View
      style={[
        styles.seatDotBase,
        {
          backgroundColor: color,
          opacity: v.interpolate({
            inputRange: [0, 1],
            outputRange: [0.4, 1],
          }),
          transform: [
            {
              scale: v.interpolate({
                inputRange: [0, 1],
                outputRange: [0.8, 1.1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

function SeatMap() {
  const stagePulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(stagePulse, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(stagePulse, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, []);

  return (
    <FadeInSlide delay={100} distance={30}>
      <View style={styles.seatMapCard}>
        <View style={styles.stageWrapper}>
          <Animated.View
            style={[
              styles.stageGlow,
              {
                opacity: stagePulse.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.2, 0.5],
                }),
                transform: [
                  {
                    scaleX: stagePulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [1, 1.1],
                    }),
                  },
                ],
              },
            ]}
          />

          <LinearGradient
            colors={[PREMIUM.midnight, PREMIUM.royal, PREMIUM.royalDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.stage}
          >
            <Ionicons name="mic" size={14} color={PREMIUM.white} />
            <Text style={styles.stageText}>STAGE / PANGGUNG</Text>
          </LinearGradient>

          <View style={styles.stageReflection} />
        </View>

        <View style={styles.seatArea}>
          <View style={styles.zoneWrapperVip}>
            <LinearGradient
              colors={[PREMIUM.royal, PREMIUM.royalDark]}
              style={styles.zoneGradientVip}
            >
              <Text style={styles.zoneLabelVip}>VIP FRONT ROW</Text>
              <View style={styles.seatRow}>
                {Array.from({ length: 12 }).map((_, i) => (
                  <SeatBlink key={i} delay={i * 100} color={PREMIUM.white} />
                ))}
              </View>
            </LinearGradient>
          </View>

          <View style={styles.zoneWrapperFestival}>
            <LinearGradient
              colors={[PREMIUM.silver, PREMIUM.midnightLight]}
              style={styles.zoneGradientFestival}
            >
              <Text style={styles.zoneLabelFestival}>FESTIVAL</Text>
              <View style={styles.seatRow}>
                {Array.from({ length: 16 }).map((_, i) => (
                  <SeatBlink key={i} delay={i * 80} color={PREMIUM.white} />
                ))}
              </View>
            </LinearGradient>
          </View>

          <View style={styles.zoneWrapperRegular}>
            <LinearGradient
              colors={[PREMIUM.midnightLight, PREMIUM.midnight]}
              style={styles.zoneGradientRegular}
            >
              <Text style={styles.zoneLabelRegular}>REGULAR</Text>
              <View style={styles.seatRow}>
                {Array.from({ length: 20 }).map((_, i) => (
                  <SeatBlink
                    key={i}
                    delay={i * 60}
                    color={PREMIUM.royalSoft}
                  />
                ))}
              </View>
            </LinearGradient>
          </View>
        </View>

        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: PREMIUM.royal },
              ]}
            />
            <Text style={styles.legendText}>VIP</Text>
          </View>

          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: PREMIUM.silver },
              ]}
            />
            <Text style={styles.legendText}>Festival</Text>
          </View>

          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: PREMIUM.midnightLight },
              ]}
            />
            <Text style={styles.legendText}>Regular</Text>
          </View>
        </View>
      </View>
    </FadeInSlide>
  );
}

function PremiumNavbar({ insets, onLoginPress }) {
  return (
    <View style={[styles.navbarWrapper, { paddingTop: insets.top }]}>
      <View style={styles.navbar}>
        <View style={styles.brand}>
          <View style={styles.logoContainer}>
            <LinearGradient
              colors={[PREMIUM.royal, PREMIUM.royalDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGradient}
            >
              <Ionicons name="ticket" size={20} color={PREMIUM.white} />
            </LinearGradient>
          </View>

          <View style={styles.brandTextContainer}>
            <Text style={styles.brandText}>TicketVerse</Text>
            <Text style={styles.brandTagline}>PREMIUM PLATFORM</Text>
          </View>
        </View>

        <ScalePressable onPress={onLoginPress} scaleTo={0.94}>
          <View style={styles.loginNav}>
            <Text style={styles.loginNavText}>Masuk</Text>
            <Ionicons
              name="arrow-forward"
              size={14}
              color={PREMIUM.midnight}
            />
          </View>
        </ScalePressable>
      </View>
    </View>
  );
}

export default function LandingPage() {
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventTickets, setEventTickets] = useState({});
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState("");

  const insets = useSafeAreaInsets();

  const modalAnim = useRef(new Animated.Value(0)).current;
  const warningPulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (showAuthModal) {
      Animated.spring(modalAnim, {
        toValue: 1,
        friction: 9,
        tension: 80,
        useNativeDriver: true,
      }).start();

      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(warningPulse, {
            toValue: 1,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(warningPulse, {
            toValue: 0,
            duration: 1500,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );

      animation.start();

      return () => animation.stop();
    } else {
      modalAnim.setValue(0);
      warningPulse.setValue(0);
    }
  }, [showAuthModal]);

  useEffect(() => {
    let isMounted = true;

    const loadPublicEvents = async () => {
      try {
        setEventsLoading(true);
        setEventsError("");

        const response = await api.get("/events");

        const eventRows = Array.isArray(response.data?.events)
          ? response.data.events
          : [];

        if (!isMounted) return;

        setEvents(eventRows);

        const ticketResults = await Promise.all(
          eventRows.map(async (event) => {
            try {
              const res = await api.get(
                `/ticket-categories/event/${event.id}`
              );

              return [
                String(event.id),
                Array.isArray(res.data?.ticket_categories)
                  ? res.data.ticket_categories
                  : [],
              ];
            } catch (error) {
              return [String(event.id), []];
            }
          })
        );

        if (isMounted) {
          setEventTickets(Object.fromEntries(ticketResults));
        }
      } catch (error) {
        if (isMounted) {
          setEventsError(
            "Event belum dapat dimuat. Periksa koneksi backend."
          );
        }
      } finally {
        if (isMounted) {
          setEventsLoading(false);
        }
      }
    };

    loadPublicEvents();

    return () => {
      isMounted = false;
    };
  }, []);

  // Tombol pesan tiket
  const handlePesanTiket = () => {
    if (!isUserLoggedIn()) {
      setShowAuthModal(true);
      return;
    }

    router.push("/events");
  };

  // Tombol detail event
  const handleEventPress = (eventId) => {
    if (!isUserLoggedIn()) {
      setShowAuthModal(true);
      return;
    }

    router.push(`/events/${eventId}`);
  };

  // Tombol login
  const handleLogin = () => {
    setShowAuthModal(false);

    setTimeout(() => {
      router.push("/(auth)/login");
    }, 200);
  };

  // Tombol register
  const handleRegister = () => {
    setShowAuthModal(false);

    setTimeout(() => {
      router.push("/(auth)/register");
    }, 200);
  };

  const steps = [
    {
      icon: "search",
      n: "01",
      t: "Pilih Event",
      d: "Jelajahi daftar konser atau festival yang tersedia.",
    },
    {
      icon: "ticket",
      n: "02",
      t: "Pilih Kursi & Bayar",
      d: "Tentukan kategori tiket atau posisi duduk terbaikmu.",
    },
    {
      icon: "qr-code",
      n: "03",
      t: "Dapatkan E-Ticket",
      d: "E-Ticket dan barcode akan langsung dikirimkan.",
    },
  ];

  const stats = [
    { icon: "calendar", value: "120+", label: "Event Aktif" },
    { icon: "people", value: "50K+", label: "Pengguna" },
    { icon: "star", value: "4.9", label: "Rating" },
  ];

  return (
    <View style={styles.container}>
      <SnowLayer />

      <PremiumNavbar
        insets={insets}
        onLoginPress={() => router.push("/(auth)/login")}
      />

      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 76,
          paddingBottom: 60 + insets.bottom,
        }}
      >
        {/* HERO SECTION */}
        <FadeInSlide
          delay={0}
          distance={40}
          style={{ paddingHorizontal: H_PADDING }}
        >
          <View style={styles.heroOuter}>
            <Image
              source={{
                uri: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?q=80&w=1000&auto=format&fit=crop",
              }}
              style={styles.heroBackgroundImage}
              blurRadius={3}
            />

            <LinearGradient
              colors={[
                "rgba(15,23,42,0.6)",
                "rgba(15,23,42,0.95)",
                PREMIUM.royal,
              ]}
              style={StyleSheet.absoluteFillObject}
            />

            <View
              pointerEvents="none"
              style={StyleSheet.absoluteFillObject}
            >
              {SNOWFLAKES.slice(0, 15).map((s) => (
                <Snowflake
                  key={`hero-${s.id}`}
                  {...s}
                  size={s.size * 0.8}
                  duration={s.duration * 0.8}
                />
              ))}
            </View>

            <TwinkleStar
              top={30}
              left={40}
              size={3}
              delay={0}
              color="#ffffff"
            />
            <TwinkleStar
              top={90}
              left={220}
              size={4}
              delay={500}
              color="#93C5FD"
            />
            <TwinkleStar
              top={170}
              left={300}
              size={2}
              delay={1000}
              color="#DBEAFE"
            />
            <TwinkleStar
              top={260}
              left={60}
              size={3}
              delay={1500}
              color="#BFDBFE"
            />

            <View style={styles.heroContent}>
              <Float amplitude={5} duration={2600}>
                <View style={styles.badge}>
                  <Pulse minScale={0.6} maxScale={1.1} duration={1300}>
                    <View style={styles.badgeDot} />
                  </Pulse>
                  <Text style={styles.badgeText}>
                    PREMIUM EXPERIENCE
                  </Text>
                </View>
              </Float>

              <Text style={styles.heroTitle}>
                Discover Your{"\n"}
                <Text style={styles.heroHighlight}>Next Vibe.</Text>
              </Text>

              <Text style={styles.heroDesc}>
                Temukan konser favoritmu, pesan tiket dengan mudah, dan
                ciptakan pengalaman yang tak terlupakan.
              </Text>

              <ScalePressable
                onPress={handlePesanTiket}
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>
                  Mulai Jelajahi
                </Text>
                <View style={styles.arrowIcon}>
                  <Ionicons
                    name="arrow-forward"
                    size={14}
                    color={PREMIUM.midnight}
                  />
                </View>
              </ScalePressable>

              <View style={styles.heroStats}>
                {stats.map((s) => (
                  <View key={s.label} style={styles.heroStatItem}>
                    <Ionicons
                      name={s.icon}
                      size={14}
                      color="#93C5FD"
                    />
                    <View>
                      <Text style={styles.heroStatValue}>
                        {s.value}
                      </Text>
                      <Text style={styles.heroStatLabel}>
                        {s.label}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </FadeInSlide>

        {/* SECTION EVENT */}
        <View style={styles.section}>
          <SectionHeader
            eyebrow="DISCOVER EVENTS"
            title="Temukan Event Favoritmu"
            subtitle="Jelajahi event resmi yang telah disetujui dan tersedia di TicketVerse."
          />

          {eventsLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator
                size="large"
                color={PREMIUM.royal}
              />
              <Text style={styles.loadingText}>Memuat event...</Text>
            </View>
          ) : eventsError ? (
            <View style={styles.loadingBox}>
              <Ionicons
                name="cloud-offline-outline"
                size={30}
                color={PREMIUM.silver}
              />
              <Text style={styles.loadingText}>{eventsError}</Text>
            </View>
          ) : events.length === 0 ? (
            <View style={styles.loadingBox}>
              <Ionicons
                name="calendar-outline"
                size={30}
                color={PREMIUM.silver}
              />
              <Text style={styles.loadingText}>
                Belum ada event tersedia.
              </Text>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalScrollContent}
              decelerationRate="fast"
              snapToInterval={CARD_WIDTH + 14}
              snapToAlignment="start"
            >
              {events.map((event, idx) => (
                <EventCard
                  key={String(event.id)}
                  event={event}
                  ticketCategories={
                    eventTickets[String(event.id)] || []
                  }
                  onPress={() => handleEventPress(event.id)}
                  index={idx}
                />
              ))}
            </ScrollView>
          )}
        </View>

        {/* SEAT INFORMATION */}
        <View style={styles.section}>
          <SectionHeader
            eyebrow="SEAT INFORMATION"
            title="Denah Tempat Duduk"
            subtitle="Pilih posisi terbaikmu untuk pengalaman konser yang maksimal."
          />
          <SeatMap />
        </View>

        {/* HOW TO ORDER */}
        <View style={styles.section}>
          <SectionHeader
            eyebrow="HOW TO ORDER"
            title="Langkah Mudah Pesan Tiket"
            subtitle="Hanya tiga langkah untuk mendapatkan tiket konser impianmu."
          />

          <View style={styles.stepsContainer}>
            {steps.map((s, idx) => (
              <FadeInSlide key={s.n} delay={idx * 150} distance={30}>
                <View style={styles.stepCard}>
                  <View style={styles.stepIconBox}>
                    <Ionicons
                      name={s.icon}
                      size={20}
                      color={PREMIUM.royal}
                    />
                  </View>

                  <View style={styles.stepTextContent}>
                    <Text style={styles.stepNumber}>{s.n}</Text>
                    <Text style={styles.stepTitle}>{s.t}</Text>
                    <Text style={styles.stepDesc}>{s.d}</Text>
                  </View>
                </View>
              </FadeInSlide>
            ))}
          </View>
        </View>

        {/* BOTTOM CTA */}
        <FadeInSlide delay={100} distance={30}>
          <View style={styles.bottomCta}>
            <View style={styles.bottomCtaIcon}>
              <Ionicons
                name="sparkles"
                size={24}
                color={PREMIUM.royal}
              />
            </View>

            <Text style={styles.bottomTitle}>
              Siap menemukan event berikutnya?
            </Text>

            <Text style={styles.bottomDesc}>
              Bergabung sekarang dan mulai pengalaman konsermu.
            </Text>

            <ScalePressable
              onPress={handlePesanTiket}
              style={styles.bottomButton}
            >
              <Text style={styles.bottomButtonText}>
                Daftar Sekarang
              </Text>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={PREMIUM.white}
              />
            </ScalePressable>
          </View>
        </FadeInSlide>

        {/* FOOTER */}
        <View style={styles.footerRow}>
          <Ionicons
            name="ticket"
            size={14}
            color={PREMIUM.silver}
          />
          <Text style={styles.copyright}>
            2026 TicketVerse. All rights reserved.
          </Text>
        </View>
      </ScrollView>

      {/* MODAL PERINGATAN BELUM LOGIN */}
      <Modal
        visible={showAuthModal}
        transparent
        animationType="none"
        onRequestClose={() => setShowAuthModal(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View
            style={[
              StyleSheet.absoluteFillObject,
              {
                backgroundColor: "rgba(15,23,42,0.75)",
                opacity: modalAnim,
              },
            ]}
          >
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => setShowAuthModal(false)}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.modalContent,
              {
                paddingBottom: Math.max(insets.bottom, 24) + 10,
                transform: [
                  {
                    translateY: modalAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [400, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.modalDragHandle} />

            <View style={styles.modalIconWrapper}>
              <Animated.View
                style={[
                  styles.modalIconPulse,
                  {
                    opacity: warningPulse.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.4, 0],
                    }),
                    transform: [
                      {
                        scale: warningPulse.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.4],
                        }),
                      },
                    ],
                  },
                ]}
              />

              <View style={styles.modalIconBox}>
                <Ionicons
                  name="lock-closed"
                  size={34}
                  color={PREMIUM.royal}
                />
              </View>
            </View>

            <View style={styles.modalBadge}>
              <View style={styles.modalBadgeDot} />
              <Text style={styles.modalBadgeText}>
                AKSES DIBATASI
              </Text>
            </View>

            <Text style={styles.modalTitle}>
              Punya Akun Dulu, Yuk!
            </Text>

            <Text style={styles.modalDesc}>
              Untuk memesan tiket dan melihat detail event, Anda harus
              masuk atau mendaftar akun TicketVerse terlebih dahulu.
            </Text>

            <View style={styles.modalInfoBox}>
              <View style={styles.modalInfoRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={PREMIUM.success}
                />
                <Text style={styles.modalInfoText}>
                  Pesan tiket lebih cepat & aman
                </Text>
              </View>

              <View style={styles.modalInfoRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={PREMIUM.success}
                />
                <Text style={styles.modalInfoText}>
                  Simpan riwayat transaksi
                </Text>
              </View>

              <View style={styles.modalInfoRow}>
                <Ionicons
                  name="checkmark-circle"
                  size={18}
                  color={PREMIUM.success}
                />
                <Text style={styles.modalInfoText}>
                  Akses e-ticket & barcode
                </Text>
              </View>
            </View>

            <View style={styles.modalActions}>
              <ScalePressable
                onPress={handleLogin}
                style={styles.modalLoginBtn}
              >
                <LinearGradient
                  colors={[PREMIUM.midnight, PREMIUM.royal]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.modalLoginGradient}
                >
                  <Text style={styles.modalLoginText}>
                    Masuk ke Akun
                  </Text>
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={PREMIUM.white}
                  />
                </LinearGradient>
              </ScalePressable>

              <ScalePressable
                onPress={handleRegister}
                style={styles.modalRegisterBtn}
              >
                <Text style={styles.modalRegisterText}>
                  Buat Akun Baru
                </Text>
              </ScalePressable>
            </View>

            <Pressable
              style={styles.modalCancel}
              onPress={() => setShowAuthModal(false)}
            >
              <Text style={styles.modalCancelText}>Nanti Saja</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PREMIUM.bg },

  navbarWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
    backgroundColor: PREMIUM.midnight,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  navbar: {
    height: 64,
    paddingHorizontal: H_PADDING,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoContainer: {
    justifyContent: "center",
    alignItems: "center",
  },
  logoGradient: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  brandTextContainer: { justifyContent: "center" },
  brandText: {
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.5,
    color: PREMIUM.white,
  },
  brandTagline: {
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 2,
    color: PREMIUM.silver,
  },
  loginNav: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: PREMIUM.white,
  },
  loginNavText: {
    color: PREMIUM.midnight,
    fontWeight: "900",
    fontSize: 13,
  },

  // HERO
  heroOuter: {
    width: "100%",
    height: 500,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: PREMIUM.midnight,
  },
  heroBackgroundImage: { ...StyleSheet.absoluteFillObject },
  heroContent: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
    zIndex: 2,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(255,255,255,0.15)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: "flex-start",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#60A5FA",
  },
  badgeText: {
    color: PREMIUM.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: PREMIUM.white,
    fontSize: HERO_TITLE_SIZE,
    lineHeight: HERO_TITLE_SIZE * 1.15,
    fontWeight: "900",
    letterSpacing: -1,
  },
  heroHighlight: { color: "#93C5FD" },
  heroDesc: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 16,
    fontWeight: "500",
    maxWidth: "90%",
  },
  primaryButton: {
    backgroundColor: PREMIUM.white,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 14,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 24,
    elevation: 4,
  },
  primaryButtonText: {
    color: PREMIUM.midnight,
    fontWeight: "900",
    fontSize: 14,
  },
  arrowIcon: {
    backgroundColor: PREMIUM.royalLight,
    borderRadius: 10,
    padding: 6,
  },
  heroStats: {
    flexDirection: "row",
    marginTop: 30,
    gap: 18,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
  },
  heroStatItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroStatValue: {
    color: PREMIUM.white,
    fontSize: 14,
    fontWeight: "900",
  },
  heroStatLabel: {
    color: "#93C5FD",
    fontSize: 9,
    fontWeight: "700",
  },

  // SECTION
  section: { paddingTop: 48 },
  sectionHeader: {
    paddingHorizontal: H_PADDING,
    marginBottom: 22,
  },
  eyebrow: {
    color: PREMIUM.royal,
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 2,
    marginBottom: 8,
  },
  sectionTitle: {
    color: PREMIUM.midnight,
    fontSize: IS_SMALL_DEVICE ? 22 : 26,
    fontWeight: "900",
    lineHeight: 32,
    letterSpacing: -0.5,
  },
  sectionSubtitle: {
    color: PREMIUM.silver,
    fontSize: 13,
    fontWeight: "500",
    lineHeight: 20,
    marginTop: 6,
  },

  // EVENT CARD
  horizontalScrollContent: {
    paddingHorizontal: H_PADDING,
    paddingBottom: 24,
    gap: 14,
  },
  cardWrapper: {
    width: CARD_WIDTH,
    borderRadius: 26,
    elevation: 10,
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
  },
  cardBorderGradient: { borderRadius: 26, padding: 2 },
  cardInner: {
    borderRadius: 24,
    backgroundColor: PREMIUM.surface,
    overflow: "visible",
  },
  cardTop: {
    height: 210,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
    backgroundColor: PREMIUM.midnightLight,
  },
  cardImage: {
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  cardHeader: {
    position: "absolute",
    top: 12,
    left: 12,
    right: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTypeBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(15,23,42,0.75)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    maxWidth: "60%",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
  },
  cardTypeText: {
    color: PREMIUM.white,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  cardStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: 1,
  },
  statusDot: { width: 5, height: 5, borderRadius: 3 },
  cardStatusText: {
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  cardTitleArea: {
    position: "absolute",
    bottom: 16,
    left: 16,
    right: 16,
  },
  artistRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  artistAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  cardArtist: {
    color: "#BFDBFE",
    fontSize: 11,
    fontWeight: "800",
    flex: 1,
  },
  cardTitle: {
    color: PREMIUM.white,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  cardDivider: {
    height: NOTCH_SIZE,
    position: "relative",
    justifyContent: "center",
    backgroundColor: PREMIUM.surface,
    zIndex: 10,
  },
  dashedLine: {
    borderBottomWidth: 1.5,
    borderColor: PREMIUM.silverLight,
    borderStyle: "dashed",
    marginHorizontal: 16,
  },
  notch: {
    position: "absolute",
    width: NOTCH_SIZE,
    height: NOTCH_SIZE,
    borderRadius: NOTCH_SIZE / 2,
    backgroundColor: PREMIUM.bg,
    borderWidth: 1,
    borderColor: PREMIUM.silverLight,
    zIndex: 2,
  },
  dividerAccentLeft: {
    position: "absolute",
    left: NOTCH_SIZE / 2 + 4,
    height: 1,
    width: 18,
    backgroundColor: PREMIUM.royalSoft,
    top: NOTCH_SIZE / 2,
  },
  dividerAccentRight: {
    position: "absolute",
    right: NOTCH_SIZE / 2 + 4,
    height: 1,
    width: 18,
    backgroundColor: PREMIUM.royalSoft,
    top: NOTCH_SIZE / 2,
  },
  cardBottom: {
    padding: 16,
    paddingTop: 8,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    backgroundColor: PREMIUM.surface,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  infoIconBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: PREMIUM.royalLight,
    alignItems: "center",
    justifyContent: "center",
  },
  infoText: {
    color: PREMIUM.text,
    fontSize: 11,
    fontWeight: "600",
    flex: 1,
  },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 10,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: PREMIUM.silverLight,
    gap: 10,
  },
  priceLabel: {
    color: PREMIUM.silver,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  priceValue: {
    fontSize: 18,
    fontWeight: "900",
    color: PREMIUM.midnight,
    marginTop: 3,
  },
  stockRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  stockText: {
    color: PREMIUM.success,
    fontSize: 9,
    fontWeight: "700",
  },
  btnPesanGradient: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnPesanText: {
    color: PREMIUM.white,
    fontWeight: "900",
    fontSize: 12,
  },

  // LOADING
  loadingBox: {
    marginHorizontal: H_PADDING,
    padding: 30,
    borderRadius: 24,
    backgroundColor: PREMIUM.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    color: PREMIUM.silver,
    fontSize: 12,
    textAlign: "center",
  },

  // SEAT MAP
  seatMapCard: {
    marginHorizontal: H_PADDING,
    padding: 22,
    borderRadius: 28,
    backgroundColor: PREMIUM.surface,
    elevation: 8,
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: PREMIUM.royalSoft,
  },
  stageWrapper: {
    alignItems: "center",
    marginBottom: 26,
    width: "100%",
    position: "relative",
  },
  stageGlow: {
    position: "absolute",
    top: -10,
    width: "85%",
    height: 50,
    borderRadius: 25,
    backgroundColor: PREMIUM.royal,
  },
  stage: {
    width: "82%",
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 6,
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  stageText: {
    color: PREMIUM.white,
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1.8,
  },
  stageReflection: {
    width: "50%",
    height: 6,
    borderRadius: 3,
    backgroundColor: PREMIUM.royalSoft,
    marginTop: 8,
    opacity: 0.5,
  },
  seatArea: {
    width: "100%",
    alignItems: "center",
    gap: 12,
  },
  zoneWrapperVip: {
    width: "72%",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  zoneGradientVip: {
    paddingVertical: 14,
    alignItems: "center",
    gap: 10,
  },
  zoneLabelVip: {
    color: PREMIUM.white,
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1.6,
  },
  zoneWrapperFestival: {
    width: "86%",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
    shadowColor: PREMIUM.charcoal,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  zoneGradientFestival: {
    paddingVertical: 14,
    alignItems: "center",
    gap: 10,
  },
  zoneLabelFestival: {
    color: PREMIUM.white,
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1.6,
  },
  zoneWrapperRegular: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    elevation: 4,
    shadowColor: PREMIUM.midnight,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  zoneGradientRegular: {
    paddingVertical: 14,
    alignItems: "center",
    gap: 10,
  },
  zoneLabelRegular: {
    color: PREMIUM.white,
    fontWeight: "900",
    fontSize: 10,
    letterSpacing: 1.6,
  },
  seatRow: {
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    flexWrap: "wrap",
  },
  seatDotBase: { width: 6, height: 6, borderRadius: 3 },
  legendRow: {
    flexDirection: "row",
    gap: 18,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: PREMIUM.silverLight,
    width: "100%",
    justifyContent: "center",
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: {
    fontSize: 10,
    fontWeight: "700",
    color: PREMIUM.charcoal,
  },

  // STEPS
  stepsContainer: {
    paddingHorizontal: H_PADDING,
    marginTop: 10,
    gap: 12,
  },
  stepCard: {
    flexDirection: "row",
    backgroundColor: PREMIUM.surface,
    padding: 16,
    borderRadius: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: PREMIUM.silverLight,
  },
  stepIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: PREMIUM.royalLight,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  stepTextContent: { flex: 1 },
  stepNumber: {
    fontSize: 10,
    fontWeight: "900",
    color: PREMIUM.royal,
    letterSpacing: 1,
    marginBottom: 2,
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: "900",
    color: PREMIUM.midnight,
    marginBottom: 4,
  },
  stepDesc: {
    fontSize: 12,
    color: PREMIUM.silver,
    lineHeight: 18,
    fontWeight: "500",
  },

  // BOTTOM CTA
  bottomCta: {
    marginHorizontal: H_PADDING,
    marginTop: 40,
    padding: 24,
    borderRadius: 24,
    backgroundColor: PREMIUM.surface,
    borderWidth: 1,
    borderColor: PREMIUM.silverLight,
    alignItems: "center",
  },
  bottomCtaIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: PREMIUM.royalLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  bottomTitle: {
    fontSize: 22,
    color: PREMIUM.midnight,
    fontWeight: "900",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  bottomDesc: {
    color: PREMIUM.silver,
    fontSize: 13,
    marginTop: 8,
    lineHeight: 20,
    fontWeight: "500",
    textAlign: "center",
  },
  bottomButton: {
    backgroundColor: PREMIUM.royal,
    borderRadius: 14,
    paddingHorizontal: 24,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 20,
    width: "100%",
  },
  bottomButtonText: {
    color: PREMIUM.white,
    fontWeight: "800",
    fontSize: 14,
  },

  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 40,
    paddingHorizontal: H_PADDING,
  },
  copyright: {
    color: PREMIUM.silver,
    fontSize: 11,
    fontWeight: "600",
  },

  // MODAL
  modalOverlay: { flex: 1, justifyContent: "flex-end" },
  modalContent: {
    backgroundColor: PREMIUM.surface,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 12,
    alignItems: "center",
    elevation: 24,
    shadowColor: PREMIUM.midnight,
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
  },
  modalDragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: PREMIUM.silverLight,
    marginBottom: 20,
  },
  modalIconWrapper: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  modalIconPulse: {
    position: "absolute",
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: PREMIUM.royal,
  },
  modalIconBox: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: PREMIUM.royalLight,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: PREMIUM.white,
  },
  modalBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(37,99,235,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 16,
  },
  modalBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: PREMIUM.royal,
  },
  modalBadgeText: {
    color: PREMIUM.royal,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: PREMIUM.midnight,
    marginBottom: 8,
    textAlign: "center",
    letterSpacing: -0.5,
  },
  modalDesc: {
    fontSize: 13,
    color: PREMIUM.silver,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 20,
    fontWeight: "500",
  },
  modalInfoBox: {
    width: "100%",
    backgroundColor: PREMIUM.platinum,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: PREMIUM.silverLight,
  },
  modalInfoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalInfoText: {
    fontSize: 12,
    color: PREMIUM.text,
    fontWeight: "600",
  },
  modalActions: { width: "100%", gap: 12 },
  modalLoginBtn: {
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
    elevation: 4,
  },
  modalLoginGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    gap: 10,
  },
  modalLoginText: {
    color: PREMIUM.white,
    fontWeight: "800",
    fontSize: 14,
  },
  modalRegisterBtn: {
    backgroundColor: PREMIUM.royalLight,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  modalRegisterText: {
    color: PREMIUM.royal,
    fontWeight: "800",
    fontSize: 14,
  },
  modalCancel: { marginTop: 16, paddingVertical: 10 },
  modalCancelText: {
    color: PREMIUM.silver,
    fontSize: 13,
    fontWeight: "700",
  },
});
