import { FlatList, StyleSheet, TextInput } from "react-native";
import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { useRouter } from "expo-router";
import { auth, db } from "../../utils/firebaseConfig";
import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";
import { useTheme } from "../../contexts/ThemeContext";
import PlayerCard from "../../components/PlayerCard";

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
        <ThemedText style={[styles.noChats, { color: mutedText }]}>
          No new messages{"\n"}Start a conversation to see chats here!
        </ThemedText>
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