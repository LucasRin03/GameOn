import {
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Text,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useEffect } from "react";
import * as Location from "expo-location";
import PlayerCard from "../../components/PlayerCard";
import MatchCard from "../../components/MatchCard";
import ThemedView from "../../components/ThemedView";
import { useTheme } from "../../contexts/ThemeContext";
import { useRouter } from "expo-router";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../utils/firebaseConfig";

const Players = () => {
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("Players");
  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);
  const [currentLocation, setCurrentLocation] = useState(null);

  // Get current user's location
  useEffect(() => {
    (async () => {
      let { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        console.warn("Permission to access location was denied");
        return;
      }

      let location = await Location.getCurrentPositionAsync({});
      setCurrentLocation(location.coords);
    })();
  }, []);

  useEffect(() => {
    if (activeTab === "Players") {
      fetchPlayers();
    }
  }, [activeTab, currentLocation]);

  useEffect(() => {
    if (activeTab === "Games") {
      fetchMatches();
    }
  }, [activeTab]);

  const getDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of the earth in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const fetchPlayers = async () => {
    try {
      const snapshot = await getDocs(collection(db, "users"));
      const users = snapshot.docs.map((doc) => {
        const data = doc.data();
        const userLat = data.location?.latitude;
        const userLon = data.location?.longitude;

        let distance = "–";
        if (currentLocation && userLat && userLon) {
          const dist = getDistance(
            currentLocation.latitude,
            currentLocation.longitude,
            userLat,
            userLon
          );
          distance = `${dist.toFixed(1)} km`;
        }

        return {
          id: doc.id,
          name: data.displayName || "Unknown",
          profilePic: data.photoURL || "https://i.pravatar.cc/100",
          skill: data.skillLevel || "Unknown",
          gender: data.gender || "Unknown",
          age: data.age || "N/A",
          distance,
        };
      });

      setPlayers(users);
    } catch (err) {
      console.error("Error fetching players:", err);
    }
  };

  const fetchMatches = async () => {
    try {
      const snapshot = await getDocs(collection(db, "matches"));
      const data = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      setMatches(data);
    } catch (err) {
      console.error("Error fetching matches:", err);
    }
  };

  return (
    <ThemedView style={{ flex: 1, backgroundColor: "#E0F2FE" }}>
      <View style={styles.container}>
        {/* Tabs */}
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "Players" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("Players")}
          >
            <Text
              style={
                activeTab === "Players" ? styles.tabTextActive : styles.tabText
              }
            >
              Players
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              activeTab === "Games" && styles.tabButtonActive,
            ]}
            onPress={() => setActiveTab("Games")}
          >
            <Text
              style={
                activeTab === "Games" ? styles.tabTextActive : styles.tabText
              }
            >
              Games
            </Text>
          </TouchableOpacity>
        </View>

        {/* Players Tab */}
        {activeTab === "Players" && (
          <>
            <TextInput
              style={styles.search}
              placeholder="Search players"
              placeholderTextColor="#666"
              value={search}
              onChangeText={setSearch}
            />
            <FlatList
              data={players.filter((p) =>
                p.name.toLowerCase().includes(search.toLowerCase())
              )}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <PlayerCard
                  user={item}
                  onMessagePress={(user) =>
                    router.push({
                      pathname: `/chat/${user.id}`,
                      params: {
                        name: user.name,
                        profilePic: user.profilePic,
                      },
                    })
                  }
                />
              )}
            />
          </>
        )}

        {/* Games Tab */}
        {activeTab === "Games" && (
          <>
            {matches.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="tennisball-outline" size={48} color="#ccc" />
                <Text style={styles.emptyTitle}>No upcoming games</Text>
                <Text style={styles.emptyText}>
                  You don’t have any matches booked, but it only takes seconds
                  to set one up.
                </Text>
              </View>
            ) : (
              <FlatList
                data={matches}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <MatchCard match={item} />}
              />
            )}
          </>
        )}
      </View>
    </ThemedView>
  );
};

export default Players;

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  tabs: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 16,
    gap: 10,
  },
  tabButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: "#e3e8ee",
  },
  tabButtonActive: {
    backgroundColor: "#007AFF",
  },
  tabText: {
    color: "#333",
    fontWeight: "bold",
  },
  tabTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  search: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: "#fff",
    marginBottom: 10,
    borderColor: "#ccc",
    borderWidth: 1,
  },
  empty: {
    alignItems: "center",
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginTop: 10,
  },
  emptyText: {
    color: "#666",
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 20,
  },
});