import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, View, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { auth, db } from '../utils/firebaseConfig';
import { doc, updateDoc, getDoc } from 'firebase/firestore';
import ThemedView from "../components/ThemedView";
import ThemedText from "../components/ThemedText";
import Spacer from "../components/Spacer";

const DISTRICTS = [
  'Bedok', 'Bishan', 'Bukit Batok', 'Bukit Merah', 'Bukit Panjang',
  'Bukit Timah', 'Changi', 'Choa Chu Kang', 'Clementi', 'Geylang',
  'Hougang', 'Jurong East', 'Jurong West', 'Kallang', 'Marine Parade',
  'Pasir Ris', 'Punggol', 'Queenstown', 'Sembawang', 'Sengkang',
  'Serangoon', 'Tampines', 'Toa Payoh', 'Woodlands', 'Yishun'
];

const EditProfile = () => {
  const router = useRouter();
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [skillLevel, setSkillLevel] = useState('');
  const [bio, setBio] = useState('');
  const [preferredDistricts, setPreferredDistricts] = useState([]);
  const [searchDistrict, setSearchDistrict] = useState('');

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const data = userDoc.data();
        setAge(data.age?.toString() || '');
        setGender(data.gender || '');
        setSkillLevel(data.skillLevel || '');
        setBio(data.bio || '');
        setPreferredDistricts(data.preferredDistricts || []);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      Alert.alert('Error', 'Failed to load profile');
    }
  };

  const toggleDistrict = (district) => {
    if (preferredDistricts.includes(district)) {
      setPreferredDistricts(preferredDistricts.filter(d => d !== district));
    } else if (preferredDistricts.length < 3) {
      setPreferredDistricts([...preferredDistricts, district]);
    } else {
      Alert.alert('Maximum Districts', 'You can select up to 3 preferred districts');
    }
  };

  const handleSave = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'Not logged in');
        return;
      }

      const ageNum = parseInt(age);
      if (isNaN(ageNum) || ageNum < 13 || ageNum > 100) {
        Alert.alert('Invalid Age', 'Please enter a valid age between 13 and 100');
        return;
      }

      if (!gender) {
        Alert.alert('Gender Required', 'Please select your gender');
        return;
      }

      if (!skillLevel) {
        Alert.alert('Skill Level Required', 'Please select your skill level');
        return;
      }

      await updateDoc(doc(db, 'users', user.uid), {
        age: ageNum,
        gender,
        skillLevel,
        bio,
        preferredDistricts,
        updatedAt: new Date().toISOString()
      });

      Alert.alert(
        'Success',
        'Profile updated successfully',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile');
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <View style={styles.section}>
          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Age</ThemedText>
            <TextInput
              style={styles.input}
              value={age}
              onChangeText={setAge}
              placeholder="Enter your age"
              keyboardType="number-pad"
              maxLength={3}
              placeholderTextColor="#888"
            />
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Gender</ThemedText>
            <View style={styles.optionsContainer}>
              {['Male', 'Female', 'Other'].map((option) => (
                <TouchableOpacity
                  key={option}
                  style={[
                    styles.optionButton,
                    gender === option && styles.optionButtonActive
                  ]}
                  onPress={() => setGender(option)}
                >
                  <ThemedText style={[
                    styles.optionText,
                    gender === option && styles.optionTextActive
                  ]}>
                    {option}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Skill Level</ThemedText>
            <View style={styles.optionsContainer}>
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
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Bio</ThemedText>
            <TextInput
              style={[styles.input, styles.bioInput]}
              value={bio}
              onChangeText={setBio}
              placeholder="Tell us about yourself..."
              multiline
              numberOfLines={4}
              maxLength={200}
              placeholderTextColor="#888"
            />
            <ThemedText style={styles.charCount}>
              {bio.length}/200 characters
            </ThemedText>
          </View>

          <View style={styles.inputGroup}>
            <ThemedText style={styles.label}>Preferred Districts</ThemedText>
            <TextInput
              style={styles.input}
              placeholder="Search districts..."
              value={searchDistrict}
              onChangeText={setSearchDistrict}
              placeholderTextColor="#888"
            />
            <ScrollView style={styles.districtList}>
              {DISTRICTS.filter(d => 
                d.toLowerCase().includes(searchDistrict.toLowerCase())
              ).map((district) => (
                <TouchableOpacity
                  key={district}
                  style={[
                    styles.districtButton,
                    preferredDistricts.includes(district) && styles.districtButtonActive
                  ]}
                  onPress={() => toggleDistrict(district)}
                >
                  <ThemedText style={[
                    styles.districtText,
                    preferredDistricts.includes(district) && styles.districtTextActive
                  ]}>
                    {district}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>

        <TouchableOpacity
          style={styles.saveButton}
          onPress={handleSave}
        >
          <ThemedText style={styles.saveButtonText}>Save Changes</ThemedText>
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
  },
  scrollView: {
    flex: 1,
    padding: 20,
  },
  section: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333',
  },
  input: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 16,
    color: '#333',
  },
  bioInput: {
    height: 100,
    textAlignVertical: 'top',
  },
  charCount: {
    textAlign: 'right',
    color: '#666',
    marginTop: 4,
    fontSize: 12,
  },
  optionsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  optionButton: {
    flex: 1,
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  optionButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  optionText: {
    fontSize: 12,
    color: '#333',
  },
  optionTextActive: {
    color: '#fff',
  },
  districtList: {
    maxHeight: 200,
    marginTop: 10,
  },
  districtButton: {
    backgroundColor: '#f9f9f9',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginBottom: 8,
  },
  districtButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  districtText: {
    fontSize: 14,
    color: '#333',
  },
  districtTextActive: {
    color: '#fff',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    marginBottom: 40,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default EditProfile; 