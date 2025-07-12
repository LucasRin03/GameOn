import { View, Image, TouchableOpacity, StyleSheet } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import ThemedText from "./ThemedText"

export default function PlayerCard({ user }) {
  return (
    <View style={styles.card}>
      <Image source={{ uri: user.profilePic }} style={styles.image} />
      <View style={styles.info}>
        <ThemedText style={styles.name}>{user.name}</ThemedText>
        <ThemedText>{user.distance} away</ThemedText>
      </View>
      <TouchableOpacity style={styles.chatButton}>
        <Ionicons name="chatbubble-outline" size={20} color="#007AFF" />
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    padding: 18,
    borderRadius: 16,
    marginBottom: 18,
    width: "100%",
    borderWidth: 1,
    borderColor: '#e3e8ee',
  },
  image: {
    width: 50, height: 50, borderRadius: 25, marginRight: 12
  },
  info: {
    flex: 1
  },
  name: {
    fontWeight: "bold", fontSize: 16
  },
  chatButton: {
    padding: 6
  }
})