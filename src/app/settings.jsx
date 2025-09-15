import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { doc, updateDoc, getDoc, collection, query, where, getDocs, onSnapshot } from 'firebase/firestore';
import { Image as ExpoImage } from 'expo-image';
import { signOut } from 'firebase/auth';

import { auth, db, storage } from '../utils/firebaseConfig';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContext';

import ThemedView from "../components/ThemedView";
import ThemedText from "../components/ThemedText";
import Spacer from "../components/Spacer";

const Settings = () => {
  const router = useRouter();
  const { themePreference, setThemePreference } = useTheme();
  const { userData, setUserData } = useUser();
  const [uploading, setUploading] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);

  useEffect(() => {
    loadUserProfile();
    
    // Set up real-time listener for friend requests
    const setupListener = async () => {
      const unsubscribe = await loadPendingRequestsCount();
      return unsubscribe;
    };

    let unsubscribe;
    setupListener().then(unsub => {
      unsubscribe = unsub;
    });

    // Cleanup on unmount
    return () => {
      if (unsubscribe && typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const loadUserProfile = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        setUserProfile(userDoc.data());
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    }
  };

  const loadPendingRequestsCount = async () => {
    try {
      const currentUserId = auth.currentUser?.uid;
      if (!currentUserId) return;

      // Set up real-time listener for pending friend requests
      const requestsQuery = query(
        collection(db, 'friendships'),
        where('users', 'array-contains', currentUserId),
        where('status', '==', 'pending')
      );
      
      const unsubscribe = onSnapshot(requestsQuery, (snapshot) => {
        const incomingRequests = snapshot.docs
          .map(doc => doc.data())
          .filter(request => request.requestedBy !== currentUserId); // Only incoming requests

        setPendingRequestsCount(incomingRequests.length);
      });

      // Return unsubscribe function for cleanup
      return unsubscribe;
    } catch (error) {
      console.error('Error loading pending requests count:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout failed:", error);
      Alert.alert('Logout Error', 'Could not log out. Please try again.');
    }
  };

  const handleSelectProfilePhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert("Permission denied", "Allow photo access to update your profile image.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      await uploadProfilePhoto(uri);
    }
  };

  const uploadProfilePhoto = async (uri) => {
    if (!auth.currentUser) {
      console.error("No authenticated user found");
      return;
    }

    try {
      setUploading(true);
      console.log("Starting upload process for:", uri);
      console.log("User authenticated:", auth.currentUser.uid);
      console.log("Storage bucket:", storage.app.options.storageBucket);
      
      // Test if we can create a reference
      const imageRef = ref(storage, `profilePictures/${auth.currentUser.uid}.jpg`);
      console.log("Storage reference created:", imageRef.fullPath);
      console.log("Storage reference bucket:", imageRef.bucket);
      
      const response = await fetch(uri);
      const blob = await response.blob();
      console.log("Blob created successfully, size:", blob.size, "type:", blob.type);

      // Add metadata to help with upload
      const metadata = {
        contentType: 'image/jpeg',
        customMetadata: {
          'userId': auth.currentUser.uid
        }
      };
      
      console.log("Attempting to upload blob with metadata...");
      await uploadBytes(imageRef, blob, metadata);
      console.log("Upload successful, getting download URL...");
      
      const downloadURL = await getDownloadURL(imageRef);
      console.log("Download URL obtained:", downloadURL);

      // Preload image to reduce delay on first load
      await ExpoImage.prefetch(downloadURL);
      console.log("Image prefetched successfully");

      // Update Firestore and context
      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userDocRef, { profilePhoto: downloadURL });
      console.log("Firestore document updated");
      
      setUserData(prev => ({ ...prev, profilePhoto: downloadURL }));
      await loadUserProfile(); // Reload profile data
      console.log("Profile data reloaded");

      Alert.alert("Success", "Profile photo updated!");
    } catch (error) {
      console.error("Upload error details:", {
        code: error.code,
        message: error.message,
        name: error.name,
        fullError: error,
        serverResponse: error.serverResponse
      });
      
      // More specific error messages
      let errorMessage = "Failed to upload profile photo";
      if (error.code === 'storage/unauthorized') {
        errorMessage = "Permission denied. Please check Firebase Storage rules.";
      } else if (error.code === 'storage/unknown') {
        errorMessage = "Network error or storage configuration issue. Check your internet connection and Firebase setup.";
      } else if (error.code === 'storage/quota-exceeded') {
        errorMessage = "Storage quota exceeded. Please contact support.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      Alert.alert("Upload Error", errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const renderProfileSection = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText style={styles.sectionTitle}>Profile</ThemedText>
        <TouchableOpacity
          style={styles.editButton}
          onPress={() => router.push('/edit-profile')}
        >
          <Ionicons name="pencil" size={20} color="#007AFF" />
          <ThemedText style={styles.editButtonText}>Edit</ThemedText>
        </TouchableOpacity>
      </View>
      
      <View style={styles.profileCard}>
        <TouchableOpacity onPress={handleSelectProfilePhoto} style={styles.profileImageContainer}>
          {userData?.profilePhoto ? (
            <ExpoImage
              source={{ uri: userData.profilePhoto }}
              style={styles.profileImage}
              contentFit="cover"
              transition={150}
            />
          ) : (
            <View style={styles.profileImagePlaceholder}>
              <Ionicons name="person-circle-outline" size={60} color="gray" />
            </View>
          )}
          <ThemedText style={styles.uploadText}>
            {uploading ? "Uploading..." : "Tap to change photo"}
          </ThemedText>
        </TouchableOpacity>

        <View style={styles.profileHeader}>
          <View>
            <ThemedText style={styles.username}>{userProfile?.displayName || userProfile?.username}</ThemedText>
            <ThemedText style={styles.email}>{userProfile?.email}</ThemedText>
          </View>
          <View style={styles.skillLevelBadge}>
            <ThemedText style={styles.skillLevelText}>
              {userProfile?.skillLevel?.charAt(0).toUpperCase() + userProfile?.skillLevel?.slice(1) || 'Not set'}
            </ThemedText>
          </View>
        </View>

        <View style={styles.profileDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="person-outline" size={20} color="#666" />
            <ThemedText style={styles.detailText}>
              {userProfile?.age ? `${userProfile.age} years` : 'Age not set'} • {userProfile?.gender || 'Gender not set'}
            </ThemedText>
          </View>
          
          {userProfile?.bio && (
            <View style={styles.detailRow}>
              <Ionicons name="information-circle-outline" size={20} color="#666" />
              <ThemedText style={styles.detailText} numberOfLines={2}>
                {userProfile.bio}
              </ThemedText>
            </View>
          )}

          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={20} color="#666" />
            <ThemedText style={styles.detailText} numberOfLines={2}>
              {userProfile?.preferredDistricts?.length > 0
                ? `Preferred: ${userProfile.preferredDistricts.join(', ')}`
                : 'No preferred districts set'}
            </ThemedText>
          </View>
        </View>
      </View>
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {renderProfileSection()}

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Appearance</ThemedText>
          <Spacer height={16} />
          <View style={styles.themeContainer}>
            {["light", "dark", "system"].map(mode => (
              <TouchableOpacity
                key={mode}
                style={[
                  styles.themeButton,
                  themePreference === mode && styles.themeButtonActive
                ]}
                onPress={() => setThemePreference(mode)}
              >
                <Ionicons 
                  name={mode === 'light' ? 'sunny' : mode === 'dark' ? 'moon' : 'settings'} 
                  size={24} 
                  color={themePreference === mode ? '#fff' : '#333'} 
                />
                <ThemedText style={[
                  styles.themeText,
                  themePreference === mode && styles.themeTextActive
                ]}>
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.sectionTitle}>Social</ThemedText>
          <Spacer height={16} />
          <TouchableOpacity
            style={styles.socialButton}
            onPress={() => router.push('/friend-requests')}
          >
            <View style={styles.socialButtonContent}>
              <View style={styles.socialIconContainer}>
                <Ionicons name="people-outline" size={24} color="#007AFF" />
                {pendingRequestsCount > 0 && (
                  <View style={styles.notificationBadge}>
                    <ThemedText style={styles.notificationBadgeText}>
                      {pendingRequestsCount > 9 ? '9+' : pendingRequestsCount}
                    </ThemedText>
                  </View>
                )}
              </View>
              <View style={styles.socialButtonText}>
                <ThemedText style={styles.socialButtonTitle}>Friend Requests</ThemedText>
                <ThemedText style={styles.socialButtonDescription}>
                  {pendingRequestsCount > 0 
                    ? `${pendingRequestsCount} pending request${pendingRequestsCount !== 1 ? 's' : ''}`
                    : 'Manage pending friend requests'
                  }
                </ThemedText>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#007AFF" />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={24} color="white" />
          <ThemedText style={styles.logoutText}>Logout</ThemedText>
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '500',
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#eee',
  },
  profileImageContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 8,
  },
  profileImagePlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  uploadText: {
    fontSize: 14,
    color: '#007AFF',
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  username: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  email: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  skillLevelBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  skillLevelText: {
    color: '#0369A1',
    fontSize: 14,
    fontWeight: '500',
  },
  profileDetails: {
    gap: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailText: {
    flex: 1,
    fontSize: 14,
    color: '#666',
  },
  themeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  themeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    backgroundColor: '#f5f5f5',
    gap: 8,
  },
  themeButtonActive: {
    backgroundColor: '#007AFF',
  },
  themeText: {
    fontSize: 16,
    color: '#333',
  },
  themeTextActive: {
    color: '#fff',
  },
  socialButton: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  socialButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  socialButtonText: {
    marginLeft: 12,
    flex: 1,
  },
  socialButtonTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 2,
  },
  socialButtonDescription: {
    fontSize: 14,
    color: '#666',
  },
  socialIconContainer: {
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  notificationBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  logoutButton: {
    backgroundColor: '#ff3b30',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    gap: 10,
    marginTop: 20,
    marginBottom: 40,
  },
  logoutText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default Settings; 