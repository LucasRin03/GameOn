import { FlatList, StyleSheet, TextInput, View, Animated, RefreshControl, ActivityIndicator, TouchableOpacity, Text } from "react-native";
import { useEffect, useState, useRef, useCallback } from "react";
import { useFocusEffect } from 'expo-router';
import { collection, onSnapshot, doc, getDoc, query, where, getDocs } from "firebase/firestore";
import { useRouter } from "expo-router";
import { auth, db } from "../../utils/firebaseConfig";
import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";
import { useTheme } from "../../contexts/ThemeContext";
import ChatCard from "../../components/ChatCard";
import { Ionicons } from '@expo/vector-icons';

const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

const Messages = () => {
  const [chats, setChats] = useState([]);
  const [friends, setFriends] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("chats"); // "chats" or "friends"
  const router = useRouter();
  const currentUser = auth.currentUser;
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";
  const scrollY = useRef(new Animated.Value(0)).current;

  const bgColor = isDark ? "#000" : "#E0F2FE";
  const textColor = isDark ? "#fff" : "#1a1a1a";
  const inputBg = isDark ? "#1c1b29" : "#FFFFFF";
  const searchBg = isDark ? "#1c1b29" : "#FFFFFF";
  const mutedText = isDark ? "#aaa" : "#6B7280";
  const borderColor = isDark ? "#333" : "#E5E7EB";
  const containerBg = isDark ? "#000" : "#E0F2FE";

  useEffect(() => {
    if (!currentUser?.uid) return;

    // Fetch friends
    fetchFriends();

    const unsub = onSnapshot(collection(db, "messages"), async (snapshot) => {
      const chatPromises = snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        const { lastMessage, timestamp, participants } = data;

        if (!participants?.includes(currentUser.uid)) return null;

        const otherUserId = participants.find((uid) => uid !== currentUser.uid);
        if (!otherUserId) return null;

        try {
          const userDoc = await getDoc(doc(db, "users", otherUserId));
          const userData = userDoc.exists() ? userDoc.data() : {};

          const displayName = userData.displayName || "Unknown";
          const name = displayName
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(" ");

          const profileURL = userData.profilePhoto || `https://i.pravatar.cc/100?u=${otherUserId}`;

          return {
            id: docSnap.id,
            lastMessage,
            timestamp,
            user: {
              id: otherUserId,
              name,
              profilePic: { uri: profileURL },
            },
          };
        } catch (err) {
          console.error("Error fetching user for chat:", err);
          return null;
        }
      });

      const resolvedChats = (await Promise.all(chatPromises)).filter(Boolean);
      resolvedChats.sort((a, b) => b.timestamp?.seconds - a.timestamp?.seconds);

      setChats(resolvedChats);
      setLoading(false);
    });

    return () => unsub();
  }, []);

  // Refresh friends when screen is focused
  useFocusEffect(
    useCallback(() => {
      fetchFriends();
    }, [])
  );

  const fetchFriends = async () => {
    try {
      if (!currentUser?.uid) {
        console.log('❌ No current user for fetching friends');
        return;
      }

      console.log('🔍 Fetching friends for user:', currentUser.uid);

      // Get accepted friendships
      const friendshipsQuery = query(
        collection(db, 'friendships'),
        where('users', 'array-contains', currentUser.uid),
        where('status', '==', 'friends')
      );
      
      const friendshipsSnapshot = await getDocs(friendshipsQuery);
      console.log('📊 Found', friendshipsSnapshot.size, 'friendships');
      
      const friendPromises = friendshipsSnapshot.docs.map(async (friendshipDoc) => {
        const friendshipData = friendshipDoc.data();
        console.log('🤝 Processing friendship:', friendshipData);
        
        const friendId = friendshipData.users.find(id => id !== currentUser.uid);
        
        if (!friendId) {
          console.log('❌ No friend ID found in friendship');
          return null;
        }
        
        console.log('👤 Fetching user data for friend:', friendId);
        
        try {
          const friendDoc = await getDoc(doc(db, 'users', friendId));
          if (!friendDoc.exists()) {
            console.log('❌ Friend document does not exist:', friendId);
            return null;
          }
          
          const friendData = friendDoc.data();
          console.log('📝 Friend data:', friendData);
          
          const displayName = friendData.displayName || friendData.username || "Unknown";
          const name = displayName
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(" ");

          const friend = {
            id: friendId,
            name,
            profilePic: { uri: friendData.profilePhoto || `https://i.pravatar.cc/100?u=${friendId}` },
            lastSeen: friendData.lastSeen || null,
            status: friendData.status || 'offline'
          };
          
          console.log('✅ Created friend object:', friend);
          return friend;
        } catch (error) {
          console.error('❌ Error fetching friend data for', friendId, ':', error);
          return null;
        }
      });
      
      const resolvedFriends = (await Promise.all(friendPromises)).filter(Boolean);
      console.log('👥 Final friends list:', resolvedFriends);
      setFriends(resolvedFriends);
    } catch (error) {
      console.error('❌ Error fetching friends:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    if (activeTab === "friends") {
      await fetchFriends();
    }
    // The real-time listener will automatically update chat data
    setTimeout(() => setRefreshing(false), 1000);
  };

  const handleMessagePress = (user) => {
    router.push({
      pathname: `/chat/${user.id}`,
      params: {
        name: user.name,
        profilePic: user.profilePic?.uri ?? user.profilePic,
      },
    });
  };

  const filteredChats = chats.filter((chat) =>
    chat.user.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredFriends = friends.filter((friend) =>
    friend.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const renderChatItem = ({ item }) => (
    <ChatCard
      user={item.user}
      lastMessage={item.lastMessage}
      timestamp={item.timestamp}
      onMessagePress={handleMessagePress}
    />
  );

  const renderFriendItem = ({ item }) => {
    // Check if there's an existing conversation with this friend
    const existingChat = chats.find(chat => chat.user.id === item.id);
    
    return (
      <ChatCard
        user={item}
        lastMessage={existingChat?.lastMessage || null}
        timestamp={existingChat?.timestamp || null}
        onMessagePress={handleMessagePress}
        isFriend={true}
      />
    );
  };

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 50],
    outputRange: [1, 0.9],
    extrapolate: 'clamp',
  });

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <ThemedText style={[styles.loadingText, { color: mutedText }]}>
            Loading conversations...
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
      {/* Header with title */}
      <Animated.View style={[
        styles.headerContainer,
        {
          opacity: headerOpacity,
          backgroundColor: bgColor,
        }
      ]}>
        <ThemedText style={[styles.headerTitle, { color: textColor }]}>
          Messages
        </ThemedText>
        <ThemedText style={[styles.headerSubtitle, { color: mutedText }]}>
          {activeTab === "chats" 
            ? `${filteredChats.length} conversation${filteredChats.length !== 1 ? 's' : ''}` 
            : `${filteredFriends.length} friend${filteredFriends.length !== 1 ? 's' : ''}`
          }
        </ThemedText>
      </Animated.View>

      {/* Tabs */}
      <View style={[styles.tabsContainer, { backgroundColor: bgColor }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            { backgroundColor: activeTab === "chats" ? "#007AFF" : (isDark ? "#1a1a1a" : "#FFFFFF") }
          ]}
          onPress={() => setActiveTab("chats")}
        >
          <Ionicons 
            name="chatbubbles" 
            size={18} 
            color={activeTab === "chats" ? "#fff" : mutedText} 
          />
          <Text style={[
            styles.tabText,
            { color: activeTab === "chats" ? "#fff" : mutedText }
          ]}>
            Chats
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabButton,
            { backgroundColor: activeTab === "friends" ? "#007AFF" : (isDark ? "#1a1a1a" : "#FFFFFF") }
          ]}
          onPress={() => setActiveTab("friends")}
        >
          <Ionicons 
            name="people" 
            size={18} 
            color={activeTab === "friends" ? "#fff" : mutedText} 
          />
          <Text style={[
            styles.tabText,
            { color: activeTab === "friends" ? "#fff" : mutedText }
          ]}>
            Friends
          </Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar */}
      <Animated.View style={[
        styles.searchContainer,
        {
          backgroundColor: bgColor,
        }
      ]}>
        <View style={[styles.searchInputContainer, {
          borderColor,
          backgroundColor: searchBg,
          shadowColor: isDark ? '#000' : '#007AFF',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.3 : 0.1,
          shadowRadius: 8,
          elevation: 3,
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

      {/* Content */}
      {activeTab === "chats" ? (
        filteredChats.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={[styles.emptyIconContainer, { backgroundColor: isDark ? '#1a1a1a' : '#F3F4F6' }]}>
              <Ionicons name="chatbubble-ellipses-outline" size={48} color={mutedText} />
            </View>
            <ThemedText style={[styles.noChats, { color: textColor }]}>
              No Messages Yet
            </ThemedText>
            <ThemedText style={[styles.noChatsSubtext, { color: mutedText }]}>
              Start a conversation with your friends!
            </ThemedText>
          </View>
        ) : (
          <AnimatedFlatList
            data={filteredChats}
            keyExtractor={(item) => item.id}
            renderItem={renderChatItem}
            contentContainerStyle={[styles.listContainer, { backgroundColor: bgColor }]}
            style={{ backgroundColor: bgColor }}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#007AFF"
                colors={["#007AFF"]}
              />
            }
          />
        )
      ) : (
        filteredFriends.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={[styles.emptyIconContainer, { 
              backgroundColor: isDark ? 'rgba(0, 122, 255, 0.1)' : 'rgba(0, 122, 255, 0.08)',
              borderWidth: 2,
              borderColor: isDark ? 'rgba(0, 122, 255, 0.2)' : 'rgba(0, 122, 255, 0.15)',
            }]}>
              <Ionicons name="people-outline" size={48} color="#007AFF" />
            </View>
            <ThemedText style={[styles.noChats, { color: textColor }]}>
              No Friends Yet
            </ThemedText>
            <ThemedText style={[styles.noChatsSubtext, { color: mutedText }]}>
              Add friends from the Players tab to start chatting and playing tennis together!
            </ThemedText>
          </View>
        ) : (
          <AnimatedFlatList
            data={filteredFriends}
            keyExtractor={(item) => item.id}
            renderItem={renderFriendItem}
            contentContainerStyle={[styles.listContainer, { backgroundColor: bgColor }]}
            style={{ backgroundColor: bgColor }}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { y: scrollY } } }],
              { useNativeDriver: true }
            )}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#007AFF"
                colors={["#007AFF"]}
              />
            }
          />
        )
      )}
    </ThemedView>
  );
};

export default Messages;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  headerContainer: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 15,
    marginTop: 2,
    fontWeight: '500',
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginRight: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '600',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    zIndex: 1,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 48,
  },
  searchIcon: {
    marginRight: 10,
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
    paddingHorizontal: 20,
    paddingTop: 8,
    minHeight: '100%',
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  noChats: {
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  noChatsSubtext: {
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
    fontWeight: '400',
  },
});