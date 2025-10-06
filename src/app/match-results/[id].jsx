import { useState, useEffect } from 'react'
import { StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, View } from 'react-native'
import { useRouter, useLocalSearchParams, Stack } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { auth, db } from '../../utils/firebaseConfig'
import { doc as firestoreDoc, getDoc, updateDoc } from 'firebase/firestore'

import ThemedView from "../../components/ThemedView"
import ThemedText from "../../components/ThemedText"
import { useTheme } from '../../contexts/ThemeContext'

const MatchResults = () => {
  const router = useRouter()
  const { id } = useLocalSearchParams()
  const { theme } = useTheme()
  const [match, setMatch] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  
  // Results state
  const [player1Score, setPlayer1Score] = useState('')
  const [player2Score, setPlayer2Score] = useState('')
  const [sets, setSets] = useState([{ player1: '', player2: '' }])
  const [winner, setWinner] = useState('')
  const [matchNotes, setMatchNotes] = useState('')
  const [matchRating, setMatchRating] = useState(0)

  const bgColor = theme === 'dark' ? '#1a1a1a' : '#E0F2FE'
  const cardBg = theme === 'dark' ? '#2a2a2a' : '#F8FDFF'
  const textColor = theme === 'dark' ? '#ffffff' : '#333333'
  const mutedText = theme === 'dark' ? '#cccccc' : '#666666'

  useEffect(() => {
    fetchMatchDetails()
  }, [id])

  const fetchMatchDetails = async () => {
    try {
      setLoading(true)
      const matchDoc = await getDoc(firestoreDoc(db, 'matches', id))
      
      if (matchDoc.exists()) {
        const matchData = { id: matchDoc.id, ...matchDoc.data() }
        setMatch(matchData)
        
        // Pre-populate if results already exist
        if (matchData.results) {
          const results = matchData.results
          setPlayer1Score(results.player1Score || '')
          setPlayer2Score(results.player2Score || '')
          setSets(results.sets || [{ player1: '', player2: '' }])
          setWinner(results.winner || '')
          setMatchNotes(results.notes || '')
          setMatchRating(results.rating || 0)
        }
      } else {
        Alert.alert('Error', 'Match not found')
        router.back()
      }
    } catch (error) {
      console.error('Error fetching match:', error)
      Alert.alert('Error', 'Failed to load match details')
    } finally {
      setLoading(false)
    }
  }

  const addSet = () => {
    setSets([...sets, { player1: '', player2: '' }])
  }

  const removeSet = (index) => {
    if (sets.length > 1) {
      const newSets = sets.filter((_, i) => i !== index)
      setSets(newSets)
    }
  }

  const updateSet = (index, player, value) => {
    const newSets = [...sets]
    newSets[index][player] = value
    setSets(newSets)
  }

  const validateResults = () => {
    if (!winner) {
      Alert.alert('Winner Required', 'Please select the match winner.')
      return false
    }

    // Check if at least one set has scores
    const hasValidSet = sets.some(set => set.player1 && set.player2)
    if (!hasValidSet) {
      Alert.alert('Scores Required', 'Please enter scores for at least one set.')
      return false
    }

    return true
  }

  const saveResults = async () => {
    if (!validateResults()) return

    try {
      setSaving(true)
      const user = auth.currentUser
      if (!user) {
        Alert.alert('Error', 'You must be logged in to save results.')
        return
      }

      // Check if user is authorized to update results (creator or participant)
      const isAuthorized = match.createdBy === user.uid || 
                          (match.participants && match.participants.includes(user.uid))
      
      if (!isAuthorized) {
        Alert.alert('Unauthorized', 'Only match participants can update results.')
        return
      }

      const results = {
        player1Score,
        player2Score,
        sets: sets.filter(set => set.player1 || set.player2), // Remove empty sets
        winner,
        notes: matchNotes,
        rating: matchRating,
        updatedBy: user.uid,
        updatedAt: new Date().toISOString()
      }

      await updateDoc(firestoreDoc(db, 'matches', id), {
        results,
        status: 'completed'
      })

      Alert.alert(
        'Success',
        'Match results saved successfully!',
        [{ text: 'OK', onPress: () => router.back() }]
      )
    } catch (error) {
      console.error('Error saving results:', error)
      Alert.alert('Error', 'Failed to save results. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const formatDateTime = (matchDate, startTime) => {
    try {
      const date = new Date(`${matchDate}T${startTime}`)
      return date.toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch (error) {
      return `${matchDate} ${startTime}`
    }
  }

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <Stack.Screen
          options={{
            title: "Match Results",
            headerStyle: { backgroundColor: bgColor },
            headerTintColor: textColor,
            headerTitleStyle: { fontWeight: 'bold' }
          }}
        />
        <View style={styles.loadingContainer}>
          <Ionicons name="refresh-outline" size={40} color={mutedText} />
          <ThemedText style={[styles.loadingText, { color: mutedText }]}>
            Loading match details...
          </ThemedText>
        </View>
      </ThemedView>
    )
  }

  if (!match) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <Stack.Screen
          options={{
            title: "Match Results",
            headerStyle: { backgroundColor: bgColor },
            headerTintColor: textColor,
            headerTitleStyle: { fontWeight: 'bold' }
          }}
        />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={40} color="#FF5252" />
          <ThemedText style={styles.errorText}>Match not found</ThemedText>
        </View>
      </ThemedView>
    )
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
      <Stack.Screen
        options={{
          title: "Match Results",
          headerStyle: { backgroundColor: bgColor },
          headerTintColor: textColor,
          headerTitleStyle: { fontWeight: 'bold' }
        }}
      />
      
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Match Info */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>Match Details</ThemedText>
          <View style={styles.matchInfo}>
            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={16} color={mutedText} />
              <ThemedText style={[styles.infoText, { color: mutedText }]}>
                {formatDateTime(match.matchDate, match.startTime)}
              </ThemedText>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={16} color={mutedText} />
              <ThemedText style={[styles.infoText, { color: mutedText }]} numberOfLines={1}>
                {match.location}
              </ThemedText>
            </View>
            <View style={styles.infoRow}>
              <Ionicons name="tennisball-outline" size={16} color={mutedText} />
              <ThemedText style={[styles.infoText, { color: mutedText }]}>
                {match.matchType || 'Singles'} • {match.skillLevel || 'Intermediate'}
              </ThemedText>
            </View>
          </View>
        </View>

        {/* Winner Selection */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>Match Winner</ThemedText>
          <View style={styles.winnerContainer}>
            <TouchableOpacity
              style={[
                styles.winnerButton,
                winner === 'player1' && styles.winnerButtonActive
              ]}
              onPress={() => setWinner('player1')}
            >
              <Ionicons 
                name={winner === 'player1' ? 'trophy' : 'trophy-outline'} 
                size={24} 
                color={winner === 'player1' ? '#FFD700' : mutedText} 
              />
              <ThemedText style={[
                styles.winnerText,
                { color: winner === 'player1' ? '#FFD700' : textColor }
              ]}>
                Player 1
              </ThemedText>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.winnerButton,
                winner === 'player2' && styles.winnerButtonActive
              ]}
              onPress={() => setWinner('player2')}
            >
              <Ionicons 
                name={winner === 'player2' ? 'trophy' : 'trophy-outline'} 
                size={24} 
                color={winner === 'player2' ? '#FFD700' : mutedText} 
              />
              <ThemedText style={[
                styles.winnerText,
                { color: winner === 'player2' ? '#FFD700' : textColor }
              ]}>
                Player 2
              </ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        {/* Set Scores */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.title, { color: textColor }]}>Set Scores</ThemedText>
            <TouchableOpacity onPress={addSet} style={styles.addButton}>
              <Ionicons name="add-circle-outline" size={24} color="#007AFF" />
            </TouchableOpacity>
          </View>
          
          {sets.map((set, index) => (
            <View key={index} style={styles.setRow}>
              <ThemedText style={[styles.setLabel, { color: textColor }]}>
                Set {index + 1}
              </ThemedText>
              <View style={styles.scoreInputs}>
                <TextInput
                  style={[styles.scoreInput, { color: textColor }]}
                  placeholder="P1"
                  placeholderTextColor={mutedText}
                  value={set.player1}
                  onChangeText={(value) => updateSet(index, 'player1', value)}
                  keyboardType="numeric"
                  maxLength={2}
                />
                <ThemedText style={[styles.scoreSeparator, { color: mutedText }]}>-</ThemedText>
                <TextInput
                  style={[styles.scoreInput, { color: textColor }]}
                  placeholder="P2"
                  placeholderTextColor={mutedText}
                  value={set.player2}
                  onChangeText={(value) => updateSet(index, 'player2', value)}
                  keyboardType="numeric"
                  maxLength={2}
                />
              </View>
              {sets.length > 1 && (
                <TouchableOpacity onPress={() => removeSet(index)}>
                  <Ionicons name="remove-circle-outline" size={20} color="#FF5252" />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>

        {/* Match Rating */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>Match Rating</ThemedText>
          <View style={styles.ratingContainer}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setMatchRating(star)}
                style={styles.starButton}
              >
                <Ionicons
                  name={star <= matchRating ? 'star' : 'star-outline'}
                  size={32}
                  color={star <= matchRating ? '#FFD700' : mutedText}
                />
              </TouchableOpacity>
            ))}
          </View>
          <ThemedText style={[styles.ratingText, { color: mutedText }]}>
            {matchRating === 0 ? 'Tap to rate this match' : 
             matchRating === 1 ? 'Poor' :
             matchRating === 2 ? 'Fair' :
             matchRating === 3 ? 'Good' :
             matchRating === 4 ? 'Great' : 'Excellent'}
          </ThemedText>
        </View>

        {/* Match Notes */}
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.title, { color: textColor }]}>Match Notes</ThemedText>
          <TextInput
            style={[styles.notesInput, { color: textColor, borderColor: mutedText }]}
            placeholder="Add notes about the match (optional)..."
            placeholderTextColor={mutedText}
            multiline
            numberOfLines={4}
            value={matchNotes}
            onChangeText={setMatchNotes}
            textAlignVertical="top"
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={saveResults}
          disabled={saving}
        >
          <Ionicons 
            name={saving ? 'refresh-outline' : 'checkmark-circle-outline'} 
            size={20} 
            color="white" 
          />
          <ThemedText style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Save Results'}
          </ThemedText>
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  )
}

export default MatchResults

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#FF5252',
  },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  matchInfo: {
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    flex: 1,
  },
  winnerContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  winnerButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  winnerButtonActive: {
    borderColor: '#FFD700',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
  },
  winnerText: {
    fontSize: 16,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  addButton: {
    padding: 4,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  setLabel: {
    fontSize: 16,
    fontWeight: '500',
    minWidth: 50,
  },
  scoreInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 8,
  },
  scoreInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 8,
    textAlign: 'center',
    fontSize: 16,
    minWidth: 50,
  },
  scoreSeparator: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  starButton: {
    padding: 4,
  },
  ratingText: {
    textAlign: 'center',
    fontSize: 14,
    fontStyle: 'italic',
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    minHeight: 100,
    fontSize: 14,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
})
