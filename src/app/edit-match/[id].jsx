import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, TextInput, View, Modal, Platform } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db, auth } from '../../utils/firebaseConfig';
import ThemedView from '../../components/ThemedView';
import ThemedText from '../../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';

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
  
  // Date/Time fields
  const [matchDate, setMatchDate] = useState(new Date());
  const [startTime, setStartTime] = useState(new Date());
  const [endTime, setEndTime] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showStartTimePicker, setShowStartTimePicker] = useState(false);
  const [showEndTimePicker, setShowEndTimePicker] = useState(false);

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
        
        // Initialize date/time fields
        if (matchData.matchDate) {
          setMatchDate(new Date(matchData.matchDate));
        }
        if (matchData.startTime) {
          setStartTime(new Date(matchData.startTime));
        }
        if (matchData.endTime) {
          setEndTime(new Date(matchData.endTime));
        }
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

  // Helper functions
  const roundToNearestHalfHour = (date) => {
    const d = new Date(date);
    const minutes = d.getMinutes();
    const roundedMinutes = Math.round(minutes / 30) * 30;
    d.setMinutes(roundedMinutes % 60);
    d.setSeconds(0);
    d.setMilliseconds(0);
    if (roundedMinutes === 60) {
      d.setHours(d.getHours() + 1);
      d.setMinutes(0);
    }
    return d;
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const validateDateTime = () => {
    // Enforce 1-day minimum scheduling
    const combinedDateTime = new Date(
      matchDate.getFullYear(),
      matchDate.getMonth(),
      matchDate.getDate(),
      startTime.getHours(),
      startTime.getMinutes()
    );
    
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    if (combinedDateTime < tomorrow) {
      Alert.alert(
        'Advance Booking Required', 
        'Tennis matches must be scheduled at least 1 day in advance.'
      );
      return false;
    }

    // Validate match duration (minimum 30 minutes)
    const durationMinutes = (endTime - startTime) / (1000 * 60);
    if (durationMinutes < 30) {
      Alert.alert(
        'Invalid Duration', 
        'Tennis matches must be at least 30 minutes long.'
      );
      return false;
    }

    return true;
  };

  const handleSave = async () => {
    if (!location.trim()) {
      Alert.alert('Error', 'Location is required');
      return;
    }

    if (!validateDateTime()) {
      return;
    }

    try {
      setSaving(true);
      
      // Combine date and time properly
      const combinedStartDateTime = new Date(
        matchDate.getFullYear(),
        matchDate.getMonth(),
        matchDate.getDate(),
        startTime.getHours(),
        startTime.getMinutes()
      );
      
      const combinedEndDateTime = new Date(
        matchDate.getFullYear(),
        matchDate.getMonth(),
        matchDate.getDate(),
        endTime.getHours(),
        endTime.getMinutes()
      );

      const matchRef = doc(db, 'matches', id);
      await updateDoc(matchRef, {
        location: location.trim(),
        notes: notes.trim(),
        playersNeeded,
        skillLevel,
        matchType,
        matchDate: matchDate.toISOString(),
        startTime: combinedStartDateTime.toISOString(),
        endTime: combinedEndDateTime.toISOString(),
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

        {/* Date & Time */}
        <ThemedView style={[styles.section, { backgroundColor: cardBg }]}>
          <ThemedText style={[styles.label, { color: textColor }]}>Date & Time</ThemedText>
          
          {/* Date Picker */}
          <TouchableOpacity 
            style={[styles.dateTimeButton, { backgroundColor: isDark ? '#2a2a2a' : '#F8FDFF' }]}
            onPress={() => setShowDatePicker(true)}
          >
            <Ionicons name="calendar" size={20} color="#007AFF" />
            <ThemedText style={[styles.dateTimeText, { color: textColor }]}>
              {formatDate(matchDate)}
            </ThemedText>
          </TouchableOpacity>

          {/* Time Pickers */}
          <View style={styles.timeContainer}>
            <TouchableOpacity 
              style={[styles.timeButton, { backgroundColor: isDark ? '#2a2a2a' : '#F8FDFF' }]}
              onPress={() => setShowStartTimePicker(true)}
            >
              <Ionicons name="time" size={16} color="#007AFF" />
              <ThemedText style={[styles.timeText, { color: textColor }]}>
                {formatTime(startTime)}
              </ThemedText>
            </TouchableOpacity>
            
            <ThemedText style={[styles.timeSeparator, { color: mutedText }]}>to</ThemedText>
            
            <TouchableOpacity 
              style={[styles.timeButton, { backgroundColor: isDark ? '#2a2a2a' : '#F8FDFF' }]}
              onPress={() => setShowEndTimePicker(true)}
            >
              <Ionicons name="hourglass" size={16} color="#007AFF" />
              <ThemedText style={[styles.timeText, { color: textColor }]}>
                {formatTime(endTime)}
              </ThemedText>
            </TouchableOpacity>
          </View>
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

        {/* Date Picker Modal */}
        <Modal
          transparent={true}
          animationType="fade"
          visible={showDatePicker}
          onRequestClose={() => setShowDatePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <DateTimePicker
                value={matchDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedDate) => {
                  console.log('Date picker event:', event.type, selectedDate);
                  
                  if (Platform.OS === 'android') {
                    setShowDatePicker(false);
                    if (event.type === 'set' && selectedDate) {
                      setMatchDate(selectedDate);
                    }
                  } else {
                    // iOS handling
                    if (selectedDate) {
                      setMatchDate(selectedDate);
                    }
                  }
                }}
                minimumDate={(() => {
                  const tomorrow = new Date();
                  tomorrow.setDate(tomorrow.getDate() + 1);
                  return tomorrow;
                })()}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity 
                  style={styles.modalButton} 
                  onPress={() => setShowDatePicker(false)}
                >
                  <ThemedText style={styles.modalButtonText}>Done</ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>

        {/* Start Time Picker Modal */}
        <Modal
          transparent={true}
          animationType="fade"
          visible={showStartTimePicker}
          onRequestClose={() => setShowStartTimePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <DateTimePicker
                value={startTime}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  console.log('Start time picker event:', event.type, selectedTime);
                  
                  if (Platform.OS === 'android') {
                    setShowStartTimePicker(false);
                    if (event.type === 'set' && selectedTime) {
                      const roundedTime = roundToNearestHalfHour(selectedTime);
                      setStartTime(roundedTime);
                      
                      // Only auto-adjust end time if it would be less than 30 minutes after new start time
                      const currentDuration = (endTime - roundedTime) / (1000 * 60);
                      if (currentDuration < 30) {
                        const minEndTime = new Date(roundedTime.getTime() + 30 * 60 * 1000);
                        setEndTime(roundToNearestHalfHour(minEndTime));
                      }
                    }
                  } else {
                    // iOS handling
                    if (selectedTime) {
                      const roundedTime = roundToNearestHalfHour(selectedTime);
                      setStartTime(roundedTime);
                      
                      // Only auto-adjust end time if it would be less than 30 minutes after new start time
                      const currentDuration = (endTime - roundedTime) / (1000 * 60);
                      if (currentDuration < 30) {
                        const minEndTime = new Date(roundedTime.getTime() + 30 * 60 * 1000);
                        setEndTime(roundToNearestHalfHour(minEndTime));
                      }
                    }
                  }
                }}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity 
                  style={styles.modalButton} 
                  onPress={() => setShowStartTimePicker(false)}
                >
                  <ThemedText style={styles.modalButtonText}>Done</ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>

        {/* End Time Picker Modal */}
        <Modal
          transparent={true}
          animationType="fade"
          visible={showEndTimePicker}
          onRequestClose={() => setShowEndTimePicker(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <DateTimePicker
                value={endTime}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(event, selectedTime) => {
                  console.log('End time picker event:', event.type, selectedTime);
                  
                  if (Platform.OS === 'android') {
                    setShowEndTimePicker(false);
                    if (event.type === 'set' && selectedTime) {
                      const roundedTime = roundToNearestHalfHour(selectedTime);
                      const minEndTime = new Date(startTime.getTime() + 30 * 60 * 1000);
                      
                      if (roundedTime < minEndTime) {
                        setTimeout(() => {
                          Alert.alert(
                            'Invalid Duration', 
                            'Tennis matches must be at least 30 minutes long. The end time has been adjusted.',
                            [{ text: 'OK' }]
                          );
                        }, 100);
                        setEndTime(roundToNearestHalfHour(minEndTime));
                      } else {
                        setEndTime(roundedTime);
                      }
                    }
                  } else {
                    // iOS handling
                    if (selectedTime) {
                      const roundedTime = roundToNearestHalfHour(selectedTime);
                      const minEndTime = new Date(startTime.getTime() + 30 * 60 * 1000);
                      
                      if (roundedTime < minEndTime) {
                        setTimeout(() => {
                          Alert.alert(
                            'Invalid Duration', 
                            'Tennis matches must be at least 30 minutes long. The end time has been adjusted.',
                            [{ text: 'OK' }]
                          );
                        }, 100);
                        setEndTime(roundToNearestHalfHour(minEndTime));
                      } else {
                        setEndTime(roundedTime);
                      }
                    }
                  }
                }}
              />
              {Platform.OS === 'ios' && (
                <TouchableOpacity 
                  style={styles.modalButton} 
                  onPress={() => setShowEndTimePicker(false)}
                >
                  <ThemedText style={styles.modalButtonText}>Done</ThemedText>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </Modal>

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
  // Date/Time styles
  dateTimeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 15,
    borderRadius: 10,
    marginBottom: 12,
  },
  dateTimeText: {
    fontSize: 16,
    fontWeight: '500',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  timeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
  },
  timeText: {
    fontSize: 14,
    fontWeight: '500',
  },
  timeSeparator: {
    fontSize: 14,
    fontWeight: '500',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 300,
  },
  modalButton: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 24,
    marginTop: 15,
  },
  modalButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default EditMatch;
