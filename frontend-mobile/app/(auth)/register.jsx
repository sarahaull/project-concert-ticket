import { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { registerCustomer } from "../../src/services/auth.service";

const { width, height } = Dimensions.get("window");

// --- THEME COLORS (CLEAN & PREMIUM) ---
const PREMIUM = {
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

const SNOWFLAKES = Array.from({ length: 30 }).map((_, i) => ({
  id: i,
  x: Math.random() * width,
  size: 2 + Math.random() * 4,
  duration: 8000 + Math.random() * 6000,
  delay: Math.random() * 5000,
  drift: (Math.random() - 0.5) * 50,
  opacity: 0.2 + Math.random() * 0.6,
}));



function FadeInSlide({ delay = 0, duration = 700, distance = 20, style, children }) {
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

function Float({ amplitude = 4, duration = 3000, style, children }) {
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
        backgroundColor: PREMIUM.white,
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



function PasswordStrength({ password }) {
  const getStrength = () => {
    if (!password) return { level: 0, label: "", color: PREMIUM.silverLight };
    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 2) return { level: 1, label: "Lemah", color: PREMIUM.danger };
    if (score <= 3) return { level: 2, label: "Sedang", color: "#F59E0B" };
    return { level: 3, label: "Kuat", color: PREMIUM.success };
  };

  const strength = getStrength();
  if (!password) return null;

  return (
    <View style={styles.strengthRow}>
      <View style={styles.strengthBars}>
        {[1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              styles.strengthBar,
              { backgroundColor: i <= strength.level ? strength.color : PREMIUM.silverLight },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.strengthText, { color: strength.color }]}>{strength.label}</Text>
    </View>
  );
}

function FieldLabel({ icon, label, required }) {
  return (
    <View style={styles.labelRow}>
      <Ionicons name={icon} size={14} color={PREMIUM.royal} />
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.labelRequired}> *</Text> : null}
      </Text>
    </View>
  );
}

function FieldError({ message }) {
  if (!message) return null;
  return (
    <View style={styles.errorRow}>
      <Ionicons name="alert-circle" size={12} color={PREMIUM.danger} />
      <Text style={styles.errorText}>{message}</Text>
    </View>
  );
}



export default function RegisterPage() {
  const [form, setForm] = useState({
    fullname: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);
  const [errors, setErrors] = useState({});

  const scaleValue = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleValue, { toValue: 0.97, useNativeDriver: true }).start();
  };
  const handlePressOut = () => {
    Animated.spring(scaleValue, { toValue: 1, useNativeDriver: true }).start();
  };

  const updateField = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: null }));
    }
  };

  const validate = () => {
    const next = {};

    if (!form.fullname.trim()) next.fullname = "Nama lengkap wajib diisi.";
    if (!form.email.trim()) next.email = "Email wajib diisi.";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = "Format email tidak valid.";

    if (!form.password) next.password = "Password wajib diisi.";
    else if (form.password.length < 6) next.password = "Password minimal 6 karakter.";

    if (form.confirmPassword !== form.password) {
      next.confirmPassword = "Konfirmasi password tidak sama.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;

    try {
      setLoading(true);
      const payload = {
        fullname: form.fullname.trim(),
        username: form.username.trim() || null,
        email: form.email.trim().toLowerCase(),
        password: form.password,
        phone: form.phone.trim() || null,
      };

      const result = await registerCustomer(payload);

      if (!result.success) {
        Alert.alert("Registrasi gagal", result.message);
        return;
      }

      Alert.alert(
        "Registrasi berhasil",
        "Akun Customer berhasil dibuat. Silakan login menggunakan email dan password kamu.",
        [{ text: "Lanjut Login", onPress: () => router.replace("/(auth)/login") }]
      );
    } catch (error) {
      Alert.alert(
        "Registrasi gagal",
        error.response?.data?.message || "Tidak dapat terhubung ke server."
      );
    } finally {
      setLoading(false);
    }
  };

  const emailValid = form.email.length > 0 && /^\S+@\S+\.\S+$/.test(form.email);
  const passwordsMatch = form.confirmPassword.length > 0 && form.password === form.confirmPassword;

  return (
    <View style={styles.container}>
      {/* Background Salju */}
      <LinearGradient
        colors={[PREMIUM.midnight, PREMIUM.midnightLight, PREMIUM.royal]}
        style={StyleSheet.absoluteFillObject}
      />
      <SnowLayer />

      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* HEADER: TOMBOL KEMBALI */}
          <FadeInSlide delay={100}>
            <Pressable style={styles.back} onPress={() => router.replace("/")}>
              <View style={styles.backIconBox}>
                <Ionicons name="arrow-back" size={20} color={PREMIUM.white} />
              </View>
              <Text style={styles.backText}>Kembali</Text>
            </Pressable>
          </FadeInSlide>

          {/* HEADER: LOGO & TITLE */}
          <FadeInSlide delay={200} style={styles.headerContainer}>
            <Float amplitude={4} duration={3000} style={styles.logoWrapper}>
              <LinearGradient colors={[PREMIUM.white, PREMIUM.royalSoft]} style={styles.logo}>
                <Ionicons name="person-add" size={28} color={PREMIUM.royal} />
              </LinearGradient>
            </Float>

            <Text style={styles.title}>Buat Akun Baru</Text>
            <Text style={styles.subtitle}>
              Daftar dan temukan pengalaman event terbaik bersama TicketVerse.
            </Text>
          </FadeInSlide>

          {/* FORM CARD */}
          <FadeInSlide delay={300} style={styles.formCardWrapper}>
            <View style={styles.formCard}>
              
              {/* FULLNAME */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="person-outline" label="Nama Lengkap" required />
                <View
                  style={[
                    styles.inputWrapper,
                    focusedInput === "fullname" && styles.inputWrapperFocused,
                    errors.fullname && styles.inputWrapperError,
                  ]}
                >
                  <Ionicons name="person-outline" size={20} color={focusedInput === "fullname" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="Masukkan nama lengkap"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.fullname}
                    onChangeText={(v) => updateField("fullname", v)}
                    onFocus={() => setFocusedInput("fullname")}
                    onBlur={() => setFocusedInput(null)}
                    autoCorrect={false}
                  />
                </View>
                <FieldError message={errors.fullname} />
              </View>

              {/* USERNAME */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="at-outline" label="Username" />
                <View style={[styles.inputWrapper, focusedInput === "username" && styles.inputWrapperFocused]}>
                  <Ionicons name="at-outline" size={20} color={focusedInput === "username" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="Masukkan username"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.username}
                    onChangeText={(v) => updateField("username", v)}
                    autoCapitalize="none"
                    onFocus={() => setFocusedInput("username")}
                    onBlur={() => setFocusedInput(null)}
                    autoCorrect={false}
                  />
                </View>
              </View>

              {/* EMAIL */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="mail-outline" label="Email" required />
                <View
                  style={[
                    styles.inputWrapper,
                    focusedInput === "email" && styles.inputWrapperFocused,
                    errors.email && styles.inputWrapperError,
                  ]}
                >
                  <Ionicons name="mail-outline" size={20} color={focusedInput === "email" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="nama@email.com"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.email}
                    onChangeText={(v) => updateField("email", v)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    onFocus={() => setFocusedInput("email")}
                    onBlur={() => setFocusedInput(null)}
                    autoCorrect={false}
                  />
                  {emailValid && <Ionicons name="checkmark-circle" size={20} color={PREMIUM.success} />}
                </View>
                <FieldError message={errors.email} />
              </View>

              {/* PHONE */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="call-outline" label="Nomor Telepon" />
                <View style={[styles.inputWrapper, focusedInput === "phone" && styles.inputWrapperFocused]}>
                  <Ionicons name="call-outline" size={20} color={focusedInput === "phone" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="Masukkan nomor telepon"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.phone}
                    onChangeText={(v) => updateField("phone", v)}
                    keyboardType="phone-pad"
                    onFocus={() => setFocusedInput("phone")}
                    onBlur={() => setFocusedInput(null)}
                  />
                </View>
              </View>

              {/* PASSWORD */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="lock-closed-outline" label="Password" required />
                <View
                  style={[
                    styles.inputWrapper,
                    focusedInput === "password" && styles.inputWrapperFocused,
                    errors.password && styles.inputWrapperError,
                  ]}
                >
                  <Ionicons name="lock-closed-outline" size={20} color={focusedInput === "password" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="Minimal 6 karakter"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.password}
                    onChangeText={(v) => updateField("password", v)}
                    secureTextEntry={!showPassword}
                    onFocus={() => setFocusedInput("password")}
                    onBlur={() => setFocusedInput(null)}
                  />
                  <Pressable onPress={() => setShowPassword(!showPassword)}>
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={PREMIUM.silver} />
                  </Pressable>
                </View>
                <PasswordStrength password={form.password} />
                <FieldError message={errors.password} />
              </View>

              {/* CONFIRM PASSWORD */}
              <View style={styles.fieldWrapper}>
                <FieldLabel icon="shield-checkmark-outline" label="Konfirmasi Password" required />
                <View
                  style={[
                    styles.inputWrapper,
                    focusedInput === "confirmPassword" && styles.inputWrapperFocused,
                    errors.confirmPassword && styles.inputWrapperError,
                  ]}
                >
                  <Ionicons name="shield-checkmark-outline" size={20} color={focusedInput === "confirmPassword" ? PREMIUM.royal : PREMIUM.silver} />
                  <TextInput
                    style={styles.input}
                    placeholder="Ulangi password"
                    placeholderTextColor={PREMIUM.silver}
                    value={form.confirmPassword}
                    onChangeText={(v) => updateField("confirmPassword", v)}
                    secureTextEntry={!showConfirmPassword}
                    onFocus={() => setFocusedInput("confirmPassword")}
                    onBlur={() => setFocusedInput(null)}
                  />
                  {passwordsMatch && <Ionicons name="checkmark-circle" size={20} color={PREMIUM.success} />}
                  <Pressable onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                    <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={20} color={PREMIUM.silver} />
                  </Pressable>
                </View>
                <FieldError message={errors.confirmPassword} />
              </View>

              {/* TERMS */}
              <View style={styles.termsRow}>
                <Ionicons name="information-circle" size={16} color={PREMIUM.royal} />
                <Text style={styles.termsText}>
                  Dengan mendaftar, kamu menyetujui{" "}
                  <Text style={styles.termsLink}>Syarat & Ketentuan</Text> serta{" "}
                  <Text style={styles.termsLink}>Kebijakan Privasi</Text> TicketVerse.
                </Text>
              </View>

              {/* TOMBOL DAFTAR */}
              <Animated.View style={{ transform: [{ scale: scaleValue }], marginTop: 24 }}>
                <Pressable
                  onPressIn={handlePressIn}
                  onPressOut={handlePressOut}
                  onPress={handleRegister}
                  disabled={loading}
                >
                  <LinearGradient
                    colors={loading ? ["#94A3B8", "#64748B"] : [PREMIUM.midnight, PREMIUM.royal]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.button}
                  >
                    {loading ? (
                      <ActivityIndicator color={PREMIUM.white} />
                    ) : (
                      <>
                        <Text style={styles.buttonText}>Buat Akun</Text>
                        <View style={styles.buttonArrow}>
                          <Ionicons name="arrow-forward" size={16} color={PREMIUM.royal} />
                        </View>
                      </>
                    )}
                  </LinearGradient>
                </Pressable>
              </Animated.View>

            </View>
          </FadeInSlide>

          {/* LOGIN LINK */}
          <FadeInSlide delay={400} style={styles.loginRow}>
            <Text style={styles.loginText}>Sudah punya akun? </Text>
            <Pressable onPress={() => router.replace("/(auth)/login")}>
              <View style={styles.loginLinkWrapper}>
                <Text style={styles.loginLink}>Masuk</Text>
                <Ionicons name="arrow-forward" size={14} color={PREMIUM.royal} />
              </View>
            </Pressable>
          </FadeInSlide>

          {/* FOOTER */}
          <FadeInSlide delay={500}>
            <View style={styles.footerRow}>
              <Ionicons name="shield-checkmark" size={14} color={PREMIUM.silver} />
              <Text style={styles.footer}>2026 TicketVerse. All rights reserved.</Text>
            </View>
          </FadeInSlide>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}


const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PREMIUM.midnight },
  content: { flexGrow: 1, padding: 24, paddingTop: 50, paddingBottom: 40 },

  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginBottom: 24,
  },
  backIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
  },
  backText: {
    color: PREMIUM.white,
    fontWeight: "800",
    fontSize: 13,
  },

  // --- HEADER ---
  headerContainer: { marginBottom: 28, alignItems: "center" },
  logoWrapper: { marginBottom: 20 },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  title: {
    fontSize: 32,
    color: PREMIUM.white,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 38,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 22,
    color: PREMIUM.silver,
    fontWeight: "500",
    textAlign: "center",
    marginTop: 8,
    maxWidth: "85%",
  },

  // --- FORM CARD ---
  formCardWrapper: {
    shadowColor: PREMIUM.midnight,
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.25,
    shadowRadius: 30,
    elevation: 15,
  },
  formCard: {
    backgroundColor: PREMIUM.surface,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: PREMIUM.silverLight,
  },

  // --- FIELDS ---
  fieldWrapper: { marginTop: 16 },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 10,
  },
  label: {
    fontSize: 11,
    fontWeight: "900",
    color: PREMIUM.midnight,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  labelRequired: { color: PREMIUM.danger },

  inputWrapper: {
    height: 56,
    borderWidth: 1.5,
    borderColor: PREMIUM.silverLight,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: PREMIUM.bg,
    gap: 12,
  },
  inputWrapperFocused: {
    borderColor: PREMIUM.royal,
    backgroundColor: PREMIUM.royalLight,
    shadowColor: PREMIUM.royal,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  inputWrapperError: {
    borderColor: PREMIUM.danger,
    backgroundColor: "#FEF2F2",
  },
  input: {
    flex: 1,
    color: PREMIUM.midnight,
    fontSize: 14,
    outlineStyle: "none",
    fontWeight: "600",
  },

  errorRow: { flexDirection: "row", alignItems: "center", gap: 5, marginTop: 8 },
  errorText: { color: PREMIUM.danger, fontSize: 11, fontWeight: "600" },

  strengthRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 10 },
  strengthBars: { flex: 1, flexDirection: "row", gap: 4 },
  strengthBar: { flex: 1, height: 4, borderRadius: 2 },
  strengthText: { fontSize: 10, fontWeight: "900", letterSpacing: 0.5 },

  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 22,
    padding: 14,
    backgroundColor: PREMIUM.royalLight,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: PREMIUM.royalSoft,
  },
  termsText: { flex: 1, fontSize: 11, lineHeight: 18, color: PREMIUM.text, fontWeight: "500" },
  termsLink: { color: PREMIUM.royal, fontWeight: "900" },

  // --- BUTTON ---
  button: {
    height: 58,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
    shadowColor: PREMIUM.midnight,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  buttonText: { color: PREMIUM.white, fontWeight: "900", fontSize: 16, letterSpacing: 0.5 },
  buttonArrow: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: PREMIUM.white,
    alignItems: "center",
    justifyContent: "center",
  },

  // --- FOOTER ---
  loginRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 32, zIndex: 2 },
  loginText: { color: PREMIUM.silver, fontSize: 13, fontWeight: "500" },
  loginLinkWrapper: { flexDirection: "row", alignItems: "center", gap: 4 },
  loginLink: { color: PREMIUM.white, fontWeight: "900", fontSize: 13 },

  footerRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 40, zIndex: 2 },
  footer: { color: PREMIUM.silver, fontSize: 11, fontWeight: "500", letterSpacing: 0.5 },
});