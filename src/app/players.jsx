import { View, TextInput, TouchableOpacity, FlatList, StyleSheet, Modal, SafeAreaView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useState, useEffect } from "react";
import PlayerCard from "../components/PlayerCard";
import Slider from "@react-native-community/slider";
import ThemedView from "../components/ThemedView";
import ThemedText from "../components/ThemedText";
import { useTheme } from "../contexts/ThemeContext";
import { useRouter } from "expo-router";

const Players = () => {
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";

  const bgColor = isDark ? "#000" : "#EDECF3";
  const cardColor = isDark ? "#1a1a1a" : "#fff";
  const inputColor = isDark ? "#2a2a2a" : "#FFFFFF";
  const textColor = isDark ? "#fff" : "#000";

  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState([]);
  const [filterVisible, setFilterVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [radius, setRadius] = useState(10);
  const [gender, setGender] = useState("All");
  const [minAge, setMinAge] = useState(18);
  const [maxAge, setMaxAge] = useState(60);
  const [sortOption, setSortOption] = useState("Recommended");
  const [hasNewMessages] = useState(false);

  const router = useRouter();

  useEffect(() => {
    setPlayers([
      {
        id: "1",
        name: "Keaen Lim",
        distance: "2 km",
        profilePic: "https://randomuser.me/api/portraits/men/1.jpg",
        skill: "Intermediate",
        gender: "Male",
        age: 25,
      },
      {
        id: "2",
        name: "Lucas Rinaldi",
        distance: "5 km",
        profilePic: "https://randomuser.me/api/portraits/men/2.jpg",
        skill: "Beginner",
        gender: "Male",
        age: 30,
      },
      {
        id: "3",
        name: "Chloe Tan",
        distance: "1.2 km",
        profilePic: "https://randomuser.me/api/portraits/women/3.jpg",
        skill: "Advanced",
        gender: "Female",
        age: 22,
      },
    ]);
  }, []);

  const applyFilters = (player) => {
    const distanceValue = parseFloat(player.distance);
    const skillMatch =
      selectedSkills.length === 0 || selectedSkills.includes(player.skill);
    const distanceMatch = distanceValue <= radius;
    const genderMatch = gender === "All" || player.gender === gender;
    const ageMatch = player.age >= 18 && player.age <= maxAge;
    return (
      skillMatch &&
      distanceMatch &&
      genderMatch &&
      ageMatch &&
      player.name.toLowerCase().includes(search.toLowerCase())
    );
  };

  const sortPlayers = (list) => {
    switch (sortOption) {
      case "Skill":
        return [...list].sort((a, b) => skillValue(a.skill) - skillValue(b.skill));
      case "Age":
        return [...list].sort((a, b) => a.age - b.age);
      case "Distance":
        return [...list].sort(
          (a, b) => parseFloat(a.distance) - parseFloat(b.distance)
        );
      default:
        return list;
    }
  };

  const skillValue = (skill) => {
    const map = { Starter: 1, Beginner: 2, Intermediate: 3, Advanced: 4 };
    return map[skill] || 0;
  };

  const filtered = sortPlayers(players.filter(applyFilters));

  return (
    <ThemedView style={{ flex: 1 }}>
      <View style={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>Players</ThemedText>
        </View>

        <View style={styles.controls}>
          <TextInput
            style={[styles.search, { backgroundColor: inputColor, color: textColor }]}
            placeholder="Search players"
            placeholderTextColor={isDark ? "#aaa" : "#666"}
            value={search}
            onChangeText={setSearch}
          />
          <TouchableOpacity onPress={() => setFilterVisible(true)}>
            <Ionicons name="funnel-outline" size={24} color={textColor} />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setSortVisible(true)}>
            <Ionicons name="swap-vertical-outline" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <PlayerCard user={item} />}
        />

        {/* Filter Modal */}
        <Modal visible={filterVisible} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { backgroundColor: cardColor }]}>
              <ThemedText style={[styles.filterTitle, { color: textColor }]}>Filter by</ThemedText>

              <ThemedText style={[styles.label, { color: textColor }]}>PLAYER LEVEL</ThemedText>
              <View style={styles.levelContainer}>
                {["Starter", "Beginner", "Intermediate", "Advanced"].map((level) => (
                  <TouchableOpacity
                    key={level}
                    style={[
                      styles.levelButton,
                      selectedSkills.includes(level) && styles.levelButtonSelected,
                    ]}
                    onPress={() =>
                      setSelectedSkills((prev) =>
                        prev.includes(level)
                          ? prev.filter((s) => s !== level)
                          : [...prev, level]
                      )
                    }
                  >
                    <ThemedText style={{ color: textColor }}>{level}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>

              <ThemedText style={[styles.label, { color: textColor }]}>GENDER</ThemedText>
              <View style={styles.levelContainer}>
                {["All", "Male", "Female", "Other"].map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[styles.levelButton, gender === g && styles.levelButtonSelected]}
                    onPress={() => setGender(g)}
                  >
                    <ThemedText style={{ color: textColor }}>{g}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>

              <ThemedText style={[styles.label, { color: textColor }]}>RADIUS IN KM: {radius}</ThemedText>
              <Slider
                minimumValue={1}
                maximumValue={100}
                step={1}
                value={radius}
                onValueChange={setRadius}
                style={{ width: "100%" }}
                minimumTrackTintColor="#007AFF"
                thumbTintColor="#007AFF"
              />

              <ThemedText style={[styles.label, { color: textColor }]}>AGE RANGE: 18 - {maxAge}</ThemedText>
              <Slider
                minimumValue={18}
                maximumValue={70}
                step={1}
                value={maxAge}
                onValueChange={setMaxAge}
                style={{ width: "100%" }}
                minimumTrackTintColor="#007AFF"
                thumbTintColor="#007AFF"
              />

              <View style={styles.modalButtons}>
                <TouchableOpacity onPress={() => setFilterVisible(false)}>
                  <ThemedText style={{ fontWeight: "bold", color: "#007AFF" }}>Cancel</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setFilterVisible(false)}>
                  <ThemedText style={{ fontWeight: "bold", color: "#007AFF" }}>Apply</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Sort Modal */}
        <Modal visible={sortVisible} animationType="slide" transparent>
          <View style={styles.modalOverlay}>
            <View style={[styles.sortContent, { backgroundColor: cardColor }]}>
              <ThemedText style={[styles.filterTitle, { color: textColor }]}>Sort by</ThemedText>
              {["Recommended", "Skill", "Age", "Distance"].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.sortButton,
                    sortOption === option && styles.sortButtonSelected,
                  ]}
                  onPress={() => setSortOption(option)}
                >
                  <ThemedText
                    style={
                      sortOption === option
                        ? styles.sortButtonTextSelected
                        : [styles.sortButtonText, { color: textColor }]
                    }
                  >
                    {option}
                  </ThemedText>
                </TouchableOpacity>
              ))}

              <View style={styles.modalButtons}>
                <TouchableOpacity onPress={() => setSortVisible(false)}>
                  <ThemedText style={{ fontWeight: "bold", color: "#007AFF" }}>Cancel</ThemedText>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setSortVisible(false)}>
                  <ThemedText style={{ fontWeight: "bold", color: "#007AFF" }}>Apply</ThemedText>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>

      {/* Bottom Navigation Bar */}
      <ThemedView style={styles.bottomTabBar}>
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => {
          if (router.pathname !== '/') {
            router.replace('/');
          }
        }}
      >
        <Ionicons name="home-outline" size={24} color={router.pathname === '/' ? "#007AFF" : "#007AFF"} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => {
          if (router.pathname !== '/find-matches') {
            router.replace('/find-matches');
          }
        }}
      >
        <Ionicons name="search-outline" size={24} color={router.pathname === '/find-matches' ? "#007AFF" : "#007AFF"} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => {
          if (router.pathname !== '/players') {
            router.replace('/players');
          }
        }}
      >
        <Ionicons name="people-outline" size={24} color={router.pathname === '/players' ? "#007AFF" : "#007AFF"} />
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.tabButton}
        onPress={() => {
          if (router.pathname !== '/messages') {
            router.replace('/messages');
          }
        }}
      >
        <Ionicons name="chatbubble-outline" size={24} color={router.pathname === '/messages' ? "#007AFF" : "#007AFF"} />
        {hasNewMessages && <View style={styles.notificationBadge} />}
      </TouchableOpacity>
      </ThemedView>
    </ThemedView>
  );
};

export default Players;

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "bold" },
  controls: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    marginBottom: 16,
  },
  search: {
    flex: 1,
    padding: 8,
    borderRadius: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sortContent: {
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: 300,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 16,
  },
  label: {
    marginTop: 16,
    fontWeight: "bold",
  },
  levelContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginVertical: 8,
    gap: 8,
  },
  levelButton: {
    padding: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
  },
  levelButtonSelected: {
    backgroundColor: "#cce4ff",
    borderColor: "#007AFF",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    paddingBottom: 20,
  },
  sortButton: {
    padding: 12,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    marginBottom: 10,
    alignItems: "center",
  },
  sortButtonSelected: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  sortButtonText: {
    color: "#333",
  },
  sortButtonTextSelected: {
    color: "#fff",
    fontWeight: "bold",
  },
  bottomTabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
    paddingVertical: 10,
    paddingBottom: 20,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 5,
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: 5,
    right: 30,
    backgroundColor: 'red',
    borderRadius: 5,
    width: 10,
    height: 10,
  },
});