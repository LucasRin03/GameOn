import { Stack, useRouter } from "expo-router";
import { StyleSheet, TouchableOpacity } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import 'react-native-get-random-values';
import { ThemeProvider, useTheme } from "../contexts/ThemeContext";
import { Ionicons } from '@expo/vector-icons';
import { Colors } from "../constants/Colors";

const AppLayout = () => {
  const { theme } = useTheme();
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const themeColors = Colors[theme] ?? Colors.light;

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading) {
      const currentPath = router.pathname;
      const isAuthRoute = currentPath === "/login" || currentPath === "/register";
      if (user) {
        if (isAuthRoute) {
          router.replace("/");
        }
      } else {
        if (!isAuthRoute) {
          router.replace("/login");
        }
      }
    }
  }, [user, loading, router.pathname]);

  if (loading) {
    return null;
  }

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: themeColors.navBackground },
          headerTintColor: themeColors.title,
          headerTitleStyle: { fontWeight: 'bold' },
          headerRight: () => {
            const pathname = router.pathname;
            const backTitleMap = {
              "/": "Home",
              "/find-matches": "Find Matches",
              "/players": "Players",
              "/messages": "Messages"
            };
            const backTitle = backTitleMap[pathname] ?? "Back";
          
            return (
              <TouchableOpacity
                onPress={() => router.push({ pathname: "/settings", params: { backTitle } })}
                style={{ marginRight: 16 }}
              >
                <Ionicons name="person-circle-outline" size={28} color={themeColors.iconColor} />
              </TouchableOpacity>
            );
          }
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false, // ✅ hide "(tabs)" header completely
          }}
        />
        <Stack.Screen
          name="create-match"
          options={{
            title: "Create Match",
            headerBackTitle: "Home" // ✅ back arrow text says "Home"
          }}
        />
        <Stack.Screen
          name="preferences"
          options={{
            title: "Preferences",
            headerBackTitle: "Home"
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            title: "Search Results",
            headerBackTitle: "Find"
          }}
        />
        <Stack.Screen
          name="login"
          options={{
            headerShown: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="register"
          options={{
            headerShown: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
            name="settings"
            options={({ route }) => ({
            title: "Settings",
            headerBackTitle: route.params?.backTitle ?? "Back",
            headerRight: () => null,
            })}
        />
      </Stack>
    </>
  );
};

const RootLayout = () => {
  return (
    <ThemeProvider>
      <AppLayout />
    </ThemeProvider>
  );
};

export default RootLayout;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff"
  },
  content: {
    flex: 1
  },
  footer: {
    padding: 10,
    backgroundColor: "#f5f5f5",
    borderTopWidth: 1,
    borderTopColor: "#ddd"
  },
  footerText: {
    textAlign: "center",
    color: "#666"
  }
});