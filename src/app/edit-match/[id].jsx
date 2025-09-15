import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebaseConfig';
import ThemedView from '../../components/ThemedView';
import ThemedText from '../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';

const EditMatch = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { themePreference } = useTheme();
  const isDark = themePreference === 'dark';
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [match, setMatch] = useState(null);
  
  // Editable fields
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [playersNeeded, setPlayersNeeded] = useState(1);
  const [skillLevel, setSkillLevel] = useState('intermediate');
  const [matchType, setMatchType] = useState('singles');

  const bgColor = isDark ? '#000' : '#E0F2FE';
  const cardBg = isDark ? '#1a1a1a' : '#FFFFFF';
  const textColor = isDark ? '#fff' : '#1a1a1a';
  const mutedText = isDark ? '#aaa' : '#6B7280';

  useEffect(() => {
    fetchMatch();
  }, [id]);

  const fetchMatch = async () => {
    try {
      const matchDoc = await getDoc(doc(db, 'matches', id));
      if (matchDoc.exists()) {
        const matchData = matchDoc.data();
        
        // Check if current user is the creator
        if (matchData.createdBy !== auth.currentUser?.uid) {
          Alert.alert('Access Denied', 'You can only edit matches you created');
          router.back();
          return;
        }

        setMatch(matchData);
        setLocation(matchData.location || '');
        setNotes(matchData.notes || '');
        setPlayersNeeded(matchData.playersNeeded || 1);
        setSkillLevel(matchData.skillLevel || 'intermediate');
        setMatchType(matchData.matchType || 'singles');
      } else {
        Alert.alert('Error', 'Match not found');
        router.back();
      }
    } catch (error) {
      console.error('Error fetching match:', error);
      Alert.alert('Error', 'Failed to load match details');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!location.trim()) {
      Alert.alert('Error', 'Location is required');
      return;
    }

    try {
      setSaving(true);
      const matchRef = doc(db, 'matches', id);
      await updateDoc(matchRef, {
        location: location.trim(),
        notes: notes.trim(),
        playersNeeded,
        skillLevel,
        matchType,
        updatedAt: new Date().toISOString()
      });

      Alert.alert('Success', 'Match updated successfully!', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error('Error updating match:', error);
      Alert.alert('Error', 'Failed to update match');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
          Loading match...
        </ThemedText>
      </ThemedView>
    );
  }

  return (
    <>
      <Stack.Screen 
        options={{
          title: "Edit Match",
          headerStyle: { backgroundColor: bgColor },
          headerTintColor: textColor,
          headerTitleStyle: { fontWeight: 'bold' }
        }} 
      />
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        
        {/* Location */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Location</ThemedText>
          <TextInput
            style={[styles.input, { backgroundColor: isDark ? '#2a2a2a' : '#F8FDFF', color: textColor }]}
            value={location}
            onChangeText={setLocation}
            placeholder="Enter match location"
            placeholderTextColor={mutedText}
            multiline
          />
        </ThemedView>

        {/* Match Type */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Match Type</ThemedText>
          <ThemedView style={styles.optionsContainer}>
            {['singles', 'doubles'].map((type) => (
              <TouchableOpacity
                key={type}
                style={[
                  styles.optionButton,
                  matchType === type && styles.optionButtonActive
                ]}
                onPress={() => setMatchType(type)}
              >
                <ThemedText style={[
                  styles.optionText,
                  matchType === type && styles.optionTextActive
                ]}>
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </ThemedView>
        </ThemedView>

        {/* Skill Level */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Skill Level</ThemedText>
          <ThemedView style={styles.optionsContainer}>
            {['beginner', 'intermediate', 'advanced'].map((level) => (
              <TouchableOpacity
                key={level}
                style={[
                  styles.optionButton,
                  skillLevel === level && styles.optionButtonActive
                ]}
                onPress={() => setSkillLevel(level)}
              >
                <ThemedText style={[
                  styles.optionText,
                  skillLevel === level && styles.optionTextActive
                ]}>
                  {level === 'intermediate' ? 'Inter' : level.charAt(0).toUpperCase() + level.slice(1)}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </ThemedView>
        </ThemedView>

        {/* Players Needed */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Players Needed</ThemedText>
          <ThemedView style={styles.playersContainer}>
            <TouchableOpacity
              style={styles.playersButton}
              onPress={() => setPlayersNeeded(Math.max(1, playersNeeded - 1))}
            >
              <Ionicons name="remove" size={24} color="#007AFF" />
            </TouchableOpacity>
            <ThemedText style={[styles.playersCount, { color: textColor }]}>{playersNeeded}</ThemedText>
            <TouchableOpacity
              style={styles.playersButton}
              onPress={() => setPlayersNeeded(Math.min(4, playersNeeded + 1))}
            >
              <Ionicons name="add" size={24} color="#007AFF" />
            </TouchableOpacity>
          </ThemedView>
        </ThemedView>

        {/* Notes */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Notes (Optional)</ThemedText>
          <TextInput
            style={[styles.notesInput, { backgroundColor: isDark ? '#2a2a2a' : '#F8FDFF', color: textColor }]}
            value={notes}
            onChangeText={setNotes}
            placeholder="Add any additional notes about the match..."
            placeholderTextColor={mutedText}
            multiline
            numberOfLines={4}
          />
        </ThemedView>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          <ThemedText style={styles.saveButtonText}>
            {saving ? 'Saving...' : 'Save Changes'}
          </ThemedText>
        </TouchableOpacity>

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
    paddingBottom: 40,
  },
  section: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  input: {
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    minHeight: 50,
  },
  optionsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  optionButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: '#F8FDFF',
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  optionButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  optionText: {
    fontWeight: '600',
    fontSize: 13,
    color: '#333',
  },
  optionTextActive: {
    color: 'white',
    fontSize: 13,
  },
  playersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  playersButton: {
    padding: 10,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
  },
  playersCount: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  notesInput: {
    borderRadius: 10,
    padding: 15,
    fontSize: 16,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  saveButtonDisabled: {
    backgroundColor: '#6B7280',
    opacity: 0.7,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default EditMatch;
