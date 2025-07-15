import { View, Text, TouchableOpacity, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

export default function PlayerCard({ user, onMessagePress }) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => onMessagePress(user)} activeOpacity={0.85}>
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
      <Ionicons name="chatbubble-outline" size={20} color="#007AFF" />
    </TouchableOpacity>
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
});