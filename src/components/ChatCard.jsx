import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

const formatTimeAgo = (timestamp) => {
  const now = Date.now();
  const time = timestamp?.seconds ? timestamp.seconds * 1000 : 0;
  const diff = now - time;

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
};

const formatName = (name) => {
    if (!name || typeof name !== "string") return "Unknown";
    return name
      .split(" ")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  };

const ChatCard = ({ user, lastMessage, timestamp, onMessagePress }) => {
  const fallbackPic = `https://i.pravatar.cc/100?u=${user.id || "default"}`;
  const profileSource =
    typeof user.profilePic === "string"
        ? { uri: user.profilePic }
        : user.profilePic?.uri
        ? user.profilePic
        : { uri: fallbackPic };

  return (
    <TouchableOpacity style={styles.card} onPress={() => onMessagePress(user)}>
      <Image source={profileSource} style={styles.avatar} />
      <View style={styles.info}>
        <Text style={styles.name}>{formatName(user.name)}</Text>
        <Text style={styles.message} numberOfLines={1}>
          {lastMessage || "Start chatting!"}
        </Text>
      </View>
      <View style={styles.meta}>
        <Text style={styles.time}>{formatTimeAgo(timestamp)}</Text>
        <Ionicons name="chatbubble-outline" size={20} color="#007AFF" />
      </View>
    </TouchableOpacity>
  );
};

export default ChatCard;

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    alignItems: "center",
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    fontWeight: "bold",
    fontSize: 16,
  },
  message: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
  },
  meta: {
    alignItems: "flex-end",
    gap: 4,
  },
  time: {
    fontSize: 12,
    color: "#999",
  },
});