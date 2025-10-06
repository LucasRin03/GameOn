import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { doc, getDoc, collection, query, where, getDocs, addDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebaseConfig';
import ThemedView from '../../components/ThemedView';
import ThemedText from '../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { Image } from 'expo-image';

const PlayerProfile = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { themePreference } = useTheme();
  const isDark = themePreference === 'dark';
  
  const [player, setPlayer] = useState(null);
  const [playerMatches, setPlayerMatches] = useState([]);
  const [friendshipStatus, setFriendshipStatus] = useState('none'); // none, pending, friends
  const [loading, setLoading] = useState(true);

  const bgColor = isDark ? '#000' : '#E0F2FE';
  const cardBg = isDark ? '#1a1a1a' : '#FFFFFF';
  const textColor = isDark ? '#fff' : '#1a1a1a';
  const mutedText = isDark ? '#aaa' : '#6B7280';

  useEffect(() => {
    fetchPlayerData();
    checkFriendshipStatus();
  }, [id]);

  const fetchPlayerData = async () => {
    try {
      // Get player details
      const playerDoc = await getDoc(doc(db, 'users', id));
      if (playerDoc.exists()) {
        setPlayer({ id: playerDoc.id, ...playerDoc.data() });
      }

      // Get player's matches
      const matchesQuery = query(
        collection(db, 'matches'),
        where('createdBy', '==', id)
      );
      const matchesSnapshot = await getDocs(matchesQuery);
      const matches = matchesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Sort by most recent
      matches.sort((a, b) => new Date(b.startTime || b.matchDate) - new Date(a.startTime || a.matchDate));
      setPlayerMatches(matches.slice(0, 5)); // Show only last 5 matches
      
    } catch (error) {
      console.error('Error fetching player data:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkFriendshipStatus = async () => {
    try {
      const currentUserId = auth.currentUser?.uid;
      if (!currentUserId) return;

      // Check if they're already friends
      const friendshipsQuery = query(
        collection(db, 'friendships'),
        where('users', 'array-contains', currentUserId)
      );
      const friendshipsSnapshot = await getDocs(friendshipsQuery);
      
      const friendship = friendshipsSnapshot.docs.find(doc => {
        const data = doc.data();
        return data.users.includes(id);
      });

      if (friendship) {
        setFriendshipStatus(friendship.data().status);
      }
    } catch (error) {
      console.error('Error checking friendship status:', error);
    }
  };

  const sendFriendRequest = async () => {
    try {
      const currentUserId = auth.currentUser?.uid;
      if (!currentUserId) return;

      // Get current user's data
      const currentUserDoc = await getDoc(doc(db, 'users', currentUserId));
      const currentUserData = currentUserDoc.data();

      await addDoc(collection(db, 'friendships'), {
        users: [currentUserId, id],
        status: 'pending',
        requestedBy: currentUserId,
        requestedByName: currentUserData?.displayName || currentUserData?.username || 'Unknown',
        requestedToName: player?.displayName || player?.username || 'Unknown',
        createdAt: new Date().toISOString()
      });

      setFriendshipStatus('pending');
      Alert.alert('Success', 'Friend request sent!');
    } catch (error) {
      console.error('Error sending friend request:', error);
      Alert.alert('Error', 'Failed to send friend request');
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getSkillColor = (skill) => {
    switch (skill?.toLowerCase()) {
      case 'beginner': return '#10B981';
      case 'intermediate': return '#F59E0B';
      case 'advanced': return '#EF4444';
      default: return '#6B7280';
    }
  };

  const renderFriendButton = () => {
    switch (friendshipStatus) {
      case 'pending':
        return (
          <TouchableOpacity style={[styles.friendButton, styles.pendingButton]} disabled>
            <Ionicons name="time-outline" size={20} color="#F59E0B" />
            <ThemedText style={[styles.friendButtonText, { color: '#F59E0B' }]}>
              Request Pending
            </ThemedText>
          </TouchableOpacity>
        );
      case 'friends':
        return (
          <TouchableOpacity style={[styles.friendButton, styles.friendsButton]} disabled>
            <Ionicons name="checkmark-circle" size={20} color="#10B981" />
            <ThemedText style={[styles.friendButtonText, { color: '#10B981' }]}>
              Friends
            </ThemedText>
          </TouchableOpacity>
        );
      default:
        return (
          <TouchableOpacity style={styles.friendButton} onPress={sendFriendRequest}>
            <Ionicons name="person-add" size={20} color="#007AFF" />
            <ThemedText style={styles.friendButtonText}>
              Add Friend
            </ThemedText>
          </TouchableOpacity>
        );
    }
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
          Loading player profile...
        </ThemedText>
      </ThemedView>
    );
  }

  if (!player) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
          Player not found
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <>
      <Stack.Screen 
        options={{
          title: "Player Profile",
          headerStyle: { backgroundColor: bgColor },
          headerTintColor: textColor,
          headerTitleStyle: { fontWeight: 'bold' }
        }} 
      />
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          
          {/* Profile Header */}
          <View style={[styles.profileHeader, { backgroundColor: cardBg }]}>
            <View style={styles.profileImageContainer}>
              {player.profilePhoto ? (
                <Image
                  source={{ uri: player.profilePhoto }}
                  style={styles.profileImage}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.profileImagePlaceholder, { backgroundColor: '#E5E7EB' }]}>
                  <Ionicons name="person" size={40} color="#9CA3AF" />
                </View>
              )}
            </View>
            
            <View style={styles.profileInfo}>
              <ThemedText style={[styles.playerName, { color: textColor }]}>
                {player.displayName || player.username || 'Unknown Player'}
              </ThemedText>
              
              {player.location && (
                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={16} color={mutedText} />
                  <ThemedText style={[styles.locationText, { color: mutedText }]}>
                    {player.location}
                  </ThemedText>
                </View>
              )}
              
              {player.skillLevel && (
                <View style={[styles.skillBadge, { backgroundColor: getSkillColor(player.skillLevel) + '20' }]}>
                  <ThemedText style={[styles.skillText, { color: getSkillColor(player.skillLevel) }]}>
                    {player.skillLevel.charAt(0).toUpperCase() + player.skillLevel.slice(1)}
                  </ThemedText>
                </View>
              )}
            </View>
          </View>

          {/* Friend Action */}
          <View style={styles.actionContainer}>
            {renderFriendButton()}
          </View>

          {/* Player Stats */}
          <View style={[styles.statsCard, { backgroundColor: cardBg }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>Statistics</ThemedText>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <ThemedText style={[styles.statValue, { color: textColor }]}>
                  {playerMatches.length}
                </ThemedText>
                <ThemedText style={[styles.statLabel, { color: mutedText }]}>
                  Matches Created
                </ThemedText>
              </View>
              <View style={styles.statItem}>
                <ThemedText style={[styles.statValue, { color: textColor }]}>
                  {player.age || 'N/A'}
                </ThemedText>
                <ThemedText style={[styles.statLabel, { color: mutedText }]}>
                  Age
                </ThemedText>
              </View>
              <View style={styles.statItem}>
                <ThemedText style={[styles.statValue, { color: textColor }]}>
                  {player.preferredCourtType || 'Any'}
                </ThemedText>
                <ThemedText style={[styles.statLabel, { color: mutedText }]}>
                  Court Preference
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Recent Matches */}
          <View style={[styles.matchesCard, { backgroundColor: cardBg }]}>
            <ThemedText style={[styles.sectionTitle, { color: textColor }]}>Recent Matches</ThemedText>
            {playerMatches.length > 0 ? (
              playerMatches.map((match, index) => (
                <View key={match.id} style={styles.matchItem}>
                  <View style={styles.matchInfo}>
                    <ThemedText style={[styles.matchTitle, { color: textColor }]}>
                      {match.matchType || 'Singles'} at {match.location}
                    </ThemedText>
                    <ThemedText style={[styles.matchDate, { color: mutedText }]}>
                      {formatDate(match.startTime || match.matchDate)}
                    </ThemedText>
                  </View>
                  <View style={[styles.matchStatus, { 
                    backgroundColor: match.status === 'open' ? '#10B981' : '#6B7280'
                  }]}>
                    <ThemedText style={styles.matchStatusText}>
                      {match.status === 'open' ? 'Open' : 'Closed'}
                    </ThemedText>
                  </View>
                </View>
              ))
            ) : (
              <ThemedText style={[styles.noMatches, { color: mutedText }]}>
                No recent matches
              </ThemedText>
            )}
          </View>

        </ScrollView>
      </ThemedView>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  profileHeader: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  profileImageContainer: {
    marginRight: 16,
  },
  profileImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  profileImagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  playerName: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  locationText: {
    marginLeft: 4,
    fontSize: 14,
  },
  skillBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  skillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  actionContainer: {
    marginBottom: 16,
  },
  friendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 122, 255, 0.08)',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 122, 255, 0.2)',
    gap: 8,
  },
  pendingButton: {
    backgroundColor: 'rgba(245, 158, 11, 0.08)',
    borderColor: 'rgba(245, 158, 11, 0.2)',
  },
  friendsButton: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
  },
  friendButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  statsCard: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  matchesCard: {
    borderRadius: 12,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  matchItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  matchInfo: {
    flex: 1,
  },
  matchTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  matchDate: {
    fontSize: 12,
  },
  matchStatus: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  matchStatusText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '600',
  },
  noMatches: {
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

export default PlayerProfile;
