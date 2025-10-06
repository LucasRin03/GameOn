import { StyleSheet, ScrollView, TouchableOpacity, Platform, StatusBar, SafeAreaView, View } from 'react-native'
import { Link, useRouter, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useState, useCallback } from 'react'
import { auth, db } from '../../utils/firebaseConfig'
import { doc, getDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore'
import { signOut } from 'firebase/auth'
import { Alert } from 'react-native'

import ThemedView from "../../components/ThemedView"
import ThemedText from "../../components/ThemedText"
import ThemedLogo from "../../components/ThemedLogo"
import Spacer from "../../components/Spacer"

const Home = () => {
  const router = useRouter()
  const [userSkillLevel, setUserSkillLevel] = useState('Not Set')
  const [userPreferredLocation, setUserPreferredLocation] = useState('Not Set')
  const [isLoadingPreferences, setIsLoadingPreferences] = useState(true)
  const [userName, setUserName] = useState('')
  const [friendsCount, setFriendsCount] = useState(0)
  const [upcomingMatches, setUpcomingMatches] = useState([])
  const [isLoadingMatches, setIsLoadingMatches] = useState(false)

  const loadUserPreferences = useCallback(async () => {
    try {
      setIsLoadingPreferences(true)
      const user = auth.currentUser
      if (!user) {
        setUserSkillLevel('Not Set')
        setUserPreferredLocation('Not Set')
        return
      }

      const userDocRef = doc(db, 'users', user.uid)
      const userDocSnap = await getDoc(userDocRef)

      if (userDocSnap.exists()) {
        const data = userDocSnap.data()
        setUserSkillLevel(data.skillLevel || 'Not Set')
        setUserPreferredLocation(data.preferredLocation || 'Not Set')
        setUserName(data.displayName || data.username || 'Player')
        
        // Get friends count from the friendships system
        const friendshipsQuery = query(
          collection(db, 'friendships'),
          where('users', 'array-contains', user.uid),
          where('status', '==', 'friends')
        );
        const friendshipsSnap = await getDocs(friendshipsQuery)
        setFriendsCount(friendshipsSnap.size)
      } else {
        setUserSkillLevel('Not Set')
        setUserPreferredLocation('Not Set')
      }
    } catch (error) {
      console.error('Error loading user preferences:', error)
      setUserSkillLevel('Not Set')
      setUserPreferredLocation('Not Set')
    } finally {
      setIsLoadingPreferences(false)
    }
  }, [])

  // Helper function to validate match data
  const isValidMatchData = (matchData) => {
    if (!matchData.matchDate || !matchData.startTime) {
      return false;
    }
    
    try {
      const testDate = new Date(`${matchData.matchDate}T${matchData.startTime}`);
      return !isNaN(testDate.getTime());
    } catch {
      return false;
    }
  };

  const loadUpcomingMatches = useCallback(async () => {
    try {
      setIsLoadingMatches(true);
      const user = auth.currentUser;
      if (!user) {
        console.log('📅 No user logged in, clearing matches');
        setUpcomingMatches([]);
        return;
      }

      console.log('📅 Loading upcoming matches for user:', user.uid);

      // Query matches where user is a participant
      const matchesQuery = query(
        collection(db, 'matches'),
        where('participants', 'array-contains', user.uid)
      );
      
      const matchesSnapshot = await getDocs(matchesQuery);
      const matches = [];

      console.log('📅 Found', matchesSnapshot.size, 'matches where user is participant');

      matchesSnapshot.docs.forEach(doc => {
        const matchData = { id: doc.id, ...doc.data() };
        
        console.log('📅 Checking participant match:', {
          id: matchData.id,
          matchDate: matchData.matchDate,
          startTime: matchData.startTime,
          participants: matchData.participants,
          status: matchData.status
        });
        
        // Validate match data before processing
        if (!isValidMatchData(matchData)) {
          console.log('⚠️ Skipping match with invalid date/time:', {
            id: matchData.id,
            matchDate: matchData.matchDate,
            startTime: matchData.startTime
          });
          return;
        }

        try {
          const matchDateTime = new Date(`${matchData.matchDate}T${matchData.startTime}`);
          const now = new Date();
          
          console.log('📅 Match time check:', {
            matchDateTime: matchDateTime.toISOString(),
            now: now.toISOString(),
            isFuture: matchDateTime > now
          });
          
          // Include if future match and user is a participant
          if (matchDateTime > now && matchData.participants && matchData.participants.includes(user.uid)) {
            console.log('✅ Adding participant match to calendar:', matchData.id);
            matches.push(matchData);
          }
        } catch (dateError) {
          console.error('❌ Error parsing date for match:', matchData.id, dateError);
        }
      });

      // Also check matches created by user
      const createdMatchesQuery = query(
        collection(db, 'matches'),
        where('createdBy', '==', user.uid)
      );
      
      const createdSnapshot = await getDocs(createdMatchesQuery);
      console.log('📅 Found', createdSnapshot.size, 'matches created by user');
      
      createdSnapshot.docs.forEach(doc => {
        const matchData = { id: doc.id, ...doc.data() };
        
        console.log('📅 Checking created match:', {
          id: matchData.id,
          matchDate: matchData.matchDate,
          startTime: matchData.startTime,
          participants: matchData.participants,
          status: matchData.status
        });
        
        // Validate match data before processing
        if (!isValidMatchData(matchData)) {
          console.log('⚠️ Skipping created match with invalid date/time:', {
            id: matchData.id,
            matchDate: matchData.matchDate,
            startTime: matchData.startTime
          });
          return;
        }

        try {
          const matchDateTime = new Date(`${matchData.matchDate}T${matchData.startTime}`);
          const now = new Date();
          
          // Include if future match created by user
          if (matchDateTime > now) {
            // Check if not already in the array (avoid duplicates)
            if (!matches.find(m => m.id === matchData.id)) {
              console.log('✅ Adding created match to calendar:', matchData.id);
              matches.push(matchData);
            } else {
              console.log('⚠️ Skipping duplicate created match:', matchData.id);
            }
          }
        } catch (dateError) {
          console.error('❌ Error parsing date for created match:', matchData.id, dateError);
        }
      });

      // Sort by date/time with error handling
      matches.sort((a, b) => {
        try {
          const dateA = new Date(`${a.matchDate}T${a.startTime}`);
          const dateB = new Date(`${b.matchDate}T${b.startTime}`);
          
          // Validate dates before comparing
          if (isNaN(dateA.getTime()) || isNaN(dateB.getTime())) {
            console.log('⚠️ Invalid date in sorting, using fallback order');
            return 0; // Keep original order if dates are invalid
          }
          
          return dateA - dateB;
        } catch (sortError) {
          console.error('❌ Error sorting matches:', sortError);
          return 0;
        }
      });

      console.log('📅 Final calendar matches:', matches.length, matches.map(m => ({ id: m.id, date: m.matchDate, time: m.startTime })));
      setUpcomingMatches(matches);
    } catch (error) {
      console.error('Error loading upcoming matches:', error);
      setUpcomingMatches([]);
    } finally {
      setIsLoadingMatches(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadUserPreferences();
      loadUpcomingMatches();
    }, [loadUserPreferences, loadUpcomingMatches])
  )

  const formatMatchDateTime = (matchDate, startTime) => {
    try {
      const date = new Date(`${matchDate}T${startTime}`);
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const isToday = date.toDateString() === today.toDateString();
      const isTomorrow = date.toDateString() === tomorrow.toDateString();
      
      if (isToday) {
        return `Today, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      } else if (isTomorrow) {
        return `Tomorrow, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      } else {
        return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      }
    } catch (error) {
      return `${matchDate}, ${startTime}`;
    }
  };

  const getWeekDays = () => {
    const today = new Date();
    const currentDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const startOfWeek = new Date(today);
    startOfWeek.setDate(today.getDate() - currentDay); // Start from Sunday
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(startOfWeek);
      day.setDate(startOfWeek.getDate() + i);
      days.push(day);
    }
    return days;
  };

  const getMatchesForDay = (date) => {
    const dateString = date.toISOString().split('T')[0];
    return upcomingMatches.filter(match => {
      const matchDate = new Date(match.matchDate).toISOString().split('T')[0];
      return matchDate === dateString;
    });
  };

  const renderWeeklyCalendar = () => {
    const weekDays = getWeekDays();
    const today = new Date().toDateString();

    return (
      <View style={styles.weeklyCalendar}>
        <View style={styles.weekHeader}>
          {weekDays.map((day, index) => {
            const isToday = day.toDateString() === today;
            const dayMatches = getMatchesForDay(day);
            
            return (
              <View key={index} style={[styles.dayColumn, isToday && styles.todayColumn]}>
                <View style={[styles.dayHeader, isToday && styles.todayHeader]}>
                  <ThemedText style={[
                    styles.dayName, 
                    isToday && styles.todayText
                  ]}>
                    {day.toLocaleDateString([], { weekday: 'short' })}
                  </ThemedText>
                  <ThemedText style={[
                    styles.dayNumber, 
                    isToday && styles.todayText
                  ]}>
                    {day.getDate()}
                  </ThemedText>
                </View>
                
                <View style={styles.dayMatches}>
                  {dayMatches.length > 0 ? (
                    dayMatches.slice(0, 2).map((match, matchIndex) => (
                      <TouchableOpacity
                        key={match.id}
                        style={styles.miniMatchCard}
                        onPress={() => router.push(`/match-details/${match.id}`)}
                      >
                        <View style={styles.miniMatchTime}>
                          <Ionicons name="time-outline" size={10} color="#007AFF" />
                          <ThemedText style={styles.miniMatchTimeText}>
                            {new Date(`${match.matchDate}T${match.startTime}`).toLocaleTimeString([], { 
                              hour: 'numeric', 
                              minute: '2-digit' 
                            })}
                          </ThemedText>
                        </View>
                        <ThemedText style={styles.miniMatchType} numberOfLines={1}>
                          {match.matchType || 'Singles'}
                        </ThemedText>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={styles.noMatchesIndicator}>
                      <ThemedText style={styles.noMatchesText}>—</ThemedText>
                    </View>
                  )}
                  
                  {dayMatches.length > 2 && (
                    <TouchableOpacity 
                      style={styles.moreMatchesIndicator}
                      onPress={() => router.push('/(tabs)/players?tab=games')}
                    >
                      <ThemedText style={styles.moreMatchesText}>
                        +{dayMatches.length - 2}
                      </ThemedText>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  };

  const renderMatchItem = (match) => (
    <TouchableOpacity 
      key={match.id} 
      style={styles.matchItem}
      onPress={() => router.push(`/match-details/${match.id}`)}
    >
      <View style={styles.matchItemContent}>
        <View style={styles.matchItemHeader}>
          <View style={styles.matchTypeContainer}>
            <Ionicons name="tennisball" size={16} color="#007AFF" />
            <ThemedText style={styles.matchType}>
              {match.matchType || 'Singles'}
            </ThemedText>
          </View>
          <View style={styles.matchStatusBadge}>
            <ThemedText style={styles.matchStatusText}>Confirmed</ThemedText>
          </View>
        </View>
        
        <ThemedText style={styles.matchLocation} numberOfLines={1}>
          📍 {match.location}
        </ThemedText>
        
        <View style={styles.matchDetails}>
          <View style={styles.matchDetailItem}>
            <Ionicons name="time-outline" size={14} color="#666" />
            <ThemedText style={styles.matchDetailText}>
              {formatMatchDateTime(match.matchDate, match.startTime)}
            </ThemedText>
          </View>
          <View style={styles.matchDetailItem}>
            <Ionicons name="people-outline" size={14} color="#666" />
            <ThemedText style={styles.matchDetailText}>
              {(match.participants?.length || 0) + 1} players
            </ThemedText>
          </View>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#999" />
    </TouchableOpacity>
  );

  const renderQuickStats = () => (
    <View style={styles.statsContainer}>
      <View style={styles.statCard}>
        <Ionicons name="trophy-outline" size={24} color="#007AFF" />
        <ThemedText style={styles.statValue}>0</ThemedText>
        <ThemedText style={styles.statLabel}>Matches Won</ThemedText>
      </View>
      <View style={styles.statCard}>
        <Ionicons name="tennisball-outline" size={24} color="#007AFF" />
        <ThemedText style={styles.statValue}>0</ThemedText>
        <ThemedText style={styles.statLabel}>Matches Played</ThemedText>
      </View>
      <View style={styles.statCard}>
        <Ionicons name="people-outline" size={24} color="#007AFF" />
        <ThemedText style={styles.statValue}>{friendsCount}</ThemedText>
        <ThemedText style={styles.statLabel}>Friends</ThemedText>
      </View>
    </View>
  )

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#E0F2FE' }}>
        <ScrollView 
          style={styles.scrollView} 
          contentContainerStyle={styles.scrollContent}
        >
          {/* Welcome Header */}
          <View style={styles.welcomeHeader}>
            <ThemedLogo style={styles.logo} />
            <View style={styles.welcomeText}>
              <ThemedText style={styles.greeting}>Welcome back,</ThemedText>
              <ThemedText style={styles.userName}>{userName}</ThemedText>
            </View>
          </View>

          {/* Quick Stats */}
          {renderQuickStats()}

          {/* Action Cards */}
          <View style={styles.actionCards}>
            <TouchableOpacity 
              style={[styles.actionCard, styles.createMatchCard]}
              onPress={() => router.push('/create-match')}
            >
              <View style={styles.actionCardContent}>
                <Ionicons name="add-circle" size={32} color="#007AFF" />
                <View style={styles.actionCardText}>
                  <ThemedText style={styles.actionCardTitle}>Create Match</ThemedText>
                  <ThemedText style={styles.actionCardDescription}>
                    Host a new match
                  </ThemedText>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#007AFF" />
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, styles.findMatchCard]}
              onPress={() => router.push('/communities')}
            >
              <View style={styles.actionCardContent}>
                <Ionicons name="search" size={32} color="#007AFF" />
                <View style={styles.actionCardText}>
                  <ThemedText style={styles.actionCardTitle}>Find Communities</ThemedText>
                  <ThemedText style={styles.actionCardDescription}>
                    Join existing communities nearby
                  </ThemedText>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={24} color="#007AFF" />
            </TouchableOpacity>
          </View>

          {/* Weekly Calendar */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Matches This Week</ThemedText>
              <TouchableOpacity onPress={() => router.push('/(tabs)/players?tab=games')}>
                <ThemedText style={styles.seeAllButton}>See All</ThemedText>
              </TouchableOpacity>
            </View>
            
            {isLoadingMatches ? (
              <View style={styles.matchCard}>
                <View style={styles.emptyStateContainer}>
                  <Ionicons name="refresh-outline" size={40} color="#666" />
                  <ThemedText style={styles.emptyStateTitle}>Loading matches...</ThemedText>
                </View>
              </View>
            ) : (
              renderWeeklyCalendar()
            )}
            
            {/* Next Few Matches List */}
            {upcomingMatches.length > 0 && (
              <View style={styles.nextMatchesSection}>
                <ThemedText style={styles.nextMatchesTitle}>Next Matches</ThemedText>
                <View style={styles.matchesContainer}>
                  {upcomingMatches.slice(0, 2).map(renderMatchItem)}
                  {upcomingMatches.length > 2 && (
                    <TouchableOpacity 
                      style={styles.showMoreButton}
                      onPress={() => router.push('/(tabs)/players?tab=games')}
                    >
                      <ThemedText style={styles.showMoreText}>
                        +{upcomingMatches.length - 2} more matches
                      </ThemedText>
                      <Ionicons name="chevron-forward" size={16} color="#007AFF" />
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  )
}

export default Home

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  welcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 96,  // Increased for better visibility
    height: 96, // Increased for better visibility
    resizeMode: 'contain',
  },
  welcomeText: {
    marginLeft: 12,
  },
  greeting: {
    fontSize: 16,
    color: '#666',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  actionCards: {
    gap: 16,
    marginBottom: 24,
  },
  actionCard: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  actionCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  actionCardText: {
    marginLeft: 16,
    flex: 1,
  },
  actionCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  actionCardDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  seeAllButton: {
    color: '#007AFF',
    fontSize: 16,
  },
  matchCard: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyStateContainer: {
    alignItems: 'center',
    padding: 20,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  matchesContainer: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  matchItem: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  matchItemContent: {
    flex: 1,
  },
  matchItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  matchTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchType: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginLeft: 6,
  },
  matchStatusBadge: {
    backgroundColor: '#E8F5E8',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  matchStatusText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#4CAF50',
  },
  matchLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  matchDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  matchDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchDetailText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  showMoreButton: {
    backgroundColor: '#F0F9FF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 4,
  },
  showMoreText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  // Weekly Calendar Styles
  weeklyCalendar: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  todayColumn: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    borderRadius: 12,
    paddingVertical: 8,
  },
  dayHeader: {
    alignItems: 'center',
    marginBottom: 8,
    paddingVertical: 4,
  },
  todayHeader: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dayName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    textTransform: 'uppercase',
  },
  dayNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 2,
  },
  todayText: {
    color: 'white',
  },
  dayMatches: {
    width: '100%',
    minHeight: 60,
    gap: 4,
  },
  miniMatchCard: {
    backgroundColor: 'white',
    borderRadius: 6,
    padding: 6,
    borderLeftWidth: 3,
    borderLeftColor: '#007AFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  miniMatchTime: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginBottom: 2,
  },
  miniMatchTimeText: {
    fontSize: 10,
    color: '#007AFF',
    fontWeight: '500',
  },
  miniMatchType: {
    fontSize: 10,
    color: '#333',
    fontWeight: '600',
  },
  noMatchesIndicator: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 40,
  },
  noMatchesText: {
    fontSize: 16,
    color: '#ccc',
    fontWeight: '300',
  },
  moreMatchesIndicator: {
    backgroundColor: '#E8F4FD',
    borderRadius: 4,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreMatchesText: {
    fontSize: 10,
    color: '#007AFF',
    fontWeight: '600',
  },
  nextMatchesSection: {
    marginTop: 16,
  },
  nextMatchesTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 12,
  },
});