import { FlatList, StyleSheet, TextInput, View, Animated } from "react-native";
import { useEffect, useState, useRef } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { useRouter } from "expo-router";
import { auth, db } from "../../utils/firebaseConfig";
import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";
import { useTheme } from "../../contexts/ThemeContext";
import PlayerCard from "../../components/PlayerCard";
import { Ionicons } from '@expo/vector-icons';

// Create animated FlatList component
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

const Messages = () => {
  const [chats, setChats] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const router = useRouter();
  const currentUser = auth.currentUser;
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";
  const scrollY = useRef(new Animated.Value(0)).current;

  const bgColor = isDark ? "#000" : "#E0F2FE";  // Light blue background
  const textColor = isDark ? "#fff" : "#000";
  const inputBg = isDark ? "#1c1b29" : "#E0F2FE"; // Match the blue background
  const searchBg = isDark ? "#1c1b29" : "#F0F9FF"; // Lighter blue for search input
  const mutedText = isDark ? "#aaa" : "#666";
  const borderColor = isDark ? "#333" : "#BFE7FF"; // Light blue border
  const containerBg = isDark ? "#000" : "#F0F9FF"; // Container background

  useEffect(() => {
    if (!currentUser?.uid) return;

    const unsub = onSnapshot(collection(db, "messages"), (snapshot) => {
      const chatData = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          const { lastMessage, timestamp, participants, userPreview } = data;

          if (!participants?.includes(currentUser.uid)) return null;

          return {
            id: docSnap.id,
            lastMessage,
            timestamp,
            user: {
              id: userPreview?.id || "unknown",
              name: userPreview?.name || "Unknown",
              profilePic: userPreview?.profilePic || "",
            },
          };
        })
        .filter(Boolean)
        .sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds);

      setChats(chatData);
    });

    return () => unsub();
  }, []);

  const handleMessagePress = (user) => {
    router.push({
      pathname: `/chat/${user.id}`,
      params: {
        name: user.name,
        profilePic: user.profilePic,
      },
    });
  };

  const filteredChats = chats.filter((chat) =>
    chat.user.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const renderItem = ({ item }) => (
    <PlayerCard
      user={{
        id: item.user.id,
        name: item.user.name,
        profilePic: item.user.profilePic,
        lastMessage: item.lastMessage,
      }}
      onMessagePress={handleMessagePress}
    />
  );

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 50],
    outputRange: [1, 0.9],
    extrapolate: 'clamp',
  });

  const renderEmptyState = () => (
    <View style={styles.emptyStateContainer}>
      <Ionicons 
        name="chatbubble-ellipses-outline" 
        size={80} 
        color={mutedText} 
      />
      <ThemedText style={[styles.noChats, { color: mutedText }]}>
        No Messages Yet
      </ThemedText>
      <ThemedText style={[styles.noChatsSubtext, { color: mutedText }]}>
        Start a match to connect with players and begin chatting!
      </ThemedText>
    </View>
  );

  return (
    <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
      <Animated.View style={[
        styles.searchContainer,
        { 
          opacity: headerOpacity, 
          backgroundColor: inputBg
        }
      ]}>
        <View style={[styles.searchInputContainer, { 
          borderColor,
          backgroundColor: searchBg
        }]}>
          <Ionicons name="search" size={20} color={mutedText} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: textColor }]}
            placeholder="Search conversations"
            placeholderTextColor={mutedText}
            value={searchTerm}
            onChangeText={setSearchTerm}
          />
          {searchTerm.length > 0 && (
            <Ionicons
              name="close-circle"
              size={20}
              color={mutedText}
              style={styles.clearIcon}
              onPress={() => setSearchTerm('')}
            />
          )}
        </View>
      </Animated.View>

      {filteredChats.length === 0 ? (
        <View style={[styles.emptyStateContainer, { backgroundColor: bgColor }]}>
          <Ionicons 
            name="chatbubble-ellipses-outline" 
            size={80} 
            color={mutedText} 
          />
          <ThemedText style={[styles.noChats, { color: mutedText }]}>
            No Messages Yet
          </ThemedText>
          <ThemedText style={[styles.noChatsSubtext, { color: mutedText }]}>
            Start a match to connect with players and begin chatting!
          </ThemedText>
        </View>
      ) : (
        <AnimatedFlatList
          data={filteredChats}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContainer,
            { backgroundColor: bgColor }
          ]}
          style={{ backgroundColor: bgColor }}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true }
          )}
          showsVerticalScrollIndicator={false}
        />
      )}
    </ThemedView>
  );
};

export default Messages;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 12,
    zIndex: 1,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  clearIcon: {
    padding: 4,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  listContainer: {
    padding: 16,
    paddingTop: 8,
    minHeight: '100%',
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  noChats: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 8,
    textAlign: 'center',
  },
  noChatsSubtext: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
    opacity: 0.8,
    maxWidth: 280,
  },
});