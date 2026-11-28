
import React from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

const COLORS = {
  background: "#FFFFFF",
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar
        style="dark"
        backgroundColor={COLORS.background}
        translucent={false}
      />

      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          contentStyle: {
            backgroundColor: COLORS.background,
          },
          gestureEnabled: true,
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="(auth)"
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false,
          }}
        />

        <Stack.Screen name="bookings" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="checkout" />
        <Stack.Screen name="events" />
        <Stack.Screen name="my-tickets" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="payment" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="reviews" />
      </Stack>
    </SafeAreaProvider>
  );
}
