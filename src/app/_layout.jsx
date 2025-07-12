import { Stack, useRouter } from "expo-router";
import { StyleSheet, TouchableOpacity } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../utils/firebaseConfig";
import { doc, getDoc, updateDoc } from 'firebase/firestore';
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
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          // Check if user has completed onboarding
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          
          if (!userDoc.exists()) {
            // If user document doesn't exist, create it
            await updateDoc(doc(db, 'users', currentUser.uid), {
              email: currentUser.email,
              createdAt: new Date().toISOString(),
              isOnboardingComplete: false
            });
            router.replace('/onboarding');
            return;
          }

          const userData = userDoc.data();
          
          // Handle existing users who don't have the isOnboardingComplete flag
          if (userData.isOnboardingComplete === undefined) {
            // If user has some profile data, consider them as completed onboarding
            if (userData.skillLevel || userData.preferredDistricts) {
              await updateDoc(doc(db, 'users', currentUser.uid), {
                isOnboardingComplete: true,
                updatedAt: new Date().toISOString()
              });
            } else {
              await updateDoc(doc(db, 'users', currentUser.uid), {
                isOnboardingComplete: false,
                updatedAt: new Date().toISOString()
              });
              router.replace('/onboarding');
              return;
            }
          } else if (userData.isOnboardingComplete === false) {
            router.replace('/onboarding');
            return;
          }
        } catch (error) {
          console.error('Error checking user profile:', error);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!loading) {
      const currentPath = router.pathname;
      const isAuthRoute = currentPath === "/login" || currentPath === "/register";
      const isOnboardingRoute = currentPath === "/onboarding";
      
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
      <StatusBar style={theme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: themeColors.background,
          },
          headerTintColor: themeColors.text,
          headerTitleStyle: {
            color: themeColors.text,
          },
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push('/settings')}
              style={{ marginRight: 15 }}
            >
              <Ionicons
                name="settings-outline"
                size={24}
                color={themeColors.text}
              />
            </TouchableOpacity>
          ),
        }}
      >
        <Stack.Screen
          name="(tabs)"
          options={{
            headerShown: false, 
          }}
        />
        <Stack.Screen
          name="create-match"
          options={{
            title: "Create Match",
            headerBackTitle: "Home" 
          }}
        />
        <Stack.Screen
          name="onboarding"
          options={{
            headerShown: false,
            gestureEnabled: false,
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
        <Stack.Screen
          name="edit-profile"
          options={{
            title: "Edit Profile",
            headerBackTitle: "Settings"
          }}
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