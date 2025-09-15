import { Tabs } from "expo-router/tabs";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../contexts/ThemeContext";
import { Colors } from "../../constants/Colors";
import { TouchableOpacity, View, Text } from "react-native";
import { useRouter } from "expo-router";
import { useUser } from "../../contexts/UserContext";
import { Image as ExpoImage } from 'expo-image';
import { useState, useEffect } from 'react';
import { auth, db } from '../../utils/firebaseConfig';
import { collection, query, where, onSnapshot } from 'firebase/firestore'; 

export default function TabsLayout() {
  const { theme } = useTheme();
  const themeColors = Colors[theme] ?? Colors.light;
  const router = useRouter();
  const { userData } = useUser();
  const profilePhoto = userData?.profilePhoto;
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);

  // Real-time listener for pending friend requests
  useEffect(() => {
    const currentUserId = auth.currentUser?.uid;
    if (!currentUserId) return;

    const friendshipsQuery = query(
      collection(db, 'friendships'),
      where('users', 'array-contains', currentUserId),
      where('status', '==', 'pending')
    );

    const unsubscribe = onSnapshot(friendshipsQuery, (snapshot) => {
      // Filter to only count incoming requests (not outgoing)
      const incomingRequests = snapshot.docs.filter(doc => {
        const data = doc.data();
        return data.requestedBy !== currentUserId;
      });
      
      setPendingRequestsCount(incomingRequests.length);
    });

    return () => unsubscribe();
  }, []);

  const renderProfileIcon = () => (
    <TouchableOpacity
      onPress={() => router.push("/settings")}
      style={{ marginRight: 16, position: 'relative' }}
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
      
      {/* Notification Badge */}
      {pendingRequestsCount > 0 && (
        <View style={{
          position: 'absolute',
          top: -4,
          right: -4,
          backgroundColor: '#FF3B30',
          borderRadius: 10,
          minWidth: 20,
          height: 20,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 6,
          borderWidth: 2,
          borderColor: themeColors.background,
        }}>
          <Text style={{
            color: '#fff',
            fontSize: 12,
            fontWeight: 'bold',
            lineHeight: 14,
          }}>
            {pendingRequestsCount > 9 ? '9+' : pendingRequestsCount}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: themeColors.background,
        },
        headerTitleStyle: {
          color: themeColors.text,
        },
        headerRight: renderProfileIcon,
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