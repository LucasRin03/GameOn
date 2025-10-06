import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Text,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Animated,
} from "react-native";
import Slider from "@react-native-community/slider";
import { Ionicons } from "@expo/vector-icons";
import PlayerCard from "../../components/PlayerCard";
import MatchCard from "../../components/MatchCard";
import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";
import { useTheme } from "../../contexts/ThemeContext";
import { useRouter, useFocusEffect } from "expo-router";
import { collection, getDocs, query, limit, orderBy, where } from "firebase/firestore";
import { db } from "../../utils/firebaseConfig";
import { Image } from "expo-image";
import { getAuth } from "firebase/auth";
import { canCreateMatch, getMatchLimitMessage, backfillMissingCreatedAt } from "../../utils/matchLimits";

const Players = () => {
  const { themePreference } = useTheme();
  const isDark = themePreference === "dark";
  const router = useRouter();

  const [activeTab, setActiveTab] = useState("Players");
  const [gameSubTab, setGameSubTab] = useState("Available"); // Available or My Matches
  const [search, setSearch] = useState("");
  const [players, setPlayers] = useState([]);
  const [allMatches, setAllMatches] = useState([]);
  const [availableMatches, setAvailableMatches] = useState([]);
  const [myMatches, setMyMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [canCreateNewMatch, setCanCreateNewMatch] = useState(true);
  const [matchLimitMessage, setMatchLimitMessage] = useState("");
  const [friendIds, setFriendIds] = useState(new Set());

  const [filterVisible, setFilterVisible] = useState(false);
  const [sortVisible, setSortVisible] = useState(false);
  const [selectedSkills, setSelectedSkills] = useState([]);
  const [radius, setRadius] = useState(10);
  const [gender, setGender] = useState("All");
  const [maxAge, setMaxAge] = useState(60);
  const [sortOption, setSortOption] = useState("Recommended");

  // Theme colors
  const bgColor = isDark ? "#000" : "#E0F2FE";
  const textColor = isDark ? "#fff" : "#1a1a1a";
  const mutedText = isDark ? "#aaa" : "#6B7280";
  const cardBg = isDark ? "#1a1a1a" : "#FFFFFF";
  const borderColor = isDark ? "#333" : "#E5E7EB";

  useEffect(() => {
    if (activeTab === "Players") {
      const loadPlayersData = async () => {
        await fetchFriends(); // Fetch friends first
        await fetchPlayers(); // Then fetch players (will use updated friendIds)
      };
      loadPlayersData();
    } else if (activeTab === "Games") {
      console.log('Switching to Games tab, fetching matches...');
      fetchMatches();
    }
  }, [activeTab, fetchFriends, fetchPlayers, fetchMatches]);

  // Check match creation limits
  const checkMatchLimits = useCallback(async () => {
    const currentUserId = getAuth().currentUser?.uid;
    if (currentUserId) {
      // First, backfill any missing createdAt fields
      console.log('🔧 Running createdAt backfill...');
      await backfillMissingCreatedAt();
      
      // Then check limits
      const canCreate = await canCreateMatch(currentUserId);
      const limitMessage = await getMatchLimitMessage(currentUserId);
      setCanCreateNewMatch(canCreate);
      setMatchLimitMessage(limitMessage);
      
      console.log('📊 Match limits check result:', {
        canCreate,
        limitMessage
      });
    }
  }, []);

  useEffect(() => {
    checkMatchLimits();
  }, [checkMatchLimits]);

  // Refresh data whenever the screen comes into focus (but only for Games tab)
  useFocusEffect(
    useCallback(() => {
      console.log('Players screen focused, refreshing data...');
      // Only refresh Games tab data when returning from other screens
      // Players tab doesn't need constant refreshing
      if (activeTab === "Games") {
        fetchMatches(true); // Pass true to indicate this is a refresh
      }
    }, [activeTab, fetchMatches])
  );

  const fetchFriends = useCallback(async () => {
    try {
      const currentUserId = getAuth().currentUser?.uid;
      if (!currentUserId) {
        setFriendIds(new Set());
        return;
      }

      console.log('🔍 Fetching friends for user:', currentUserId);
      
      // Query friendships where current user is involved and status is 'friends'
      const friendshipsQuery = query(
        collection(db, 'friendships'),
        where('users', 'array-contains', currentUserId),
        where('status', '==', 'friends')
      );
      
      const friendshipsSnapshot = await getDocs(friendshipsQuery);
      const friendUserIds = new Set();
      
      friendshipsSnapshot.docs.forEach(doc => {
        const data = doc.data();
        // Add the other user ID (not current user)
        const otherUserId = data.users.find(userId => userId !== currentUserId);
        if (otherUserId) {
          friendUserIds.add(otherUserId);
        }
      });
      
      console.log('👥 Found friends:', Array.from(friendUserIds));
      setFriendIds(friendUserIds);
    } catch (error) {
      console.error('Error fetching friends:', error);
      setFriendIds(new Set());
    }
  }, []);

  const fetchPlayers = useCallback(async () => {
    try {
      setLoading(true);
      // Optimize query - get only active users, ordered by creation date
      const q = query(
        collection(db, "users"),
        orderBy("createdAt", "desc"),
        limit(50) // Limit initial load for better performance
      );
      
      const snapshot = await getDocs(q);
      const currentUserUid = getAuth().currentUser?.uid;
      
      console.log('👤 Filtering out', friendIds.size, 'friends from players list');
      
      // Process users without prefetching images (lazy load instead)
      const users = snapshot.docs
          .filter((doc) => doc.id !== currentUserUid) // Exclude current user
          .filter((doc) => !friendIds.has(doc.id)) // Exclude existing friends
        .map((doc) => {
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
      
          const photoURL = data.profilePhoto || `https://i.pravatar.cc/100?u=${doc.id}`;
      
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
        });
      
      setPlayers(users);
    } catch (err) {
      console.error("Error fetching players:", err);
    } finally {
      setLoading(false);
    }
  }, [friendIds]);

  const fetchMatches = useCallback(async (isRefresh = false) => {
    try {
      // Only show main loading indicator if not a refresh
      if (!isRefresh) {
        setLoading(true);
      }
      const currentUserId = getAuth().currentUser?.uid;
      console.log('🔄 Fetching matches for user:', currentUserId);
      
      const snapshot = await getDocs(collection(db, "matches"));
      const allMatchesData = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      console.log('📋 Total matches in database:', allMatchesData.length);
      
      // Filter out past matches and only show upcoming ones
      const now = new Date();
      console.log('Current time:', now.toISOString());
      
      const upcomingMatches = allMatchesData.filter((match) => {
        // Check if match has required date fields
        if (!match.startTime && !match.matchDate) {
          console.log('Match without date fields:', match.id);
          return false; // Skip matches without date information
        }
        
        // Use startTime if available, otherwise fall back to matchDate
        const matchDateTime = match.startTime ? new Date(match.startTime) : new Date(match.matchDate);
        const isUpcoming = matchDateTime > now;
        
        console.log(`Match ${match.id}: ${matchDateTime.toISOString()} vs ${now.toISOString()} = ${isUpcoming ? 'UPCOMING' : 'PAST'}`);
        
        // Only include matches that haven't started yet
        return isUpcoming;
      });
      
      // Sort by date (earliest first)
      upcomingMatches.sort((a, b) => {
        const dateA = a.startTime ? new Date(a.startTime) : new Date(a.matchDate);
        const dateB = b.startTime ? new Date(b.startTime) : new Date(b.matchDate);
        return dateA - dateB;
      });
      
      // Separate into available matches (others') and my matches
                // Separate matches based on user's involvement
                const available = upcomingMatches.filter(match => {
                  console.log(`🔍 Filtering match ${match.id}:`, {
                    createdBy: match.createdBy,
                    currentUserId,
                    participants: match.participants || [],
                    status: match.status || 'open',
                    playersNeeded: match.playersNeeded || 1
                  });
                  
                  // Exclude if user created the match
                  if (match.createdBy === currentUserId) {
                    console.log(`❌ Excluding ${match.id}: User created this match`);
                    return false;
                  }
                  
                  // Exclude if user is already a participant
                  if (match.participants && match.participants.includes(currentUserId)) {
                    console.log(`❌ Excluding ${match.id}: User is already a participant`);
                    return false;
                  }
                  
                  // Exclude if match is full or closed
                  if (match.status === 'full' || match.status === 'closed') {
                    console.log(`❌ Excluding ${match.id}: Match status is ${match.status}`);
                    return false;
                  }
                  
                  // Check participant count vs capacity
                  const currentParticipants = match.participants ? match.participants.length : 0;
                  const playersNeeded = match.playersNeeded || 1;
                  
                  // Calculate total capacity based on match type
                  // Singles: 2 total (creator + 1), Doubles: 4 total (creator + 3)
                  const isDoubles = match.matchType === 'doubles';
                  const totalCapacity = isDoubles ? 4 : 2;
                  
                  if (currentParticipants >= totalCapacity) {
                    console.log(`❌ Excluding ${match.id}: Full capacity (${currentParticipants}/${totalCapacity})`);
                    return false;
                  }
                  
                  console.log(`✅ Including ${match.id}: Available for user`);
                  return true;
                });
                
                const mine = upcomingMatches.filter(match => {
                  // Include if user created the match
                  if (match.createdBy === currentUserId) return true;
                  
                  // Include if user is a participant (joined an accepted request)
                  if (match.participants && match.participants.includes(currentUserId)) return true;
                  
                  return false;
                });
      
      console.log(`✅ Filtered matches: ${allMatchesData.length} total → ${upcomingMatches.length} upcoming → Available: ${available.length}, My matches: ${mine.length}`);
      
      setAllMatches(upcomingMatches);
      setAvailableMatches(available);
      setMyMatches(mine);
    } catch (err) {
      console.error("Error fetching matches:", err);
} finally {
      if (!isRefresh) {
        setLoading(false);
      }
    }
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (activeTab === "Players") {
      await fetchFriends(); // Refresh friends first
      await fetchPlayers(); // Then refresh players
    } else {
      await fetchMatches();
    }
    setRefreshing(false);
  }, [activeTab, fetchFriends, fetchPlayers, fetchMatches]);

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

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <ThemedText style={[styles.loadingText, { color: mutedText }]}>
            Loading {activeTab.toLowerCase()}...
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: bgColor }]}>
        <ThemedText style={[styles.headerTitle, { color: textColor }]}>
          Discover
        </ThemedText>
        <ThemedText style={[styles.headerSubtitle, { color: mutedText }]}>
          Find players and matches near you
        </ThemedText>
      </View>

      {/* Enhanced Tabs */}
      <View style={[styles.tabsContainer, { backgroundColor: bgColor }]}>
        <View style={styles.tabs}>
          <TouchableOpacity
            style={[
              styles.tabButton,
              { backgroundColor: activeTab === "Players" ? "#007AFF" : (isDark ? "#1a1a1a" : "#FFFFFF") }
            ]}
            onPress={() => setActiveTab("Players")}
          >
            <Ionicons 
              name="people" 
              size={18} 
              color={activeTab === "Players" ? "#fff" : mutedText} 
              style={styles.tabIcon}
            />
            <Text style={[
              activeTab === "Players" ? styles.tabTextActive : styles.tabText,
              { color: activeTab === "Players" ? "#fff" : mutedText }
            ]}>
              Players
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.tabButton,
              { backgroundColor: activeTab === "Games" ? "#007AFF" : (isDark ? "#1a1a1a" : "#FFFFFF") }
            ]}
            onPress={() => setActiveTab("Games")}
          >
            <Ionicons 
              name="tennisball" 
              size={18} 
              color={activeTab === "Games" ? "#fff" : mutedText} 
              style={styles.tabIcon}
            />
            <Text style={[
              activeTab === "Games" ? styles.tabTextActive : styles.tabText,
              { color: activeTab === "Games" ? "#fff" : mutedText }
            ]}>
              Games
            </Text>
          </TouchableOpacity>
        </View>
        </View>

        {activeTab === "Players" && (
          <>
          {/* Enhanced Search and Filters */}
          <View style={styles.searchFilterContainer}>
            <View style={[styles.searchContainer, { 
              backgroundColor: cardBg,
              borderColor,
              shadowColor: isDark ? '#000' : '#007AFF',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: isDark ? 0.3 : 0.1,
              shadowRadius: 8,
              elevation: 3,
            }]}>
              <Ionicons name="search" size={20} color={mutedText} style={styles.searchIcon} />
              <TextInput
                style={[styles.searchInput, { color: textColor }]}
                placeholder="Search players by name..."
                placeholderTextColor={mutedText}
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <TouchableOpacity 
              style={[styles.filterButton, { 
                backgroundColor: cardBg,
                borderColor,
                shadowColor: isDark ? '#000' : '#007AFF',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: isDark ? 0.3 : 0.1,
                shadowRadius: 8,
                elevation: 3,
              }]}
              onPress={() => setFilterVisible(true)}
            >
              <Ionicons name="funnel-outline" size={20} color="#007AFF" />
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.filterButton, { 
                backgroundColor: cardBg,
                borderColor,
                shadowColor: isDark ? '#000' : '#007AFF',
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: isDark ? 0.3 : 0.1,
                shadowRadius: 8,
                elevation: 3,
              }]}
              onPress={() => setSortVisible(true)}
            >
              <Ionicons name="swap-vertical-outline" size={20} color="#007AFF" />
            </TouchableOpacity>
          </View>

          {/* Results Count */}
          <View style={styles.resultsContainer}>
            <ThemedText style={[styles.resultsText, { color: mutedText }]}>
              {filtered.length} player{filtered.length !== 1 ? 's' : ''} found
            </ThemedText>
          </View>

            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <PlayerCard
                  user={item}
                  onMessagePress={(user) =>
                  router.push({ 
                    pathname: `/chat/${user.id}`, 
                    params: { name: user.name, profilePic: user.profilePic } 
                  })
                  }
                />
              )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#007AFF"
                colors={["#007AFF"]}
              />
            }
            />
          </>
        )}

        {activeTab === "Games" && (
        <>
          {/* Games Sub-Tabs - Smaller design */}
          <View style={styles.subTabsContainer}>
            <View style={styles.subTabs}>
              <TouchableOpacity
                style={[
                  styles.subTabButton,
                  gameSubTab === "Available" && styles.subTabButtonActive
                ]}
                onPress={() => setGameSubTab("Available")}
              >
                <Text style={[
                  styles.subTabText,
                  gameSubTab === "Available" && styles.subTabTextActive
                ]}>
                  Available Matches
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.subTabButton,
                  gameSubTab === "My Matches" && styles.subTabButtonActive
                ]}
                onPress={() => setGameSubTab("My Matches")}
              >
                <Text style={[
                  styles.subTabText,
                  gameSubTab === "My Matches" && styles.subTabTextActive
                ]}>
                  My Matches
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Results Count */}
          <View style={styles.resultsContainer}>
            <ThemedText style={[styles.resultsText, { color: mutedText }]}>
              {gameSubTab === "Available" 
                ? `${availableMatches.length} match${availableMatches.length !== 1 ? 'es' : ''} available` 
                : `${myMatches.length} match${myMatches.length !== 1 ? 'es' : ''} available`
              }
            </ThemedText>
          </View>

          {/* Available Games Tab */}
          {gameSubTab === "Available" && (
            availableMatches.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={[styles.emptyIconContainer, { 
                  backgroundColor: isDark ? 'rgba(0, 122, 255, 0.1)' : 'rgba(0, 122, 255, 0.08)',
                  borderWidth: 2,
                  borderColor: isDark ? 'rgba(0, 122, 255, 0.2)' : 'rgba(0, 122, 255, 0.15)',
                }]}>
                  <Ionicons name="search-outline" size={48} color="#007AFF" />
                </View>
                <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                  No available matches
                </ThemedText>
                <ThemedText style={[styles.emptyText, { color: mutedText }]}>
                  No other players have created tennis matches yet. Be the first to create one and start playing!
                </ThemedText>
                <TouchableOpacity 
                  style={[styles.createButton, {
                    backgroundColor: '#007AFF',
                    shadowColor: '#007AFF',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.3,
                    shadowRadius: 8,
                    elevation: 6,
                  }]}
                  onPress={() => router.push('/create-match')}
                >
                  <Ionicons name="add-circle" size={20} color="#fff" />
                  <Text style={styles.createButtonText}>Create Match</Text>
                </TouchableOpacity>
              </View>
          ) : (
            <FlatList
              data={availableMatches}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <MatchCard 
                  match={item} 
                  isAvailable={true} 
                  onMatchUpdate={fetchMatches}
                />
              )}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  tintColor="#007AFF"
                  colors={["#007AFF"]}
                />
              }
            />
            )
          )}

          {/* My Matches Tab */}
          {gameSubTab === "My Matches" && (
            myMatches.length === 0 ? (
              <View style={styles.emptyContainer}>
                <View style={[styles.emptyIconContainer, { 
                  backgroundColor: isDark ? 'rgba(0, 122, 255, 0.1)' : 'rgba(0, 122, 255, 0.08)',
                  borderWidth: 2,
                  borderColor: isDark ? 'rgba(0, 122, 255, 0.2)' : 'rgba(0, 122, 255, 0.15)',
                }]}>
                  <Ionicons name="calendar-outline" size={48} color="#007AFF" />
                </View>
                <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                  No matches yet
                </ThemedText>
                <ThemedText style={[styles.emptyText, { color: mutedText }]}>
                  You haven't created or joined any tennis matches yet. Create your first match to get started!
                </ThemedText>
                <TouchableOpacity 
                  style={[styles.createButton, {
                    backgroundColor: '#007AFF',
                    shadowColor: '#007AFF',
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 0.3,
                    shadowRadius: 8,
                    elevation: 6,
                  }]}
                  onPress={() => router.push('/create-match')}
                >
                  <Ionicons name="add-circle" size={20} color="#fff" />
                  <Text style={styles.createButtonText}>Create Match</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <FlatList
                data={myMatches}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                  <MatchCard 
                    match={item} 
                    isMyMatch={true} 
                    onMatchUpdate={fetchMatches}
                  />
                )}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                refreshControl={
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor="#007AFF"
                    colors={["#007AFF"]}
                  />
                }
                ListFooterComponent={() => (
                  <View style={styles.createMatchFooter}>
                    <TouchableOpacity 
                      style={[
                        styles.createMatchButton,
                        !canCreateNewMatch && styles.createMatchButtonDisabled
                      ]}
                      onPress={() => {
                        if (canCreateNewMatch) {
                          router.push('/create-match');
                        } else {
                          alert(matchLimitMessage);
                        }
                      }}
                      disabled={!canCreateNewMatch}
                    >
                      <Ionicons 
                        name="add-circle-outline" 
                        size={20} 
                        color={canCreateNewMatch ? "#007AFF" : "#9CA3AF"} 
                      />
                      <Text style={[
                        styles.createMatchButtonText,
                        !canCreateNewMatch && styles.createMatchButtonTextDisabled
                      ]}>
                        Create New Match
                      </Text>
                    </TouchableOpacity>
                    {matchLimitMessage && (
                      <Text style={[styles.limitMessage, { color: mutedText }]}>
                        {matchLimitMessage}
                      </Text>
        )}
      </View>
                )}
              />
            )
          )}
        </>
      )}

      {/* Filter Modal */}
      <Modal visible={filterVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.filterTitle}>Filter by</Text>

            <Text style={styles.label}>PLAYER LEVEL</Text>
            <View style={styles.levelContainer}>
              {["Beginner", "Intermediate", "Advanced"].map((level) => (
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
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setFilterVisible(false)}
              >
                <Text style={[styles.modalButtonText, { color: "#6B7280" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonApply]}
                onPress={() => setFilterVisible(false)}
              >
                <Text style={[styles.modalButtonText, { color: "#fff" }]}>Apply</Text>
              </TouchableOpacity>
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
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => setSortVisible(false)}
              >
                <Text style={[styles.modalButtonText, { color: "#6B7280" }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonApply]}
                onPress={() => setSortVisible(false)}
              >
                <Text style={[styles.modalButtonText, { color: "#fff" }]}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ThemedView>
  );
};

export default Players;

const styles = StyleSheet.create({
  container: { 
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 15,
    marginTop: 2,
    fontWeight: '400',
  },
  tabsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  tabs: { 
    flexDirection: "row", 
    gap: 12,
  },
  tabButton: { 
    flex: 1,
    paddingVertical: 12, 
    paddingHorizontal: 16, 
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  tabIcon: {
    marginRight: 6,
  },
  tabButtonActive: { 
    backgroundColor: "#007AFF",
  },
  tabText: { 
    fontWeight: "600",
    fontSize: 14,
  },
  tabTextActive: { 
    color: "#fff", 
    fontWeight: "600",
    fontSize: 14,
  },
  searchFilterContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
  },
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultsContainer: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  resultsText: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  subTabsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  subTabs: {
    flexDirection: 'row',
    gap: 12,
  },
  subTabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  subTabButtonActive: {
    backgroundColor: '#007AFF',
  },
  subTabText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6B7280',
  },
  subTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  emptyContainer: { 
    flex: 1,
    alignItems: "center", 
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingBottom: 80,
  },
  emptyIconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: { 
    fontSize: 24, 
    fontWeight: "700", 
    marginBottom: 12,
    textAlign: 'center',
  },
  emptyText: { 
    fontSize: 16,
    textAlign: "center", 
    lineHeight: 24,
    marginBottom: 32,
    maxWidth: 300,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: { 
    flex: 1, 
    backgroundColor: "rgba(0,0,0,0.5)", 
    justifyContent: "flex-end" 
  },
  modalCard: { 
    backgroundColor: "#FFFFFF", 
    padding: 24, 
    borderTopLeftRadius: 24, 
    borderTopRightRadius: 24,
    maxHeight: '80%',
  },
  filterTitle: { 
    fontSize: 20, 
    fontWeight: "700", 
    marginBottom: 20,
    textAlign: 'center',
  },
  label: { 
    marginTop: 20, 
    marginBottom: 12,
    fontWeight: "600",
    fontSize: 16,
    color: '#1a1a1a',
  },
  levelContainer: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
    gap: 12, 
    marginBottom: 8,
  },
  levelButton: { 
    paddingVertical: 10,
    paddingHorizontal: 16, 
    borderWidth: 2, 
    borderColor: "#E5E7EB", 
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
  },
  levelButtonSelected: { 
    backgroundColor: "#EBF4FF", 
    borderColor: "#007AFF",
  },
  modalButtons: { 
    flexDirection: "row", 
    justifyContent: "space-between", 
    marginTop: 32, 
    gap: 16,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#F3F4F6',
  },
  modalButtonApply: {
    backgroundColor: '#007AFF',
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sortButton: { 
    padding: 16, 
    borderWidth: 2, 
    borderColor: "#E5E7EB", 
    borderRadius: 12, 
    marginBottom: 12, 
    alignItems: "center",
    backgroundColor: '#F9FAFB',
  },
  sortButtonSelected: { 
    backgroundColor: "#EBF4FF", 
    borderColor: "#007AFF",
  },
  sortButtonText: { 
    color: "#374151",
    fontSize: 16,
    fontWeight: '500',
  },
  sortButtonTextSelected: { 
    color: "#007AFF", 
    fontWeight: "600",
  },
  createMatchFooter: {
    padding: 20,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    marginTop: 10,
  },
  createMatchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
    gap: 8,
  },
  createMatchButtonDisabled: {
    borderColor: '#E5E7EB',
    opacity: 0.6,
  },
  createMatchButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  createMatchButtonTextDisabled: {
    color: '#9CA3AF',
  },
  limitMessage: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
});