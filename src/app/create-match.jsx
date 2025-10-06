import { useState, useEffect } from 'react'
import { 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  Platform, 
  Alert, 
  TextInput, 
  View, 
  Modal, 
  ActivityIndicator 
} from 'react-native'
import { Picker } from '@react-native-picker/picker';
import { useRouter } from 'expo-router'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Ionicons } from '@expo/vector-icons'
import * as Location from 'expo-location'
import { GooglePlacesAutocomplete } from 'react-native-google-places-autocomplete'
import { GOOGLE_PLACES_API_KEY } from '../utils/config'
import { auth, db } from '../utils/firebaseConfig'
import { addDoc, collection } from 'firebase/firestore'
import { doc, getDoc } from 'firebase/firestore';
import { canCreateMatch, getMatchLimitMessage } from '../utils/matchLimits';

import ThemedView from "../components/ThemedView"
import ThemedText from "../components/ThemedText"

// Helper to round time to the nearest 30 minutes
const roundToNearestHalfHour = (date) => {
  const d = new Date(date);
  const minutes = d.getMinutes();
  const roundedMinutes = Math.round(minutes / 30) * 30;
  d.setMinutes(roundedMinutes % 60);
  d.setSeconds(0);
  d.setMilliseconds(0);
  // If rounding up to 60, increment the hour
  if (roundedMinutes === 60) {
    d.setHours(d.getHours() + 1);
    d.setMinutes(0);
  }
  return d;
};

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = ['00', '30'];
const AMPM = ['AM', 'PM'];

const CreateMatch = () => {
  const router = useRouter()
  const [matchDate, setMatchDate] = useState(new Date())
  const [startTime, setStartTime] = useState(roundToNearestHalfHour(new Date()))
  const [endTime, setEndTime] = useState(roundToNearestHalfHour(new Date(Date.now() + 60 * 60 * 1000))) // Default end time 1 hour after start
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [showStartTimePicker, setShowStartTimePicker] = useState(false)
  const [showEndTimePicker, setShowEndTimePicker] = useState(false)
  const [location, setLocation] = useState('')
  const [locationCoords, setLocationCoords] = useState(null)
  const [skillLevel, setSkillLevel] = useState('intermediate')
  const [playersNeeded, setPlayersNeeded] = useState(1)
  const [courtType, setCourtType] = useState('outdoor')
  const [notes, setNotes] = useState('')
  const [isLoadingLocation, setIsLoadingLocation] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(null)
  const [showLocationModal, setShowLocationModal] = useState(false)
  // New state variables
  const [matchType, setMatchType] = useState('singles')
  const [matchVisibility, setMatchVisibility] = useState('public')
  const [matchFee, setMatchFee] = useState('')
  const [equipment, setEquipment] = useState({
    balls: false,
    rackets: false
  })
  const [equipmentNotes, setEquipmentNotes] = useState('')  // New state for equipment notes
  const [isCreating, setIsCreating] = useState(false)
  const [canAccessCreate, setCanAccessCreate] = useState(true)
  const [limitMessage, setLimitMessage] = useState('')

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert(
          'Permission Denied',
          'Please enable location services to find tennis courts near you.',
          [{ text: 'OK' }]
        )
      } else {
        // Get initial location for the search
        try {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced
          })
          setCurrentLocation(location.coords)
        } catch (error) {
          console.log('Error getting initial location:', error)
        }
      }

      // Check weekly match limit access
      const user = auth.currentUser;
      if (user) {
        const canCreate = await canCreateMatch(user.uid);
        const limitInfo = await getMatchLimitMessage(user.uid);
        setCanAccessCreate(canCreate);
        setLimitMessage(limitInfo);
      }
    })()
  }, [])

  // Auto-adjust playersNeeded when matchType changes
  useEffect(() => {
    const maxPlayers = matchType === 'singles' ? 1 : 3;
    if (playersNeeded > maxPlayers) {
      setPlayersNeeded(maxPlayers);
    }
  }, [matchType])

  const handleDateChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false)
    }
    
    if (selectedDate) {
      setMatchDate(selectedDate)
      
      // If selected date is today, ensure start time is in the future
      const today = new Date()
      const isToday = selectedDate.toDateString() === today.toDateString()
      
      if (isToday) {
        const currentTime = new Date()
        const minStartTime = new Date(currentTime.getTime() + 60 * 60 * 1000) // 1 hour from now
        const roundedMinTime = roundToNearestHalfHour(minStartTime)
        
        if (startTime <= currentTime) {
          setStartTime(roundedMinTime)
          setEndTime(new Date(roundedMinTime.getTime() + 60 * 60 * 1000)) // 1 hour duration
        }
      }
    }
  }

  const handleStartTimeChange = (event, selectedTime) => {
    if (Platform.OS === 'android') {
      setShowStartTimePicker(false);
      if (selectedTime) {
        const roundedTime = roundToNearestHalfHour(selectedTime);
        setStartTime(roundedTime);

        // Always ensure end time is at least 30 minutes after start time
        const minEndTime = new Date(roundedTime.getTime() + 30 * 60 * 1000);
        setEndTime(roundToNearestHalfHour(minEndTime));
      }
    }
  };

  const handleEndTimeChange = (event, selectedTime) => {
    if (Platform.OS === 'android') {
      setShowEndTimePicker(false);
      if (selectedTime) {
        const roundedTime = roundToNearestHalfHour(selectedTime);
        
        // Validate: End time must be at least 30 minutes after start time
        const minEndTime = new Date(startTime.getTime() + 30 * 60 * 1000);
        if (roundedTime < minEndTime) {
          Alert.alert(
            "Invalid Duration", 
            "Tennis matches must be at least 30 minutes long. Please select a later end time."
          );
          return;
        }
        
        setEndTime(roundedTime);
      }
    }
  };

  const handleIOSTimeSelect = (type, value, isEndTime = false) => {
    const newTime = new Date(isEndTime ? endTime : startTime);
    const currentHour = newTime.getHours();
    const isCurrentPM = currentHour >= 12;

    switch (type) {
      case 'hour':
        let newHour = parseInt(value);
        // Adjust hour based on current AM/PM
        if (isCurrentPM && newHour !== 12) newHour += 12;
        if (!isCurrentPM && newHour === 12) newHour = 0;
        newTime.setHours(newHour);
        break;
      case 'minute':
        newTime.setMinutes(parseInt(value));
        break;
      case 'ampm':
        let hour = currentHour % 12;
        if (value === 'PM' && hour !== 12) hour += 12;
        if (value === 'AM' && currentHour >= 12) hour -= 12;
        newTime.setHours(hour);
        break;
    }

    if (isEndTime) {
      // Validate end time is at least 30 minutes after start time
      const minEndTime = new Date(startTime.getTime() + 30 * 60 * 1000);
      if (newTime < minEndTime) {
        Alert.alert(
          "Invalid Duration", 
          "Tennis matches must be at least 30 minutes long. Please select a later end time."
        );
        return;
      }
      setEndTime(newTime);
    } else {
      setStartTime(newTime);
      // Always ensure end time is at least 30 minutes after start time
      const minEndTime = new Date(newTime.getTime() + 30 * 60 * 1000);
      setEndTime(roundToNearestHalfHour(minEndTime));
    }
  };

  const getCurrentLocation = async () => {
    try {
      setIsLoadingLocation(true)
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High
      })
      setLocationCoords(location.coords)
      
      const [address] = await Location.reverseGeocodeAsync({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude
      })
      
      if (address) {
        const locationString = [
          address.name,
          address.street,
          address.city,
          address.region
        ].filter(Boolean).join(', ')
        setLocation(locationString)
      }
    } catch (error) {
      Alert.alert(
        'Location Error',
        'Could not get your current location. Please try again.',
        [{ text: 'OK' }]
      )
    } finally {
      setIsLoadingLocation(false)
    }
  }

  const validateMatch = () => {
    if (!location) {
      Alert.alert('Location Required', 'Please select a location for the match.')
      return false
    }

    // Enforce 1-day minimum scheduling for tennis matches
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
    tomorrow.setHours(0, 0, 0, 0); // Start of tomorrow
    
    if (combinedDateTime < tomorrow) {
      Alert.alert(
        'Advance Booking Required', 
        'Tennis matches must be scheduled at least 1 day in advance to ensure proper preparation and court availability.'
      )
      return false
    }

    // Validate match duration (minimum 30 minutes)
    const durationMinutes = (endTime - startTime) / (1000 * 60);
    if (durationMinutes < 30) {
      Alert.alert(
        'Invalid Duration', 
        'Tennis matches must be at least 30 minutes long. Please adjust your start or end time.'
      )
      return false
    }

    if (matchFee && isNaN(parseFloat(matchFee))) {
      Alert.alert('Invalid Fee', 'Please enter a valid number for the match fee.')
      return false
    }

    // Validate players needed based on match type
    // Singles: max 1 additional player (2 total), Doubles: max 3 additional players (4 total)
    const maxAdditionalPlayers = matchType === 'singles' ? 1 : 3;
    if (playersNeeded > maxAdditionalPlayers) {
      Alert.alert('Invalid Players', `Maximum ${maxAdditionalPlayers} additional player${maxAdditionalPlayers > 1 ? 's' : ''} can be needed for ${matchType}.`)
      return false
    }

    return true
  }

  const handleCreateMatch = async () => {
    if (!validateMatch()) return;
  
    try {
      setIsCreating(true);
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to create a match.');
        return;
      }
  
      // Fetch the user's Firestore profile
      const userDocRef = doc(db, 'users', user.uid);
      const userSnapshot = await getDoc(userDocRef);
  
        let creatorName = '';
        if (userSnapshot.exists()) {
          const userData = userSnapshot.data();
          creatorName = userData.username || userData.displayName || '';
        }

        // Combine date and time properly to avoid timezone issues
        console.log('📅 Date selected:', matchDate.toDateString());
        console.log('⏰ Start time selected:', startTime.toTimeString());
        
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
        
        console.log('🔗 Combined start datetime:', combinedStartDateTime.toString());
        console.log('💾 Will store as ISO:', combinedStartDateTime.toISOString());

        const matchData = {
          createdBy: user.uid,
          creatorName,
          matchDate: matchDate.toISOString(),
          startTime: combinedStartDateTime.toISOString(),
          endTime: combinedEndDateTime.toISOString(),
          location,
          createdAt: new Date().toISOString(), // For weekly limit tracking
          status: 'open', // New matches start as open
          locationCoords,
        skillLevel,
        playersNeeded,
        courtType,
        notes,
        matchType,
        matchVisibility,
        matchFee: matchFee ? parseFloat(matchFee) : 0,
        equipment,
        equipmentNotes,
        status: 'open',
        createdAt: new Date().toISOString(),
        participants: [user.uid]
      }

      await addDoc(collection(db, 'matches'), matchData)
      Alert.alert(
        'Success',
        'Match created successfully!',
        [{ text: 'OK', onPress: () => router.back() }]
      )
    } catch (error) {
      console.error('Error creating match:', error)
      Alert.alert('Error', 'Failed to create match. Please try again.')
    } finally {
      setIsCreating(false)
    }
  }

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric'
    })
  }

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    })
  }

  const formSections = [
    { key: 'datetime', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Date & Time</ThemedText>
        <TouchableOpacity 
          style={[styles.dateTimeButton, { marginBottom: 8 }]}
          onPress={() => setShowDatePicker(true)}
        >
          <Ionicons name="calendar" size={24} color="#007AFF" />
          <ThemedText>{formatDate(matchDate)}</ThemedText>
        </TouchableOpacity>
        <View style={styles.dateTimeContainer}>
          <TouchableOpacity 
            style={styles.dateTimeButton}
            onPress={() => setShowStartTimePicker(true)}
          >
            <Ionicons name="time" size={24} color="#007AFF" />
            <ThemedText>{formatTime(startTime)}</ThemedText>
          </TouchableOpacity>
          <TouchableOpacity 
            style={styles.dateTimeButton}
            onPress={() => setShowEndTimePicker(true)}
          >
            <Ionicons name="hourglass" size={24} color="#007AFF" />
            <ThemedText>{formatTime(endTime)}</ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    )},
    { key: 'matchType', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Match Type</ThemedText>
        <ThemedView style={styles.courtTypeContainer}>
          {['singles', 'doubles'].map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.courtTypeButton,
                matchType === type && styles.courtTypeButtonActive
              ]}
              onPress={() => setMatchType(type)}
            >
              <ThemedText style={[
                styles.courtTypeText,
                matchType === type && styles.courtTypeTextActive
              ]}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>
      </ThemedView>
    )},
    { key: 'skill', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Skill Level</ThemedText>
        <ThemedView style={styles.skillLevelContainer}>
          {['beginner', 'intermediate', 'advanced'].map((level) => (
            <TouchableOpacity
              key={level}
              style={[
                styles.skillLevelButton,
                skillLevel === level && styles.skillLevelButtonActive
              ]}
              onPress={() => setSkillLevel(level)}
            >
              <ThemedText style={[
                styles.skillLevelText,
                skillLevel === level && styles.skillLevelTextActive,
                { fontSize: 12 }
              ]}>
                {level.charAt(0).toUpperCase() + level.slice(1)}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>
      </ThemedView>
    )},
    { key: 'players', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Players Needed</ThemedText>
        <ThemedView style={styles.playersContainer}>
          <TouchableOpacity
            style={styles.playersButton}
            onPress={() => setPlayersNeeded(Math.max(1, playersNeeded - 1))}
          >
            <Ionicons name="remove" size={24} color="#007AFF" />
          </TouchableOpacity>
          <ThemedText style={styles.playersCount}>{playersNeeded}</ThemedText>
          <TouchableOpacity
            style={styles.playersButton}
            onPress={() => {
              const maxPlayers = matchType === 'singles' ? 1 : 3;
              setPlayersNeeded(Math.min(maxPlayers, playersNeeded + 1));
            }}
          >
            <Ionicons name="add" size={24} color="#007AFF" />
          </TouchableOpacity>
        </ThemedView>
      </ThemedView>
    )},
    { key: 'court', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Court Type</ThemedText>
        <ThemedView style={styles.courtTypeContainer}>
          {['indoor', 'outdoor'].map((type) => (
            <TouchableOpacity
              key={type}
              style={[
                styles.courtTypeButton,
                courtType === type && styles.courtTypeButtonActive
              ]}
              onPress={() => setCourtType(type)}
            >
              <ThemedText style={[
                styles.courtTypeText,
                courtType === type && styles.courtTypeTextActive
              ]}>
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </ThemedView>
      </ThemedView>
    )},
    { key: 'fee', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Match Fee (SGD)</ThemedText>
        <TextInput
          style={styles.feeInput}
          placeholder="0.00"
          placeholderTextColor="#999"
          keyboardType="decimal-pad"
          value={matchFee}
          onChangeText={setMatchFee}
        />
      </ThemedView>
    )},
    { key: 'equipment', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Equipment Provided</ThemedText>
        <TextInput
          style={styles.notesInput}
          placeholder="Tennis balls, rackets, etc..."
          placeholderTextColor="#999"
          multiline
          numberOfLines={4}
          value={equipmentNotes}
          onChangeText={setEquipmentNotes}
        />
      </ThemedView>
    )},
    { key: 'notes', render: () => (
      <ThemedView style={styles.section}>
        <ThemedText style={styles.label}>Additional Notes</ThemedText>
        <TextInput
          style={styles.notesInput}
          placeholder="Add any additional details about the match..."
          placeholderTextColor="#999"
          multiline
          numberOfLines={4}
          value={notes}
          onChangeText={setNotes}
        />
      </ThemedView>
    )},
    { key: 'create', render: () => (
      <TouchableOpacity 
        style={[styles.createButton, isCreating && styles.createButtonDisabled]}
        onPress={handleCreateMatch}
        disabled={isCreating}
      >
        {isCreating ? (
          <ActivityIndicator color="white" />
        ) : (
          <ThemedText style={styles.createButtonText}>Create Match</ThemedText>
        )}
      </TouchableOpacity>
    )},
  ];

  // If user has reached weekly limit, show blocked access screen
  if (!canAccessCreate) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.blockedContainer}>
          <View style={styles.blockedIconContainer}>
            <Ionicons name="calendar-outline" size={64} color="#FF5252" />
          </View>
          
          <ThemedText style={styles.blockedTitle}>
            Weekly Limit Reached
          </ThemedText>
          
          <ThemedText style={styles.blockedMessage}>
            {limitMessage}
          </ThemedText>
          
          <View style={styles.blockedInfoContainer}>
            <Ionicons name="information-circle-outline" size={20} color="#9E9E9E" />
            <ThemedText style={styles.blockedInfoText}>
              You can create up to 3 matches per week to maintain fair gameplay for all users.
            </ThemedText>
          </View>
          
          <View style={styles.blockedResetContainer}>
            <Ionicons name="refresh-outline" size={20} color="#007AFF" />
            <ThemedText style={styles.blockedResetText}>
              Your limit will reset on Monday
            </ThemedText>
          </View>
          
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Ionicons name="arrow-back" size={20} color="#007AFF" />
            <ThemedText style={styles.backButtonText}>
              Go Back
            </ThemedText>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={formSections}
        keyExtractor={item => item.key}
        renderItem={({ item }) => item.render()}
        ListHeaderComponent={
          <ThemedView style={[styles.section, styles.firstSection]}>
            <ThemedText style={styles.label}>Location</ThemedText>
            <TouchableOpacity
              style={styles.locationInput}
              onPress={() => setShowLocationModal(true)}
            >
              <ThemedText style={{ color: location ? '#201e2b' : '#999' }}>
                {location || 'Select a location...'}
              </ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.currentLocationButton}
              onPress={getCurrentLocation}
              disabled={isLoadingLocation}
            >
              {isLoadingLocation ? (
                <ActivityIndicator size="small" color="#007AFF" />
              ) : (
                <>
                  <Ionicons name="location" size={20} color="#007AFF" />
                  <ThemedText style={styles.currentLocationText}>
                    Use Current Location
                  </ThemedText>
                </>
              )}
            </TouchableOpacity>
            <Modal
              visible={showLocationModal}
              animationType="slide"
              onRequestClose={() => setShowLocationModal(false)}
            >
              <ThemedView style={{ flex: 1, paddingTop: 40, backgroundColor: '#fff' }}>
                <GooglePlacesAutocomplete
                  placeholder="Search for tennis courts..."
                  onPress={(data, details = null) => {
                    setLocation(data.description);
                    setLocationCoords(details ? {
                      latitude: details.geometry.location.lat,
                      longitude: details.geometry.location.lng
                    } : null);
                    setShowLocationModal(false);
                  }}
                  query={{
                    key: GOOGLE_PLACES_API_KEY,
                    language: 'en',
                    components: 'country:SG',
                    keyword: 'tennis court'
                  }}
                  fetchDetails={true}
                  enablePoweredByContainer={false}
                  minLength={2}
                  nearbyPlacesAPI="GooglePlacesSearch"
                  debounce={200}
                  predefinedPlaces={[]}
                  styles={{
                    container: { flex: 0, margin: 16 },
                    textInput: { height: 50, backgroundColor: '#f5f5f5', borderRadius: 10, paddingHorizontal: 15, fontSize: 14 },
                    listView: { backgroundColor: '#fff', borderRadius: 10, marginTop: 5, elevation: 5, zIndex: 9999 },
                    row: { padding: 15, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
                    description: { fontSize: 14 },
                  }}
                  textInputProps={{
                    autoFocus: true,
                  }}
                />
                <TouchableOpacity onPress={() => setShowLocationModal(false)} style={{ alignItems: 'center', marginTop: 20 }}>
                  <ThemedText style={{ color: '#007AFF', fontWeight: 'bold', fontSize: 16 }}>Cancel</ThemedText>
                </TouchableOpacity>
              </ThemedView>
            </Modal>
          </ThemedView>
        }
        contentContainerStyle={{ paddingBottom: 100, paddingHorizontal: 16 }}
        showsVerticalScrollIndicator={false}
      />
      {/* Date Picker Modal */}
      <Modal
        transparent={true}
        animationType="fade"
        visible={showDatePicker}
        onRequestClose={() => setShowDatePicker(false)}
      >
        <ThemedView style={styles.centeredView}>
          <ThemedView style={styles.modalView}>
            <DateTimePicker
              value={matchDate}
              mode="date"
              display="spinner" // Use spinner for modal display on iOS
              onChange={handleDateChange}
              minimumDate={(() => {
                // Enforce 1-day minimum - always start from tomorrow
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                return tomorrow;
              })()}
              maximumDate={(() => {
                const oneMonthLater = new Date();
                oneMonthLater.setMonth(oneMonthLater.getMonth() + 1);
                return oneMonthLater;
              })()}
            />
            <TouchableOpacity style={styles.closeButton} onPress={() => setShowDatePicker(false)}>
              <ThemedText style={styles.closeButtonText}>Done</ThemedText>
            </TouchableOpacity>
          </ThemedView>
        </ThemedView>
      </Modal>

      {/* Start Time Picker for iOS */}
      {Platform.OS === 'ios' && showStartTimePicker && (
        <Modal
          transparent={true}
          animationType="fade"
          visible={showStartTimePicker}
          onRequestClose={() => setShowStartTimePicker(false)}
        >
          <View style={styles.centeredView}>
            <View style={styles.modalView}>
              <ThemedText style={styles.modalTitle}>Select Start Time</ThemedText>
              <View style={styles.pickerContainer}>
                {/* Hours */}
                <Picker
                  style={styles.picker}
                  selectedValue={startTime.getHours() % 12 || 12}
                  onValueChange={(value) => handleIOSTimeSelect('hour', value)}
                >
                  {HOURS.map((hour) => (
                    <Picker.Item 
                      key={hour} 
                      label={hour.toString()} 
                      value={hour}
                      color="#000"
                    />
                  ))}
                </Picker>

                {/* Minutes */}
                <Picker
                  style={styles.picker}
                  selectedValue={startTime.getMinutes() < 30 ? '00' : '30'}
                  onValueChange={(value) => handleIOSTimeSelect('minute', value)}
                >
                  {MINUTES.map((minute) => (
                    <Picker.Item 
                      key={minute} 
                      label={minute} 
                      value={minute}
                      color="#000"
                    />
                  ))}
                </Picker>

                {/* AM/PM */}
                <Picker
                  style={styles.picker}
                  selectedValue={startTime.getHours() < 12 ? 'AM' : 'PM'}
                  onValueChange={(value) => handleIOSTimeSelect('ampm', value)}
                >
                  {AMPM.map((period) => (
                    <Picker.Item 
                      key={period} 
                      label={period} 
                      value={period}
                      color="#000"
                    />
                  ))}
                </Picker>
              </View>

              <TouchableOpacity 
                style={styles.closeButton} 
                onPress={() => setShowStartTimePicker(false)}
              >
                <ThemedText style={styles.closeButtonText}>Done</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* End Time Picker for iOS */}
      {Platform.OS === 'ios' && showEndTimePicker && (
        <Modal
          transparent={true}
          animationType="fade"
          visible={showEndTimePicker}
          onRequestClose={() => setShowEndTimePicker(false)}
        >
          <View style={styles.centeredView}>
            <View style={styles.modalView}>
              <ThemedText style={styles.modalTitle}>Select End Time</ThemedText>
              <View style={styles.pickerContainer}>
                {/* Hours */}
                <Picker
                  style={styles.picker}
                  selectedValue={endTime.getHours() % 12 || 12}
                  onValueChange={(value) => handleIOSTimeSelect('hour', value, true)}
                >
                  {HOURS.map((hour) => (
                    <Picker.Item 
                      key={hour} 
                      label={hour.toString()} 
                      value={hour}
                      color="#000"
                    />
                  ))}
                </Picker>

                {/* Minutes */}
                <Picker
                  style={styles.picker}
                  selectedValue={endTime.getMinutes() < 30 ? '00' : '30'}
                  onValueChange={(value) => handleIOSTimeSelect('minute', value, true)}
                >
                  {MINUTES.map((minute) => (
                    <Picker.Item 
                      key={minute} 
                      label={minute} 
                      value={minute}
                      color="#000"
                    />
                  ))}
                </Picker>

                {/* AM/PM */}
                <Picker
                  style={styles.picker}
                  selectedValue={endTime.getHours() < 12 ? 'AM' : 'PM'}
                  onValueChange={(value) => handleIOSTimeSelect('ampm', value, true)}
                >
                  {AMPM.map((period) => (
                    <Picker.Item 
                      key={period} 
                      label={period} 
                      value={period}
                      color="#000"
                    />
                  ))}
                </Picker>
              </View>

              <TouchableOpacity 
                style={styles.closeButton} 
                onPress={() => setShowEndTimePicker(false)}
              >
                <ThemedText style={styles.closeButtonText}>Done</ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      )}

      {/* Time Pickers for Android */}
      {Platform.OS === 'android' && showStartTimePicker && (
        <DateTimePicker
          value={startTime}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={handleStartTimeChange}
          minuteInterval={30}
        />
      )}

      {Platform.OS === 'android' && showEndTimePicker && (
        <DateTimePicker
          value={endTime}
          mode="time"
          is24Hour={false}
          display="default"
          onChange={handleEndTimeChange}
          minuteInterval={30}
        />
      )}
    </ThemedView>
  )
}

export default CreateMatch

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
  },
  header: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#222',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 4,
  },
  section: {
    marginBottom: 20,
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 0,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: 'transparent',
  },
  firstSection: {
    marginTop: 18,
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  dateTimeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    padding: 0,
    backgroundColor: 'transparent',
    borderRadius: 0,
    marginTop: 8,
  },
  dateTimeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: '#F8FDFF',
    borderRadius: 24,
    marginHorizontal: 2,
    borderWidth: 0,
    minWidth: 120,
    justifyContent: 'center',
    marginBottom: 0,
  },
  locationInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
    marginBottom: 10,
  },
  skillLevelContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 10,
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 0,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: 'transparent',
  },
  skillLevelButton: {
    flex: 1,
    minWidth: 110,
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 0,
  },
  skillLevelButtonActive: {
    backgroundColor: '#007AFF',
  },
  skillLevelText: {
    fontWeight: 'bold',
    fontSize: 12,
  },
  skillLevelTextActive: {
    color: 'white',
  },
  playersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 0,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: 'transparent',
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
  courtTypeContainer: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: 'transparent',
    borderRadius: 0,
    padding: 0,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: 'transparent',
  },
  courtTypeButton: {
    flex: 1,
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
    alignItems: 'center',
  },
  courtTypeButtonActive: {
    backgroundColor: '#007AFF',
  },
  courtTypeText: {
    fontWeight: 'bold',
  },
  courtTypeTextActive: {
    color: 'white',
  },
  notesInput: {
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  createButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  createButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
  },
  // Blocked access styles
  blockedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  blockedIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFF0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  blockedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FF5252',
    textAlign: 'center',
    marginBottom: 12,
  },
  blockedMessage: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  blockedInfoContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    width: '100%',
  },
  blockedInfoText: {
    fontSize: 14,
    color: '#666',
    marginLeft: 12,
    flex: 1,
    lineHeight: 20,
  },
  blockedResetContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
  },
  blockedResetText: {
    fontSize: 14,
    color: '#007AFF',
    marginLeft: 8,
    fontWeight: '500',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EBF4FF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  backButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  // Modal styles
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)', // Dim background
    height: '100%', // Explicitly ensure full height
    width: '100%',  // Explicitly ensure full width
  },
  modalView: {
    margin: 20,
    backgroundColor: 'white',
    borderRadius: 20,
    padding: 24, // slightly reduced padding for compactness
    alignItems: 'center',
    width: 320, // set fixed width for modal
    maxWidth: '90%', // ensure it doesn't overflow on small screens
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  closeButton: {
    backgroundColor: '#007AFF',
    borderRadius: 10,
    padding: 10,
    elevation: 2,
    marginTop: 15,
  },
  closeButtonText: {
    color: 'white',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  buttonsSpacing: {
    height: 10,
  },
  buttonContainer: {
    flexDirection: 'row',
    marginTop: 8,
    marginHorizontal: -4,  // Compensate for button margins
  },
  optionButton: {
    flex: 1,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f5f5f5',
    marginHorizontal: 4,
    borderRadius: 12,  // Added rounded corners
  },
  optionButtonActive: {
    backgroundColor: '#007AFF',
  },
  optionButtonText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '500',
  },
  optionButtonTextActive: {
    color: '#fff',
    fontWeight: '600',
  },
  feeInput: {
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
    fontSize: 16,
  },
  equipmentContainer: {
    gap: 10,
  },
  equipmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 15,
    backgroundColor: '#F8FDFF',
    borderRadius: 10,
  },
  equipmentButtonActive: {
    backgroundColor: '#F0F9FF',
  },
  equipmentText: {
    fontSize: 16,
  },
  currentLocationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    padding: 12,
    backgroundColor: '#F0F9FF',
    borderRadius: 10,
  },
  currentLocationText: {
    color: '#007AFF',
    fontWeight: '500',
  },
  createButtonDisabled: {
    opacity: 0.7,
  },
  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    paddingVertical: 10,
  },
  picker: {
    width: 100,
    height: 200,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
  },
}); 