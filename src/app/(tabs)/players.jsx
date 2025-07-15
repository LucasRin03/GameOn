import React, { useState, useEffect } from "react";
import {
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Text,
  Modal,
} from "react-native";
import Slider from "@react-native-community/slider";
import { Ionicons } from "@expo/vector-icons";
import PlayerCard from "../../components/PlayerCard";
import MatchCard from "../../components/MatchCard";
import ThemedView from "../../components/ThemedView";
import { useTheme } from "../../contexts/ThemeContext";
import { useRouter } from "expo-router";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../utils/firebaseConfig";
import { Image } from "expo-image";
import { getAuth } from "firebase/auth";

const Players = () => {
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("Players");
  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState([]);
  const [matches, setMatches] = useState([]);

  const [filterVisible, setFilterVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [radius, setRadius] = useState(10);
  const [gender, setGender] = useState("All");
  const [maxAge, setMaxAge] = useState(60);
  const [sortOption, setSortOption] = useState("Recommended");

  useEffect(() => {
    if (activeTab === "Players") fetchPlayers();
    if (activeTab === "Games") fetchMatches();
  }, [activeTab]);

  const fetchPlayers = async () => {
    try {
      const snapshot = await getDocs(collection(db, "users"));
      const currentUserUid = getAuth().currentUser?.uid;
      const users = await Promise.all(
        snapshot.docs
          .filter((doc) => doc.id !== currentUserUid)
          .map(async (doc) => {
            const data = doc.data();
            const name = typeof data.displayName === "string"
              ? data.displayName
                  .split(" ")
                  .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
                  .join(" ")
              : "Unknown";
      
            const skillRaw = data.skillLevel || "Unknown";
            const skill = typeof skillRaw === "string"
              ? skillRaw.charAt(0).toUpperCase() + skillRaw.slice(1).toLowerCase()
              : "Unknown";
      
            const photoURL = data.profilePhoto || "https://i.pravatar.cc/100?img=68";
            await Image.prefetch(photoURL);
      
            return {
              id: doc.id,
              name,
              profilePic: { uri: photoURL },
              skill,
              gender: data.gender || "Unknown",
              age: data.age || "N/A",
              location: Array.isArray(data.preferredDistricts) && data.preferredDistricts.length > 0
                ? data.preferredDistricts.join(", ")
                : "Unknown",
            };
          })
      );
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

  const applyFilters = (player) => {
    const skillMatch = selectedSkills.length === 0 || selectedSkills.includes(player.skill);
    const distanceMatch = !player.distance || parseFloat(player.distance) <= radius;
    const genderMatch = gender === "All" || player.gender === gender;
    const ageMatch = player.age <= maxAge;
    const searchMatch = player.name.toLowerCase().includes(search.toLowerCase());
    return skillMatch && distanceMatch && genderMatch && ageMatch && searchMatch;
  };

  const skillValue = (skill) => {
    const map = { Starter: 1, Beginner: 2, Intermediate: 3, Advanced: 4 };
    return map[skill] || 0;
  };

  const sortPlayers = (list) => {
    switch (sortOption) {
      case "Skill": return [...list].sort((a, b) => skillValue(a.skill) - skillValue(b.skill));
      case "Age": return [...list].sort((a, b) => a.age - b.age);
      case "Distance": return [...list].sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
      default: return list;
    }
  };

  const filtered = sortPlayers(players.filter(applyFilters));

  return (
    <ThemedView style={{ flex: 1, backgroundColor: "#E0F2FE" }}>
      <View style={styles.container}>
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === "Players" && styles.tabButtonActive]}
            onPress={() => setActiveTab("Players")}
          >
            <Text style={activeTab === "Players" ? styles.tabTextActive : styles.tabText}>Players</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === "Games" && styles.tabButtonActive]}
            onPress={() => setActiveTab("Games")}
          >
            <Text style={activeTab === "Games" ? styles.tabTextActive : styles.tabText}>Games</Text>
          </TouchableOpacity>
        </View>

        {activeTab === "Players" && (
          <>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 12 }}>
              <TextInput
                style={[styles.search, { flex: 1 }]}
                placeholder="Search players"
                placeholderTextColor="#666"
                value={search}
                onChangeText={setSearch}
              />
              <TouchableOpacity onPress={() => setFilterVisible(true)}>
                <Ionicons name="funnel-outline" size={22} color="#007AFF" />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setSortVisible(true)}>
                <Ionicons name="swap-vertical-outline" size={22} color="#007AFF" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <PlayerCard
                  user={item}
                  onMessagePress={(user) =>
                    router.push({ pathname: `/chat/${user.id}`, params: { name: user.name, profilePic: user.profilePic } })
                  }
                />
              )}
            />
          </>
        )}

        {activeTab === "Games" && (
          matches.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="tennisball-outline" size={48} color="#ccc" />
              <Text style={styles.emptyTitle}>No upcoming games</Text>
              <Text style={styles.emptyText}>You don’t have any matches booked, but it only takes seconds to set one up.</Text>
            </View>
          ) : (
            <FlatList
              data={matches}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => <MatchCard match={item} />}
            />
          )
        )}
      </View>

      {/* Filter Modal */}
      <Modal visible={filterVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.filterTitle}>Filter by</Text>

            <Text style={styles.label}>PLAYER LEVEL</Text>
            <View style={styles.levelContainer}>
              {["Starter", "Beginner", "Intermediate", "Advanced"].map((level) => (
                <TouchableOpacity
                  key={level}
                  style={[styles.levelButton, selectedSkills.includes(level) && styles.levelButtonSelected]}
                  onPress={() => setSelectedSkills((prev) => prev.includes(level) ? prev.filter((s) => s !== level) : [...prev, level])}
                >
                  <Text>{level}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>GENDER</Text>
            <View style={styles.levelContainer}>
              {["All", "Male", "Female", "Other"].map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[styles.levelButton, gender === g && styles.levelButtonSelected]}
                  onPress={() => setGender(g)}
                >
                  <Text>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>RADIUS IN KM: {radius}</Text>
            <Slider minimumValue={1} maximumValue={100} step={1} value={radius} onValueChange={setRadius} style={{ width: "100%" }} minimumTrackTintColor="#007AFF" thumbTintColor="#007AFF" />

            <Text style={styles.label}>AGE RANGE: 18 - {maxAge}</Text>
            <Slider minimumValue={18} maximumValue={70} step={1} value={maxAge} onValueChange={setMaxAge} style={{ width: "100%" }} minimumTrackTintColor="#007AFF" thumbTintColor="#007AFF" />

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setFilterVisible(false)}><Text style={{ fontWeight: "bold", color: "#007AFF" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => setFilterVisible(false)}><Text style={{ fontWeight: "bold", color: "#007AFF" }}>Apply</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Sort Modal */}
      <Modal visible={sortVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.filterTitle}>Sort by</Text>
            {["Recommended", "Skill", "Age", "Distance"].map((option) => (
              <TouchableOpacity
                key={option}
                style={[styles.sortButton, sortOption === option && styles.sortButtonSelected]}
                onPress={() => setSortOption(option)}
              >
                <Text style={sortOption === option ? styles.sortButtonTextSelected : styles.sortButtonText}>{option}</Text>
              </TouchableOpacity>
            ))}

            <View style={styles.modalButtons}>
              <TouchableOpacity onPress={() => setSortVisible(false)}><Text style={{ fontWeight: "bold", color: "#007AFF" }}>Cancel</Text></TouchableOpacity>
              <TouchableOpacity onPress={() => setSortVisible(false)}><Text style={{ fontWeight: "bold", color: "#007AFF" }}>Apply</Text></TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
};

export default Players;

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  tabs: { flexDirection: "row", justifyContent: "center", marginBottom: 16, gap: 10 },
  tabButton: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20, backgroundColor: "#e3e8ee" },
  tabButtonActive: { backgroundColor: "#007AFF" },
  tabText: { color: "#333", fontWeight: "bold" },
  tabTextActive: { color: "#fff", fontWeight: "bold" },
  search: { padding: 10, borderRadius: 8, backgroundColor: "#fff", borderColor: "#ccc", borderWidth: 1 },
  empty: { alignItems: "center", marginTop: 60 },
  emptyTitle: { fontSize: 16, fontWeight: "bold", marginTop: 10 },
  emptyText: { color: "#666", textAlign: "center", marginTop: 6, paddingHorizontal: 20 },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  modalCard: { backgroundColor: "#F8FDFF", padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  filterTitle: { fontSize: 18, fontWeight: "bold", marginBottom: 16 },
  label: { marginTop: 16, fontWeight: "bold" },
  levelContainer: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginVertical: 8 },
  levelButton: { padding: 10, borderWidth: 1, borderColor: "#ccc", borderRadius: 8 },
  levelButtonSelected: { backgroundColor: "#cce4ff", borderColor: "#007AFF" },
  modalButtons: { flexDirection: "row", justifyContent: "space-between", marginTop: 20, paddingBottom: 20 },
  sortButton: { padding: 12, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, marginBottom: 10, alignItems: "center" },
  sortButtonSelected: { backgroundColor: "#007AFF", borderColor: "#007AFF" },
  sortButtonText: { color: "#333" },
  sortButtonTextSelected: { color: "#fff", fontWeight: "bold" },
});