import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Alert, ScrollView, TextInput } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { auth, db } from '../utils/firebaseConfig';
import { doc, updateDoc } from 'firebase/firestore';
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

const OnboardingScreen = () => {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [skillLevel, setSkillLevel] = useState('intermediate');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [preferredDistricts, setPreferredDistricts] = useState([]);
  const [bio, setBio] = useState('');
  const [searchDistrict, setSearchDistrict] = useState('');

  const handleNext = () => {
    if (step === 2 && !validateAgeGender()) {
      return;
    }
    if (step < 4) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const validateAgeGender = () => {
    if (!age) {
      Alert.alert('Age Required', 'Please enter your age');
      return false;
    }
    const ageNum = parseInt(age);
    if (isNaN(ageNum) || ageNum < 13 || ageNum > 100) {
      Alert.alert('Invalid Age', 'Please enter a valid age between 13 and 100');
      return false;
    }
    if (!gender) {
      Alert.alert('Gender Required', 'Please select your gender');
      return false;
    }
    return true;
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

  const handleSubmit = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'Not logged in');
        return;
      }

      await updateDoc(doc(db, 'users', user.uid), {
        skillLevel,
        age: parseInt(age),
        gender,
        preferredDistricts,
        bio,
        isOnboardingComplete: true,
        updatedAt: new Date().toISOString()
      });

      Alert.alert(
        'Profile Complete!',
        'Welcome to GameOn! Start finding matches now.',
        [{ text: 'OK', onPress: () => router.replace('/') }]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <ThemedText style={styles.stepTitle}>What's your skill level?</ThemedText>
            <ThemedText style={styles.stepDescription}>
              This helps us match you with players of similar skill
            </ThemedText>
            <View style={styles.skillLevelContainer}>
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
                    skillLevel === level && styles.skillLevelTextActive
                  ]}>
                    {level.charAt(0).toUpperCase() + level.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        );

      case 2:
        return (
          <View style={styles.stepContainer}>
            <ThemedText style={styles.stepTitle}>Tell us about yourself</ThemedText>
            <ThemedText style={styles.stepDescription}>
              This information helps us find suitable matches for you
            </ThemedText>
            
            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Age</ThemedText>
              <TextInput
                style={styles.ageInput}
                placeholder="Enter your age"
                value={age}
                onChangeText={setAge}
                keyboardType="number-pad"
                maxLength={3}
                placeholderTextColor="#888"
              />
            </View>

            <View style={styles.inputGroup}>
              <ThemedText style={styles.label}>Gender</ThemedText>
              <View style={styles.genderContainer}>
                {['Male', 'Female', 'Other'].map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.genderButton,
                      gender === option && styles.genderButtonActive
                    ]}
                    onPress={() => setGender(option)}
                  >
                    <ThemedText style={[
                      styles.genderText,
                      gender === option && styles.genderTextActive
                    ]}>
                      {option}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        );

      case 3:
        return (
          <View style={styles.stepContainer}>
            <ThemedText style={styles.stepTitle}>Where do you play?</ThemedText>
            <ThemedText style={styles.stepDescription}>
              Select up to 3 preferred districts
            </ThemedText>
            <TextInput
              style={styles.searchInput}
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
                  {preferredDistricts.includes(district) && (
                    <Ionicons name="checkmark-circle" size={24} color="#fff" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        );

      case 4:
        return (
          <View style={styles.stepContainer}>
            <ThemedText style={styles.stepTitle}>Tell us about yourself</ThemedText>
            <ThemedText style={styles.stepDescription}>
              Share a bit about your tennis journey and what you're looking for
            </ThemedText>
            <TextInput
              style={styles.bioInput}
              placeholder="E.g., I've been playing tennis for 2 years and looking for regular hitting partners..."
              value={bio}
              onChangeText={setBio}
              multiline
              numberOfLines={4}
              placeholderTextColor="#888"
              maxLength={200}
            />
            <ThemedText style={styles.charCount}>
              {bio.length}/200 characters
            </ThemedText>
          </View>
        );
    }
  };

  return (
    <ThemedView style={styles.container}>
      <View style={styles.progressContainer}>
        {[1, 2, 3, 4].map((i) => (
          <View
            key={i}
            style={[
              styles.progressDot,
              i === step && styles.progressDotActive,
              i < step && styles.progressDotCompleted
            ]}
          />
        ))}
      </View>
      
      {renderStep()}

      <View style={styles.navigationContainer}>
        {step > 1 && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
          >
            <ThemedText style={styles.backButtonText}>Back</ThemedText>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.nextButton, step === 4 && styles.finishButton]}
          onPress={handleNext}
        >
          <ThemedText style={styles.nextButtonText}>
            {step === 4 ? 'Finish' : 'Next'}
          </ThemedText>
        </TouchableOpacity>
      </View>
    </ThemedView>
  );
};

export default OnboardingScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
    padding: 20,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 40,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ccc',
    marginHorizontal: 5,
  },
  progressDotActive: {
    backgroundColor: '#007AFF',
    transform: [{ scale: 1.2 }],
  },
  progressDotCompleted: {
    backgroundColor: '#007AFF',
  },
  stepContainer: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  stepTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  stepDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333',
  },
  ageInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 16,
    color: '#333',
  },
  genderContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  genderButton: {
    flex: 1,
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  genderButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  genderText: {
    fontSize: 16,
    color: '#333',
  },
  genderTextActive: {
    color: '#fff',
  },
  skillLevelContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  skillLevelButton: {
    flex: 1,
    backgroundColor: '#F8FDFF',
    padding: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    marginHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    minWidth: 90,
  },
  skillLevelButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  skillLevelText: {
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
  },
  skillLevelTextActive: {
    color: '#fff',
  },
  searchInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  districtList: {
    flex: 1,
  },
  districtButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  districtButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  districtText: {
    fontSize: 16,
    color: '#333',
  },
  districtTextActive: {
    color: '#fff',
  },
  bioInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    height: 120,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  charCount: {
    textAlign: 'right',
    color: '#666',
    marginTop: 5,
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 20,
  },
  backButton: {
    flex: 1,
    marginRight: 10,
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#007AFF',
    alignItems: 'center',
  },
  backButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  nextButton: {
    flex: 2,
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  finishButton: {
    backgroundColor: '#00b300',
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
}); 