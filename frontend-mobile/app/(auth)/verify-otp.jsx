import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import api from "../../src/services/api";
import { verifyLoginOTP } from "../../src/services/auth.service";

const { width, height } = Dimensions.get("window");

const COLORS = {
  bg: "#F8FAFC",
  surface: "#FFFFFF",
  midnight: "#0F172A",
  midnightLight: "#1E293B",
  royal: "#2563EB",
  royalDark: "#1D4ED8",
  royalLight: "#EFF6FF",
  royalSoft: "#DBEAFE",
  silver: "#94A3B8",
  silverLight: "#E2E8F0",
  text: "#334155",
  danger: "#EF4444",
  white: "#FFFFFF",
};

const SNOWFLAKES = Array.from({ length: 25 }).map((_, i) => ({
  id: i,
  x: Math.random() * width,
  size: 2 + Math.random() * 4,
  duration: 8000 + Math.random() * 6000,
  delay: Math.random() * 5000,
  drift: (Math.random() - 0.5) * 40,
  opacity: 0.2 + Math.random() * 0.6,
}));

function FadeInSlide({ delay = 0, duration = 600, distance = 20, style, children }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration, delay, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

function Float({ amplitude = 5, duration = 3000, style, children }) {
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
    <Animated.View
      style={[
        style,
        { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -amplitude] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}

function Snowflake({ x, size, duration, delay, drift, opacity }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(v, {
        toValue: 1, duration, delay, easing: Easing.linear, useNativeDriver: true,
      })
    ).start();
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
        backgroundColor: COLORS.white,
        opacity: v.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, opacity, opacity, 0] }),
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-20, height + 40] }) },
          { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, drift, drift * 0.5] }) },
        ],
      }}
    />
  );
}

function SnowLayer() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFillObject}>
      {SNOWFLAKES.map((s) => <Snowflake key={s.id} {...s} />)}
    </View>
  );
}

export default function VerifyOTPPage() {
  const { email } = useLocalSearchParams();
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const inputRef = useRef(null);
  const scaleValue = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleValue, { toValue: 0.97, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.spring(scaleValue, { toValue: 1, useNativeDriver: true }).start();
  };

  const handleVerify = async () => {
    if (otp.trim().length !== 6) {
      Alert.alert("Perhatian", "Masukkan kode OTP 6 digit.");
      return;
    }

    try {
      setLoading(true);
      const result = await verifyLoginOTP({ email, otp: otp.trim() });

      if (!result.success) {
        Alert.alert("Verifikasi gagal", result.message);
        return;
      }
      if (result.user?.role !== "customer") {
        Alert.alert("Akses ditolak", "Akun ini bukan akun Customer.");
        return;
      }
      router.replace("/(tabs)");
    } catch (error) {
      Alert.alert(
        "Verifikasi gagal",
        error.response?.data?.message || "Gagal memverifikasi OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      setResending(true);
      const response = await api.post("/auth/resend-otp", { email });
      Alert.alert(
        response.data.success ? "Berhasil" : "Gagal",
        response.data.message
      );
    } catch (error) {
      Alert.alert(
        "Gagal",
        error.response?.data?.message || "OTP tidak dapat dikirim ulang."
      );
    } finally {
      setResending(false);
    }
  };

  // Custom OTP Boxes dengan animasi garis bawah
  const renderOtpBoxes = () => {
    return Array(6)
      .fill("")
      .map((_, index) => {
        const digit = otp[index] || "";
        const isCurrentFocus = isFocused && otp.length === index;
        
        return (
          <View
            key={index}
            style={[
              styles.otpBox,
              isCurrentFocus && styles.otpBoxFocused,
              digit && styles.otpBoxFilled,
            ]}
          >
            <Text style={styles.otpText}>{digit}</Text>
            {isCurrentFocus && <View style={styles.otpFocusLine} />}
          </View>
        );
      });
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[COLORS.midnight, COLORS.midnightLight, COLORS.royal]}
        style={StyleSheet.absoluteFillObject}
      />
      <SnowLayer />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <FadeInSlide delay={100}>
            <Pressable style={styles.back} onPress={() => router.replace("/(auth)/login")}>
              <View style={styles.backCircle}>
                <Ionicons name="arrow-back" size={20} color={COLORS.white} />
              </View>
            </Pressable>
          </FadeInSlide>

          <FadeInSlide delay={200} style={styles.headerContainer}>
            <Float amplitude={4} duration={3000} style={styles.logoWrapper}>
              <LinearGradient colors={[COLORS.white, COLORS.royalSoft]} style={styles.logo}>
                <Ionicons name="mail-unread" size={32} color={COLORS.royal} />
              </LinearGradient>
            </Float>
            
            <Text style={styles.title}>Cek Email Kamu</Text>
            <Text style={styles.subtitle}>
              Kami telah mengirimkan 6 digit kode verifikasi ke:
            </Text>
            
            <View style={styles.emailBadge}>
              <Ionicons name="mail-outline" size={14} color={COLORS.royal} />
              <Text style={styles.emailText}>{email || "email@kamu.com"}</Text>
            </View>
          </FadeInSlide>

          <FadeInSlide delay={300} style={styles.formCardWrapper}>
            <View style={styles.formCard}>
              
              <Text style={styles.label}>KODE VERIFIKASI</Text>
              
              <Pressable onPress={() => inputRef.current?.focus()}>
                <View style={styles.otpContainer}>
                  {renderOtpBoxes()}
                </View>
                <TextInput
                  ref={inputRef}
                  style={styles.hiddenInput}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                  onFocus={() => setIsFocused(true)}
                  onBlur={() => setIsFocused(false)}
                />
              </Pressable>

              <Animated.View style={{ transform: [{ scale: scaleValue }], marginTop: 32 }}>
                <Pressable onPressIn={handlePressIn} onPressOut={handlePressOut} onPress={handleVerify} disabled={loading}>
                  <LinearGradient
                    colors={loading ? ["#94A3B8", "#64748B"] : [COLORS.midnight, COLORS.royal]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.button}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <>
                        <Text style={styles.buttonText}>Verifikasi & Masuk</Text>
                        <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
                      </>
                    )}
                  </LinearGradient>
                </Pressable>
              </Animated.View>

              
              <View style={styles.resendContainer}>
                <Text style={styles.resendLabel}>Tidak menerima kode? </Text>
                <Pressable onPress={handleResend} disabled={resending}>
                  {resending ? (
                    <ActivityIndicator color={COLORS.royal} size="small" />
                  ) : (
                    <Text style={styles.resendText}>Kirim Ulang</Text>
                  )}
                </Pressable>
              </View>

            </View>
          </FadeInSlide>

          <FadeInSlide delay={400}>
            <Text style={styles.footer}>© 2026 TicketVerse. All rights reserved.</Text>
          </FadeInSlide>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.midnight },
  scrollContent: { flexGrow: 1, padding: 24, paddingTop: 60, paddingBottom: 40, justifyContent: "center" },

  back: { marginBottom: 20, alignSelf: "flex-start" },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },

  headerContainer: { alignItems: "center", marginBottom: 30 },
  logoWrapper: { marginBottom: 20 },
  logo: {
    width: 80, height: 80, borderRadius: 24,
    justifyContent: "center", alignItems: "center",
    shadowColor: COLORS.royal, shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 10,
  },
  title: {
    fontSize: 28, color: COLORS.white, fontWeight: "900",
    textAlign: "center", letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 14, lineHeight: 22, color: COLORS.silver,
    marginTop: 10, textAlign: "center", maxWidth: 280, fontWeight: "500",
  },
  emailBadge: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: COLORS.royalLight,
    paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12,
    marginTop: 16, borderWidth: 1, borderColor: COLORS.royalSoft,
  },
  emailText: { color: COLORS.royal, fontWeight: "800", fontSize: 13 },

  formCardWrapper: {
    shadowColor: COLORS.midnight, shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25, shadowRadius: 30, elevation: 15, zIndex: 2,
  },
  formCard: {
    backgroundColor: COLORS.surface, borderRadius: 28, padding: 24,
    borderWidth: 1, borderColor: COLORS.silverLight, alignItems: "center",
  },
  label: {
    fontSize: 11, fontWeight: "900", color: COLORS.midnight,
    marginBottom: 20, letterSpacing: 1.5, textTransform: "uppercase",
  },

  otpContainer: {
    flexDirection: "row", justifyContent: "space-between",
    width: "100%", marginBottom: 10,
  },
  otpBox: {
    width: 44, height: 56, borderRadius: 12,
    backgroundColor: COLORS.bg, borderWidth: 1.5,
    borderColor: COLORS.silverLight, alignItems: "center",
    justifyContent: "center", position: "relative", overflow: "hidden",
  },
  otpBoxFocused: {
    borderColor: COLORS.royal, backgroundColor: COLORS.royalLight,
  },
  otpBoxFilled: {
    borderColor: COLORS.royal, backgroundColor: COLORS.surface,
  },
  otpFocusLine: {
    position: "absolute", bottom: 0, left: 0, right: 0,
    height: 3, backgroundColor: COLORS.royal,
  },
  otpText: { fontSize: 24, fontWeight: "900", color: COLORS.midnight },
  hiddenInput: { position: "absolute", opacity: 0, width: 1, height: 1 },

  button: {
    width: "100%", height: 58, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 12,
    shadowColor: COLORS.midnight, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 15, elevation: 8,
  },
  buttonText: { color: COLORS.white, fontWeight: "900", fontSize: 16, letterSpacing: 0.5 },

  resendContainer: { flexDirection: "row", alignItems: "center", marginTop: 24 },
  resendLabel: { color: COLORS.silver, fontSize: 13, fontWeight: "500" },
  resendText: { color: COLORS.royal, fontWeight: "900", fontSize: 13 },
  footer: {
    color: COLORS.silver, fontSize: 11, textAlign: "center",
    marginTop: 40, fontWeight: "500", letterSpacing: 0.5, zIndex: 2,
  },
});