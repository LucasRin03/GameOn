import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  TouchableOpacity, 
  Alert, 
  ScrollView, 
  TextInput,
  Image,
  Animated,
  Platform,
  ActivityIndicator
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { auth, db, storage } from '../utils/firebaseConfig';
import { doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as ImagePicker from 'expo-image-picker';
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
  const [profileImage, setProfileImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress] = useState(new Animated.Value(0));

  useEffect(() => {
    // Animate progress bar
    Animated.timing(progress, {
      toValue: (step / 5) * 100,
      duration: 500,
      useNativeDriver: false,
    }).start();
  }, [step]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission needed', 'Please grant permission to access your photos');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0].uri) {
        setProfileImage(result.assets[0].uri);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const uploadImage = async () => {
    if (!profileImage) return null;

    try {
      setUploading(true);
      
      // First, check if storage is properly initialized
      console.log('Storage instance:', storage);
      console.log('Storage bucket:', storage.app.options.storageBucket);

      // Convert URI to blob with explicit type
      const response = await fetch(profileImage);
      const blobData = await response.blob();
      
      // Create a new blob with explicit image type
      const blob = new Blob([blobData], { type: 'image/jpeg' });
      
      const filename = `profile_${auth.currentUser.uid}_${Date.now()}.jpg`;
      const storageRef = ref(storage, `profile_pictures/${filename}`);
      
      console.log('Starting upload for:', filename);
      
      // Create upload metadata
      const metadata = {
        contentType: 'image/jpeg',
        customMetadata: {
          'userId': auth.currentUser.uid,
          'uploadedAt': new Date().toISOString()
        }
      };

      // Upload with metadata
      const uploadTask = await uploadBytes(storageRef, blob, metadata);
      console.log('Upload completed:', uploadTask);

      if (!uploadTask.ref) {
        throw new Error('Upload completed but no reference returned');
      }

      // Get download URL
      const downloadURL = await getDownloadURL(uploadTask.ref);
      console.log('Download URL obtained:', downloadURL);
      
      return downloadURL;
    } catch (error) {
      console.error('Detailed error information:', {
        errorCode: error.code,
        errorMessage: error.message,
        errorName: error.name,
        errorStack: error.stack,
        storageError: error.serverResponse
      });

      // More specific error handling
      if (!storage) {
        Alert.alert('Error', 'Firebase Storage not properly initialized');
      } else if (!storage.app.options.storageBucket) {
        Alert.alert('Error', 'Storage bucket not configured');
      } else if (error.code === 'storage/unauthorized') {
        Alert.alert('Error', 'Not authorized to upload images');
      } else if (error.code === 'storage/canceled') {
        Alert.alert('Error', 'Upload was cancelled');
      } else if (error.code === 'storage/unknown') {
        Alert.alert('Error', 'Network error or storage not properly configured');
      } else {
        Alert.alert(
          'Upload Error',
          'Failed to upload image. Please try again later.'
        );
      }
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleNext = () => {
    if (step === 1 && !profileImage) {
      Alert.alert('Profile Picture Required', 'Please add a profile picture to continue');
      return;
    }
    if (step === 3 && !validateAgeGender()) {
      return;
    }
    if (step < 5) {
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
      setUploading(true);
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'Not logged in');
        return;
      }

      const profileImageUrl = await uploadImage();

      await updateDoc(doc(db, 'users', user.uid), {
        skillLevel,
        age: parseInt(age),
        gender,
        preferredDistricts,
        bio,
        profileImageUrl,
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
    } finally {
      setUploading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <View style={styles.stepContainer}>
            <ThemedText style={styles.stepTitle}>Add a Profile Picture</ThemedText>
            <ThemedText style={styles.stepDescription}>
              Help others recognize you by adding a profile picture
            </ThemedText>
            <TouchableOpacity 
              style={styles.imagePickerContainer} 
              onPress={pickImage}
              disabled={uploading}
            >
              {profileImage ? (
                <Image 
                  source={{ uri: profileImage }} 
                  style={styles.profileImage} 
                />
              ) : (
                <View style={styles.placeholderContainer}>
                  <Ionicons name="camera" size={40} color="#007AFF" />
                  <ThemedText style={styles.placeholderText}>
                    Tap to add photo
                  </ThemedText>
                </View>
              )}
            </TouchableOpacity>
          </View>
        );

      case 2:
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

      case 3:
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

      case 4:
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

      case 5:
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
      <View style={styles.progressBarContainer}>
        <Animated.View 
          style={[
            styles.progressBar,
            {
              width: progress.interpolate({
                inputRange: [0, 100],
                outputRange: ['0%', '100%']
              })
            }
          ]} 
        />
      </View>
      
      <View style={styles.progressContainer}>
        {[1, 2, 3, 4, 5].map((i) => (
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
            disabled={uploading}
          >
            <ThemedText style={styles.backButtonText}>Back</ThemedText>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[
            styles.nextButton, 
            step === 5 && styles.finishButton,
            uploading && styles.buttonDisabled
          ]}
          onPress={handleNext}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.nextButtonText}>
              {step === 5 ? 'Finish' : 'Next'}
            </ThemedText>
          )}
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
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
  },
  progressBarContainer: {
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 20,
    marginTop: 20,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#007AFF',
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
    backgroundColor: '#E0E0E0',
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
    marginBottom: 12,
    textAlign: 'center',
    color: '#1a1a1a',
  },
  stepDescription: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 20,
  },
  imagePickerContainer: {
    width: 200,
    height: 200,
    alignSelf: 'center',
    borderRadius: 100,
    overflow: 'hidden',
    backgroundColor: '#F8FDFF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  placeholderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    marginTop: 10,
    color: '#666',
    fontSize: 14,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    color: '#1a1a1a',
  },
  ageInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 12,
    fontSize: 14,
    color: '#1a1a1a',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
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
    borderRadius: 12,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  genderButtonActive: {
    backgroundColor: '#007AFF',
  },
  genderText: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '500',
  },
  genderTextActive: {
    color: '#fff',
  },
  skillLevelContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    gap: 12,
  },
  skillLevelButton: {
    flex: 1,
    backgroundColor: '#F8FDFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  skillLevelButtonActive: {
    backgroundColor: '#007AFF',
  },
  skillLevelText: {
    fontSize: 13,
    color: '#1a1a1a',
    fontWeight: '500',
  },
  skillLevelTextActive: {
    color: '#fff',
  },
  searchInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 12,
    marginBottom: 15,
    fontSize: 14,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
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
    borderRadius: 12,
    marginBottom: 10,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  districtButtonActive: {
    backgroundColor: '#007AFF',
  },
  districtText: {
    fontSize: 14,
    color: '#1a1a1a',
    fontWeight: '500',
  },
  districtTextActive: {
    color: '#fff',
  },
  bioInput: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 12,
    height: 120,
    textAlignVertical: 'top',
    fontSize: 14,
    color: '#1a1a1a',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  charCount: {
    textAlign: 'right',
    color: '#666',
    marginTop: 8,
    fontSize: 12,
  },
  navigationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 20,
    gap: 12,
  },
  backButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#F8FDFF',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  backButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  nextButton: {
    flex: 2,
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  finishButton: {
    backgroundColor: '#00b300',
  },
  nextButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
}); 