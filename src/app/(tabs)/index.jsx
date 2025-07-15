import { StyleSheet, ScrollView, TouchableOpacity, Platform, StatusBar, SafeAreaView, View } from 'react-native'
import { Link, useRouter, useFocusEffect } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { useState, useCallback } from 'react'
import { auth, db } from '../../utils/firebaseConfig'
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore'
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
        
        // Get friends count (placeholder for now - you'll need to implement the actual friends system)
        const friendsRef = collection(db, 'friends')
        const q = query(friendsRef, where('userId', '==', user.uid))
        const friendsSnap = await getDocs(q)
        setFriendsCount(friendsSnap.size)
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

  useFocusEffect(
    useCallback(() => {
      loadUserPreferences()
    }, [loadUserPreferences])
  )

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
                    Host a new tennis match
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

          {/* Upcoming Matches */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <ThemedText style={styles.sectionTitle}>Upcoming Matches</ThemedText>
              <TouchableOpacity>
                <ThemedText style={styles.seeAllButton}>See All</ThemedText>
              </TouchableOpacity>
            </View>
            <View style={styles.matchCard}>
              <View style={styles.emptyStateContainer}>
                <Ionicons name="calendar-outline" size={40} color="#666" />
                <ThemedText style={styles.emptyStateTitle}>No upcoming matches</ThemedText>
                <ThemedText style={styles.emptyStateText}>
                  Create or join a match to get started!
                </ThemedText>
              </View>
            </View>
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
    width: 80,  // Increased from 60
    height: 80, // Increased from 60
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
});