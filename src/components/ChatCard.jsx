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

const ChatCard = ({ user, lastMessage, timestamp, onMessagePress, isFriend = false }) => {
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
        <View style={styles.nameContainer}>
          <Text style={styles.name}>{formatName(user.name)}</Text>
          {isFriend && (
            <View style={styles.friendBadge}>
              <Text style={styles.friendBadgeText}>Friend</Text>
            </View>
          )}
        </View>
        <Text style={[styles.message, isFriend && styles.friendMessage]} numberOfLines={1}>
          {lastMessage || (isFriend ? "Tap to start chatting" : "Start chatting!")}
        </Text>
      </View>
      <View style={styles.meta}>
        {!isFriend && <Text style={styles.time}>{formatTimeAgo(timestamp)}</Text>}
        <View style={[styles.iconContainer, isFriend && styles.friendIconContainer]}>
          <Ionicons 
            name={isFriend ? "paper-plane-outline" : "chatbubble-outline"} 
            size={isFriend ? 18 : 20} 
            color="#007AFF" 
          />
        </View>
        {isFriend && (
          <Text style={styles.friendStatus}>
            {timestamp ? formatTimeAgo(timestamp) : "Tap to chat"}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

export default ChatCard;

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    alignItems: "center",
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: 16,
    borderWidth: 2,
    borderColor: '#F0F0F0',
  },
  info: {
    flex: 1,
    paddingRight: 12,
  },
  nameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  name: {
    fontWeight: "600",
    fontSize: 16,
    color: "#1a1a1a",
    flex: 1,
  },
  friendBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  friendBadgeText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  message: {
    fontSize: 14,
    color: "#666",
    marginTop: 2,
    lineHeight: 18,
  },
  friendMessage: {
    color: "#6B7280",
    fontWeight: "500",
  },
  meta: {
    alignItems: "center",
    gap: 6,
    minWidth: 60,
  },
  time: {
    fontSize: 12,
    color: "#999",
    textAlign: "center",
  },
  iconContainer: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 122, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 36,
    minHeight: 36,
  },
  friendIconContainer: {
    backgroundColor: 'rgba(0, 122, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.2)',
  },
  friendStatus: {
    fontSize: 11,
    color: "#6B7280",
    fontWeight: "500",
    textAlign: "center",
    marginTop: 2,
  },
});