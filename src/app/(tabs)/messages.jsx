// ✅ FIXED VERSION OF MESSAGES.JSX
import { FlatList, StyleSheet, TextInput } from "react-native";
import { useEffect, useState } from "react";
import { collection, onSnapshot, doc, getDoc } from "firebase/firestore";
import { useRouter } from "expo-router";
import { auth, db } from "../../utils/firebaseConfig";
import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";
import { useTheme } from "../../contexts/ThemeContext";
import ChatCard from "../../components/ChatCard";

const Messages = () => {
  const [chats, setChats] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const router = useRouter();
  const currentUser = auth.currentUser;
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";

  const bgColor = isDark ? "#000" : "#EDECF3";
  const textColor = isDark ? "#fff" : "#000";
  const inputBg = isDark ? "#1c1b29" : "#fff";
  const mutedText = isDark ? "#aaa" : "#555";

  useEffect(() => {
    if (!currentUser?.uid) return;

    const unsub = onSnapshot(collection(db, "messages"), async (snapshot) => {
      const chatPromises = snapshot.docs.map(async (docSnap) => {
        const data = docSnap.data();
        const { lastMessage, timestamp, participants } = data;

        if (!participants?.includes(currentUser.uid)) return null;

        const otherUserId = participants.find((uid) => uid !== currentUser.uid);
        if (!otherUserId) return null;

        // 🔍 Fetch receiver's user data directly from Firestore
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
    });

    return () => unsub();
  }, []);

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

  const renderItem = ({ item }) => (
    <ChatCard
      user={item.user}
      lastMessage={item.lastMessage}
      timestamp={item.timestamp}
      onMessagePress={handleMessagePress}
    />
  );

  return (
    <ThemedView style={styles.container}>
      <TextInput
        style={[
          styles.searchInput,
          {
            backgroundColor: inputBg,
            color: textColor,
            borderColor: isDark ? "#444" : "#ccc",
          },
        ]}
        placeholder="Search players"
        placeholderTextColor={mutedText}
        value={searchTerm}
        onChangeText={setSearchTerm}
      />
      {filteredChats.length === 0 ? (
        <ThemedText style={[styles.noChats, { color: mutedText }]}>No new messages{"\n"}Start a conversation to see chats here!</ThemedText>
      ) : (
        <FlatList
          data={filteredChats}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
        />
      )}
    </ThemedView>
  );
};

export default Messages;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  searchInput: {
    padding: 10,
    borderWidth: 1,
    borderRadius: 10,
    marginBottom: 16,
  },
  noChats: {
    textAlign: "center",
    marginTop: 100,
    fontSize: 16,
  },
});