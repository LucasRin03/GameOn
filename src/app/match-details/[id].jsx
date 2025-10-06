import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { doc as firestoreDoc, getDoc, collection, query, where, getDocs, updateDoc, arrayUnion, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebaseConfig';
import ThemedView from '../../components/ThemedView';
import ThemedText from '../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const MatchDetails = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { themePreference } = useTheme();
  const isDark = themePreference === 'dark';
  
  const [match, setMatch] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const bgColor = isDark ? '#000' : '#E0F2FE';
  const cardBg = isDark ? '#1a1a1a' : '#FFFFFF';
  const textColor = isDark ? '#fff' : '#1a1a1a';
  const mutedText = isDark ? '#aaa' : '#6B7280';

  useEffect(() => {
    fetchMatchDetails();
  }, [id]);

  const fetchMatchDetails = async () => {
    try {
      const matchDoc = await getDoc(firestoreDoc(db, 'matches', id));
      if (matchDoc.exists()) {
        const matchData = { id: matchDoc.id, ...matchDoc.data() };
        console.log('📋 Match data loaded:', {
          id: matchData.id,
          createdBy: matchData.createdBy,
          currentUser: auth.currentUser?.uid,
          startTime: matchData.startTime,
          matchDate: matchData.matchDate,
          participants: matchData.participants
        });
        setMatch(matchData);

        // Fetch participant details
        if (matchData.participants && matchData.participants.length > 0) {
          const participantPromises = matchData.participants.map(async (uid) => {
            const userDoc = await getDoc(firestoreDoc(db, 'users', uid));
            return userDoc.exists() ? { id: uid, ...userDoc.data() } : null;
          });
          const participantData = (await Promise.all(participantPromises)).filter(Boolean);
          setParticipants(participantData);
        }

        // Fetch join requests if this is the creator's match
        if (matchData.createdBy === auth.currentUser?.uid) {
          console.log('🔍 Fetching join requests for match:', id);
          const requestsQuery = query(
            collection(db, 'joinRequests'),
            where('matchId', '==', id),
            where('status', '==', 'pending')
          );
          const requestsSnapshot = await getDocs(requestsQuery);
          console.log('📝 Found', requestsSnapshot.size, 'pending join requests');
          
          const requestsData = await Promise.all(
            requestsSnapshot.docs.map(async (doc) => {
              const requestData = doc.data();
              const userDoc = await getDoc(firestoreDoc(db, 'users', requestData.userId));
              return {
                id: doc.id,
                ...requestData,
                userData: userDoc.exists() ? userDoc.data() : null
              };
            })
          );
          setRequests(requestsData);
          console.log('✅ Processed join requests:', requestsData);
        }
      }
    } catch (error) {
      console.error('Error fetching match details:', error);
      Alert.alert('Error', 'Failed to load match details');
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptRequest = async (requestId, userId) => {
    try {
      // Get current match data to check capacity
      const matchDoc = await getDoc(firestoreDoc(db, 'matches', id));
      if (!matchDoc.exists()) {
        Alert.alert('Error', 'Match not found');
        return;
      }

      const matchData = matchDoc.data();
      const currentParticipants = matchData.participants || [];
      const playersNeeded = matchData.playersNeeded || 1;
      
      // Calculate total capacity based on match type
      // Singles: 2 total (creator + 1), Doubles: 4 total (creator + 3)
      const isDoubles = matchData.matchType === 'doubles';
      const totalCapacity = isDoubles ? 4 : 2;
      
      // Check if adding this user would exceed capacity
      if (currentParticipants.length >= totalCapacity) {
        Alert.alert('Error', 'Match is already full');
        return;
      }

      // Add user to match participants
      const matchRef = firestoreDoc(db, 'matches', id);
      const newParticipants = [...currentParticipants, userId];
      
      // Determine if match should be closed after adding this participant
      const shouldClose = newParticipants.length >= totalCapacity;
      
      await updateDoc(matchRef, {
        participants: newParticipants,
        ...(shouldClose && { status: 'full' }) // Close match if full
      });

      // Update request status
      const requestRef = firestoreDoc(db, 'joinRequests', requestId);
      await updateDoc(requestRef, {
        status: 'accepted',
        respondedAt: new Date().toISOString()
      });

      const message = shouldClose ? 
        'Join request accepted! Match is now full.' : 
        'Join request accepted!';
      
      Alert.alert('Success', message);
      fetchMatchDetails(); // Refresh data
    } catch (error) {
      console.error('Error accepting request:', error);
      Alert.alert('Error', 'Failed to accept request');
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      // Update request status
      const requestRef = firestoreDoc(db, 'joinRequests', requestId);
      await updateDoc(requestRef, {
        status: 'rejected',
        respondedAt: new Date().toISOString()
      });

      Alert.alert('Success', 'Join request rejected');
      fetchMatchDetails(); // Refresh data
    } catch (error) {
      console.error('Error rejecting request:', error);
      Alert.alert('Error', 'Failed to reject request');
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) {
      console.warn('⚠️ formatDateTime called with empty dateString');
      return 'Date not available';
    }
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        console.warn('⚠️ Invalid date string:', dateString);
        return 'Invalid date';
      }
      
      return date.toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      console.error('❌ Error formatting date:', error, 'dateString:', dateString);
      return 'Date error';
    }
  };

  const isMatchCompleted = () => {
    if (!match) return false;
    const matchDateTime = new Date(`${match.matchDate}T${match.endTime}`);
    return matchDateTime < new Date();
  };

  const canAddResults = () => {
    if (!match || !auth.currentUser) return false;
    const isParticipant = match.participants && match.participants.includes(auth.currentUser.uid);
    const isCreator = match.createdBy === auth.currentUser.uid;
    return (isParticipant || isCreator) && isMatchCompleted();
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
          Loading match details...
        </ThemedText>
      </ThemedView>
    );
  }

  if (!match) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
          Match not found
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <>
      <Stack.Screen 
        options={{
          title: "Match Details",
          headerStyle: { backgroundColor: bgColor },
          headerTintColor: textColor,
          headerTitleStyle: { fontWeight: 'bold' }
        }} 
      />
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Match Info Card */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>Match Details</ThemedText>
          
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={20} color="#007AFF" />
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              {formatDateTime(match.startTime || match.matchDate)}
            </ThemedText>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={20} color="#007AFF" />
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              {match.location}
            </ThemedText>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="tennisball-outline" size={20} color="#007AFF" />
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              {match.matchType || 'Singles'} • {match.skillLevel === 'intermediate' ? 'Inter' : (match.skillLevel || 'Intermediate')}
            </ThemedText>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="person-outline" size={20} color="#007AFF" />
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              Host: {match.creatorName}
            </ThemedText>
          </View>

          {match.notes && (
            <View style={styles.notesSection}>
              <ThemedText style={[styles.notesTitle, { color: textColor }]}>Notes:</ThemedText>
              <ThemedText style={[styles.notesText, { color: mutedText }]}>
                {match.notes}
              </ThemedText>
            </View>
          )}
        </View>

        {/* Participants Card */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>
            Participants ({participants.length}/{(match.playersNeeded || 1) + 1})
          </ThemedText>
          
          {participants.map((participant, index) => (
            <View key={participant.id} style={styles.participantRow}>
              <View style={styles.participantInfo}>
                <ThemedText style={[styles.participantName, { color: textColor }]}>
                  {participant.displayName || participant.username}
                </ThemedText>
                {participant.id === match.createdBy && (
                  <View style={styles.hostBadge}>
                    <ThemedText style={styles.hostBadgeText}>Host</ThemedText>
                  </View>
                )}
              </View>
            </View>
          ))}
        </View>

        {/* Join Requests (only for match creator) */}
        {match.createdBy === auth.currentUser?.uid ? (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              Join Requests ({requests.length})
            </ThemedText>
            
            {requests.length > 0 ? (
              requests.map((request) => (
                <View key={request.id} style={styles.requestRow}>
                  <View style={styles.requestInfo}>
                    <ThemedText style={[styles.requestName, { color: textColor }]}>
                      {request.userData?.displayName || request.userData?.username || 'Unknown User'}
                    </ThemedText>
                    <ThemedText style={[styles.requestTime, { color: mutedText }]}>
                      Requested {new Date(request.createdAt).toLocaleDateString()}
                    </ThemedText>
                  </View>
                  <View style={styles.requestActions}>
                    <TouchableOpacity 
                      style={styles.acceptButton}
                      onPress={() => handleAcceptRequest(request.id, request.userId)}
                    >
                      <ThemedText style={styles.acceptButtonText}>Accept</ThemedText>
                    </TouchableOpacity>
                    <TouchableOpacity 
                      style={styles.rejectButton}
                      onPress={() => handleRejectRequest(request.id)}
                    >
                      <ThemedText style={styles.rejectButtonText}>Reject</ThemedText>
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            ) : (
              <ThemedText style={[styles.infoText, { color: mutedText, fontStyle: 'italic' }]}>
                No pending join requests
              </ThemedText>
            )}
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              Debug Info
            </ThemedText>
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              Match Creator: {match.createdBy}
            </ThemedText>
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              Current User: {auth.currentUser?.uid}
            </ThemedText>
            <ThemedText style={[styles.infoText, { color: textColor }]}>
              Is Creator: {String(match.createdBy === auth.currentUser?.uid)}
            </ThemedText>
          </View>
        )}

        {/* Match Results Section */}
        {match.results && (
          <View style={[styles.card, { backgroundColor: cardBg }]}>
            <ThemedText style={[styles.title, { color: textColor }]}>
              Match Results
            </ThemedText>
            
            <View style={styles.resultsContainer}>
              <View style={styles.winnerSection}>
                <Ionicons name="trophy" size={24} color="#FFD700" />
                <ThemedText style={[styles.winnerText, { color: textColor }]}>
                  Winner: {match.results.winner === 'player1' ? 'Player 1' : 'Player 2'}
                </ThemedText>
              </View>
              
              {match.results.sets && match.results.sets.length > 0 && (
                <View style={styles.scoresSection}>
                  <ThemedText style={[styles.scoresTitle, { color: textColor }]}>
                    Set Scores
                  </ThemedText>
                  {match.results.sets.map((set, index) => (
                    <View key={index} style={styles.setScore}>
                      <ThemedText style={[styles.setLabel, { color: mutedText }]}>
                        Set {index + 1}:
                      </ThemedText>
                      <ThemedText style={[styles.scoreText, { color: textColor }]}>
                        {set.player1} - {set.player2}
                      </ThemedText>
                    </View>
                  ))}
                </View>
              )}
              
              {match.results.rating > 0 && (
                <View style={styles.ratingSection}>
                  <ThemedText style={[styles.ratingLabel, { color: mutedText }]}>
                    Match Rating:
                  </ThemedText>
                  <View style={styles.starsContainer}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= match.results.rating ? 'star' : 'star-outline'}
                        size={16}
                        color={star <= match.results.rating ? '#FFD700' : mutedText}
                      />
                    ))}
                  </View>
                </View>
              )}
              
              {match.results.notes && (
                <View style={styles.notesSection}>
                  <ThemedText style={[styles.notesLabel, { color: mutedText }]}>
                    Notes:
                  </ThemedText>
                  <ThemedText style={[styles.notesText, { color: textColor }]}>
                    {match.results.notes}
                  </ThemedText>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Add Results Button */}
        {canAddResults() && (
          <TouchableOpacity
            style={styles.addResultsButton}
            onPress={() => router.push(`/match-results/${id}`)}
          >
            <Ionicons name="trophy-outline" size={20} color="white" />
            <ThemedText style={styles.addResultsButtonText}>
              {match.results ? 'Update Results' : 'Add Match Results'}
            </ThemedText>
          </TouchableOpacity>
        )}
        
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
  card: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  infoText: {
    fontSize: 16,
    flex: 1,
  },
  notesSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  notesTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  participantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  participantName: {
    fontSize: 16,
    fontWeight: '500',
  },
  hostBadge: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  hostBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  requestInfo: {
    flex: 1,
  },
  requestName: {
    fontSize: 16,
    fontWeight: '500',
  },
  requestTime: {
    fontSize: 12,
    marginTop: 2,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  acceptButton: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  rejectButton: {
    backgroundColor: '#EF4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  rejectButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Results styles
  resultsContainer: {
    gap: 16,
  },
  winnerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  winnerText: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  scoresSection: {
    gap: 8,
  },
  scoresTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  setScore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  setLabel: {
    fontSize: 14,
    minWidth: 50,
  },
  scoreText: {
    fontSize: 16,
    fontWeight: '500',
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratingLabel: {
    fontSize: 14,
  },
  starsContainer: {
    flexDirection: 'row',
    gap: 2,
  },
  notesSection: {
    gap: 4,
  },
  notesLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  addResultsButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
    marginHorizontal: 16,
    marginBottom: 16,
  },
  addResultsButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default MatchDetails;
