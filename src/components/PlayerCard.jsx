import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";

export default function PlayerCard({ user, onMessagePress }) {
  const router = useRouter();

  const handleProfilePress = () => {
    router.push(`/player-profile/${user.id}`);
  };

  return (
    <View style={styles.card}>
      <TouchableOpacity style={styles.cardContent} onPress={handleProfilePress} activeOpacity={0.7}>
        <Image
          source={user.profilePic}
          style={styles.image}
          contentFit="cover"
          cache="force-cache"
        />
        <View style={styles.info}>
          <Text style={styles.name}>{user.name}</Text>
          <Text style={styles.meta}>
            {user.location} • {user.skill}
          </Text>
        </View>
      </TouchableOpacity>
      
      <View style={styles.actions}>
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={() => onMessagePress(user)}
        >
          <Ionicons name="chatbubble-outline" size={20} color="#007AFF" />
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.actionButton}
          onPress={handleProfilePress}
        >
          <Ionicons name="person-outline" size={20} color="#007AFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    borderColor: "#ddd",
    borderWidth: 1,
  },
  cardContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  image: {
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
  meta: {
    color: "#666",
    fontSize: 14,
    marginTop: 4,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  actionButton: {
    marginLeft: 12,
    padding: 8,
    borderRadius: 8,
    backgroundColor: "rgba(0, 122, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(0, 122, 255, 0.15)",
  },
});