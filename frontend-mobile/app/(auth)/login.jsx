import { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { loginCustomer } from "../../src/services/auth.service";

const { width, height } = Dimensions.get("window");

// --- THEME COLORS (CLEAN & PREMIUM) ---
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
  success: "#10B981",
  danger: "#EF4444",
  white: "#FFFFFF",
};

const INPUT_HEIGHT = 56;

const SNOWFLAKES = Array.from({ length: 25 }).map((_, i) => ({
  id: i,
  x: Math.random() * width,
  size: 2 + Math.random() * 4,
  duration: 8000 + Math.random() * 6000,
  delay: Math.random() * 5000,
  drift: (Math.random() - 0.5) * 40,
  opacity: 0.2 + Math.random() * 0.6,
}));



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



export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isEmailFocused, setIsEmailFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const buttonScale = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(buttonScale, { toValue: 0.97, useNativeDriver: true, speed: 30, bounciness: 4 }).start();
  };
  const handlePressOut = () => {
    Animated.spring(buttonScale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 6 }).start();
  };

  const handleLogin = useCallback(async () => {
    setError("");
    Keyboard.dismiss();

    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    try {
      setLoading(true);

      const result = await loginCustomer({
        email: email.trim().toLowerCase(),
        password,
      });

      if (!result.success) {
        setError(result.message || "Login gagal.");
        return;
      }

      if (result.user?.role !== "customer") {
        setError("Aplikasi mobile ini hanya dapat digunakan oleh Customer.");
        return;
      }

      if (result.requiresOtp) {
        router.push({
          pathname: "/(auth)/verify-otp",
          params: { email: result.user.email },
        });
        return;
      }

      if (result.token) {
        router.replace("/(tabs)");
        return;
      }

      setError("Respons login tidak dikenali.");
    } catch (err) {
      console.error("LOGIN ERROR:", err);
      setError(
        err.response?.data?.message ||
          err.message ||
          "Tidak dapat terhubung ke server."
      );
    } finally {
      setLoading(false);
    }
  }, [email, password]);

  return (
    <View style={styles.container}>
      {/* Background Gelap & Salju */}
      <LinearGradient
        colors={[COLORS.midnight, COLORS.midnightLight, COLORS.royal]}
        style={StyleSheet.absoluteFillObject}
      />
      <SnowLayer />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="always"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          {/* HEADER: TOMBOL KEMBALI */}
          <FadeInSlide delay={100}>
            <Pressable style={styles.back} onPress={() => router.replace("/")} hitSlop={12}>
              <View style={styles.backCircle}>
                <Ionicons name="arrow-back" size={20} color={COLORS.white} />
              </View>
            </Pressable>
          </FadeInSlide>

          {/* HEADER: LOGO & TEXT */}
          <FadeInSlide delay={200} style={styles.headerContainer}>
            <Float amplitude={4} duration={3000} style={styles.logoWrapper}>
              <LinearGradient colors={[COLORS.white, COLORS.royalSoft]} style={styles.logo}>
                <Ionicons name="ticket" size={28} color={COLORS.royal} />
              </LinearGradient>
            </Float>
            <Text style={styles.title}>Selamat Datang Kembali</Text>
            <Text style={styles.subtitle}>
              Masuk untuk melanjutkan perjalanan event-mu.
            </Text>
          </FadeInSlide>

          {/* FORM CARD */}
          <FadeInSlide delay={300} style={styles.cardWrap}>
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle}>Masuk</Text>
                <View style={styles.secureBadge}>
                  <Ionicons name="shield-checkmark" size={12} color={COLORS.royal} />
                  <Text style={styles.secureText}>Aman</Text>
                </View>
              </View>

              {/* EMAIL */}
              <View style={styles.field}>
                <Text style={styles.label}>Email</Text>
                <View
                  style={[
                    styles.inputWrapper,
                    isEmailFocused && styles.inputWrapperFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={20}
                    color={isEmailFocused ? COLORS.royal : COLORS.silver}
                  />
                  <TextInput
                    ref={emailRef}
                    style={styles.input}
                    placeholder="nama@email.com"
                    placeholderTextColor={COLORS.silver}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => setIsEmailFocused(true)}
                    onBlur={() => setIsEmailFocused(false)}
                    selectionColor={COLORS.royal}
                    cursorColor={COLORS.royal}
                    returnKeyType="next"
                    blurOnSubmit={false}
                    onSubmitEditing={() => passwordRef.current?.focus()}
                  />
                </View>
              </View>

              {/* PASSWORD */}
              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Password</Text>
                  <Pressable onPress={() => router.push("/(auth)/forgot-password")} hitSlop={8}>
                    <Text style={styles.labelLink}>Lupa?</Text>
                  </Pressable>
                </View>
                <View
                  style={[
                    styles.inputWrapper,
                    isPasswordFocused && styles.inputWrapperFocused,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={20}
                    color={isPasswordFocused ? COLORS.royal : COLORS.silver}
                  />
                  <TextInput
                    ref={passwordRef}
                    style={styles.input}
                    placeholder="Masukkan password"
                    placeholderTextColor={COLORS.silver}
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => setIsPasswordFocused(true)}
                    onBlur={() => setIsPasswordFocused(false)}
                    selectionColor={COLORS.royal}
                    cursorColor={COLORS.royal}
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                  <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={12}>
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color={COLORS.silver}
                    />
                  </Pressable>
                </View>
              </View>

              {/* ERROR MESSAGE */}
              {error ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {/* TOMBOL MASUK */}
              <Animated.View style={{ transform: [{ scale: buttonScale }], marginTop: 8 }}>
                <Pressable onPress={handleLogin} onPressIn={handlePressIn} onPressOut={handlePressOut} disabled={loading}>
                  <LinearGradient
                    colors={loading ? ["#93C5FD", "#60A5FA"] : [COLORS.midnight, COLORS.royal]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.button}
                  >
                    {loading ? (
                      <ActivityIndicator color={COLORS.white} />
                    ) : (
                      <>
                        <Text style={styles.buttonText}>Masuk</Text>
                        <Ionicons name="arrow-forward" size={18} color={COLORS.white} />
                      </>
                    )}
                  </LinearGradient>
                </Pressable>
              </Animated.View>

              {/* DIVIDER */}
              <View style={styles.dividerRow}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>atau</Text>
                <View style={styles.divider} />
              </View>

              {/* LINK DAFTAR */}
              <Pressable
                onPress={() => router.push("/(auth)/register")}
                style={({ pressed }) => [styles.secondaryButton, pressed && { opacity: 0.7 }]}
              >
                <Text style={styles.secondaryText}>
                  Belum punya akun? <Text style={styles.secondaryLink}>Daftar</Text>
                </Text>
              </Pressable>
            </View>
          </FadeInSlide>

          {/* FOOTER */}
          <FadeInSlide delay={400}>
            <View style={styles.footerRow}>
              <Ionicons name="lock-closed" size={12} color={COLORS.silver} />
              <Text style={styles.footerText}>Data kamu terenkripsi & aman</Text>
            </View>
            <Text style={styles.copyright}>© 2026 TicketVerse</Text>
          </FadeInSlide>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.midnight },
  scrollContent: { flexGrow: 1, paddingBottom: 60 },

  back: { marginTop: 52, marginLeft: 24, alignSelf: "flex-start", marginBottom: 16 },
  backCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1, borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },

  headerContainer: { paddingHorizontal: 24, marginBottom: 30, alignItems: "center" },
  logoWrapper: { marginBottom: 20 },
  logo: {
    width: 72, height: 72, borderRadius: 22,
    justifyContent: "center", alignItems: "center",
    shadowColor: COLORS.royal, shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 10,
  },
  title: {
    fontSize: 28, color: COLORS.white, fontWeight: "900",
    letterSpacing: -0.8, lineHeight: 34, textAlign: "center",
  },
  subtitle: {
    fontSize: 14, color: COLORS.silver, fontWeight: "500",
    textAlign: "center", marginTop: 8, maxWidth: "85%", lineHeight: 22,
  },

  // --- CARD FORM ---
  cardWrap: { paddingHorizontal: 20, zIndex: 10 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.silverLight,
    shadowColor: COLORS.midnight,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 15,
  },
  cardHeader: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginBottom: 18,
  },
  cardTitle: { fontSize: 22, fontWeight: "900", color: COLORS.midnight, letterSpacing: -0.5 },
  secureBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
    backgroundColor: COLORS.royalLight, borderWidth: 1, borderColor: COLORS.royalSoft,
  },
  secureText: { fontSize: 10, fontWeight: "800", color: COLORS.royal, letterSpacing: 0.3 },

  // --- INPUT FIELDS ---
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  labelRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginBottom: 8,
  },
  labelLink: { fontSize: 12, fontWeight: "800", color: COLORS.royal },

  inputWrapper: {
    height: INPUT_HEIGHT, borderWidth: 1.5,
    borderColor: COLORS.silverLight, borderRadius: 16,
    paddingHorizontal: 16, flexDirection: "row",
    alignItems: "center", backgroundColor: COLORS.bg,
    gap: 12,
  },
  inputWrapperFocused: {
    borderColor: COLORS.royal,
    backgroundColor: COLORS.royalLight,
    shadowColor: COLORS.royal, shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1, shadowRadius: 8, elevation: 2,
  },
  input: {
    flex: 1, color: COLORS.midnight, fontSize: 15,
    height: INPUT_HEIGHT, paddingTop: 0, paddingBottom: 0,
    fontWeight: "600",
  },

  // --- ERROR ---
  errorBox: {
    flexDirection: "row", alignItems: "center",
    padding: 12, marginBottom: 16, borderRadius: 12,
    backgroundColor: "#FEF2F2", borderWidth: 1, borderColor: "#FECACA",
  },
  errorText: { flex: 1, color: COLORS.danger, fontSize: 12.5, lineHeight: 18, fontWeight: "600", marginLeft: 8 },

  // --- BUTTON ---
  button: {
    height: INPUT_HEIGHT, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    flexDirection: "row", gap: 8, marginTop: 4,
    shadowColor: COLORS.midnight, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 15, elevation: 8,
  },
  buttonText: { color: COLORS.white, fontSize: 15, fontWeight: "800", letterSpacing: 0.3 },

  // --- DIVIDER ---
  dividerRow: { flexDirection: "row", alignItems: "center", marginTop: 20, marginBottom: 16, gap: 10 },
  divider: { flex: 1, height: 1, backgroundColor: COLORS.silverLight },
  dividerText: { fontSize: 11, color: COLORS.silver, fontWeight: "600", letterSpacing: 0.5 },

  // --- SECONDARY BUTTON ---
  secondaryButton: {
    height: 48, borderRadius: 14, borderWidth: 1.5,
    borderColor: COLORS.silverLight, alignItems: "center",
    justifyContent: "center", backgroundColor: COLORS.bg,
  },
  secondaryText: { fontSize: 13.5, color: COLORS.silver, fontWeight: "600" },
  secondaryLink: { color: COLORS.royal, fontWeight: "900" },

  // --- FOOTER ---
  footerRow: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 6, marginTop: 32,
  },
  footerText: { fontSize: 11, color: COLORS.silver, fontWeight: "600", letterSpacing: 0.2 },
  copyright: { fontSize: 11, color: COLORS.silver, textAlign: "center", marginTop: 12, letterSpacing: 0.3 },
});