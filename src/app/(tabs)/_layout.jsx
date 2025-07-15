import { Tabs } from "expo-router/tabs";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../contexts/ThemeContext";
import { Colors } from "../../constants/Colors";
import { TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { useUser } from "../../contexts/UserContext";
import { Image as ExpoImage } from 'expo-image'; 

export default function TabsLayout() {
  const { theme } = useTheme();
  const themeColors = Colors[theme] ?? Colors.light;
  const router = useRouter();
  const { userData } = useUser();
  const profilePhoto = userData?.profilePhoto;

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: themeColors.background,
        },
        headerTitleStyle: {
          color: themeColors.text,
        },
        headerRight: () => (
          <TouchableOpacity
            onPress={() => router.push("/settings")}
            style={{ marginRight: 16 }}
          >
            {profilePhoto ? (
              <ExpoImage
                source={{ uri: profilePhoto }}
                style={{ width: 28, height: 28, borderRadius: 14 }}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
            ) : (
              <Ionicons
                name="person-circle-outline"
                size={28}
                color={themeColors.iconColor}
              />
            )}
          </TouchableOpacity>
        ),
        tabBarStyle: {
          backgroundColor: '#fff',
          borderTopWidth: 1,
          borderTopColor: "#e0e0e0",
          height: 70,
          paddingTop: 6,
        },
        tabBarShowLabel: false,
        tabBarActiveTintColor: "#007AFF",
        tabBarInactiveTintColor: "#888",
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color }) => (
            <Ionicons name="home-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: "Communities",
          tabBarIcon: ({ color }) => (
            <Ionicons name="share-social-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="players"
        options={{
          title: "Players",
          tabBarIcon: ({ color }) => (
            <Ionicons name="people-outline" size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          tabBarIcon: ({ color }) => (
            <Ionicons name="chatbubble-outline" size={24} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}