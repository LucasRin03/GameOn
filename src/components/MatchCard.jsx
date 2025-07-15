import React from "react";
import { View, Text, StyleSheet } from "react-native";
import ThemedView from "./ThemedView";
import ThemedText from "./ThemedText";
import { Ionicons } from "@expo/vector-icons";

const MatchCard = ({ match }) => {
  if (!match) return null;

  const {
    location,
    startTime,
    endTime,
    creatorName,
    playersNeeded,
    equipment = {},
    equipmentNotes = "",
  } = match;

  const formattedStart = new Date(startTime).toLocaleString("en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  });

  const formattedEnd = new Date(endTime).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "numeric",
    hour12: true,
  });

  const capitalizedCreator =
    creatorName?.charAt(0).toUpperCase() + creatorName?.slice(1) || "Unknown";

  const equipmentList = Object.entries(equipment)
    .filter(([_, value]) => value)
    .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
    .join(", ");

  return (
    <ThemedView style={styles.card}>
      {/* Host first */}
      <View style={styles.row}>
        <Ionicons name="person-outline" size={18} color="#444" />
        <Text style={styles.text}>Host: {capitalizedCreator}</Text>
      </View>

      {/* Location */}
      <View style={styles.row}>
        <Ionicons name="location-outline" size={18} color="#444" />
        <Text style={styles.text}>{location}</Text>
      </View>

      {/* Date & Time */}
      <View style={styles.row}>
        <Ionicons name="calendar-outline" size={18} color="#444" />
        <Text style={styles.text}>
          {formattedStart} – {formattedEnd}
        </Text>
      </View>

      {/* Players Needed */}
      <View style={styles.row}>
        <Ionicons name="people-outline" size={18} color="#444" />
        <Text style={styles.text}>
          {playersNeeded} player{playersNeeded > 1 ? "s" : ""} needed
        </Text>
      </View>

      {/* Equipment */}
      {(equipmentList || equipmentNotes) && (
        <View style={styles.row}>
          <Ionicons name="tennisball-outline" size={18} color="#444" />
          <View style={styles.equipmentContainer}>
            {equipmentList && (
              <Text style={styles.text}>Equipment: {equipmentList}</Text>
            )}
            {equipmentNotes && (
              <Text style={styles.equipmentNotes}>{equipmentNotes}</Text>
            )}
          </View>
        </View>
      )}
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 6,
  },
  text: {
    marginLeft: 8,
    color: "#333",
    fontSize: 14,
  },
  equipmentContainer: {
    flex: 1,
    marginLeft: 8,
  },
  equipmentNotes: {
    color: "#333",
    fontSize: 14,
    marginTop: 2,
  },
});

export default MatchCard;