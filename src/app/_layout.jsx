import { Stack, useRouter, useNavigation } from "expo-router";
import { StyleSheet, TouchableOpacity, Image } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState, useLayoutEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../utils/firebaseConfig";
import 'react-native-get-random-values';
import { ThemeProvider, useTheme } from "../contexts/ThemeContext";
import { Ionicons } from '@expo/vector-icons';
import { Colors } from "../constants/Colors";
import { UserProvider, useUser } from "../contexts/UserContexts";

const AppLayout = () => {
  const { theme } = useTheme();
  const router = useRouter();
  const navigation = useNavigation();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const themeColors = Colors[theme] ?? Colors.light;

  const { userData } = useUser();
  const profilePhotoUrl = userData?.profilePhoto;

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

      if (user && isAuthRoute) {
        router.replace("/");
      } else if (!user && !isAuthRoute) {
        router.replace("/login");
      }
    }
  }, [user, loading, router.pathname]);

  // 🛠 Force update the headerRight when profilePhotoUrl changes
  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity
          onPress={() => router.push({ pathname: "/settings", params: { backTitle: "Back" } })}
          style={{ marginRight: 16 }}
        >
          {profilePhotoUrl ? (
            <Image
              source={{ uri: profilePhotoUrl }}
              style={{ width: 28, height: 28, borderRadius: 14 }}
            />
          ) : (
            <Ionicons name="person-circle-outline" size={28} color={themeColors.iconColor} />
          )}
        </TouchableOpacity>
      ),
    });
  }, [profilePhotoUrl, navigation]);

  if (loading) return null;

  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: themeColors.navBackground },
          headerTintColor: themeColors.title,
          headerTitleStyle: { fontWeight: 'bold' },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="create-match" options={{ title: "Create Match", headerBackTitle: "Home" }} />
        <Stack.Screen name="preferences" options={{ title: "Preferences", headerBackTitle: "Home" }} />
        <Stack.Screen name="search" options={{ title: "Search Results", headerBackTitle: "Find" }} />
        <Stack.Screen name="login" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="register" options={{ headerShown: false, gestureEnabled: false }} />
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
      <UserProvider>
        <AppLayout />
      </UserProvider>
    </ThemeProvider>
  );
};

export default RootLayout;