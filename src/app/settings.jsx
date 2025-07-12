import React, { useState } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { doc, updateDoc } from 'firebase/firestore';
import { Image as ExpoImage } from 'expo-image';

import { auth, db, storage } from '../utils/firebaseConfig';
import { signOut } from 'firebase/auth';
import { useTheme } from '../contexts/ThemeContext';
import { useUser } from '../contexts/UserContexts';

import ThemedView from "../components/ThemedView";
import ThemedText from "../components/ThemedText";

const Settings = () => {
  const router = useRouter();
  const { themePreference, setThemePreference } = useTheme();
  const { userData, setUserData } = useUser();
  const [uploading, setUploading] = useState(false);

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
    if (!auth.currentUser) return;

    try {
      setUploading(true);
      const response = await fetch(uri);
      const blob = await response.blob();

      const imageRef = ref(storage, `profilePictures/${auth.currentUser.uid}.jpg`);
      await uploadBytes(imageRef, blob);
      const downloadURL = await getDownloadURL(imageRef);

      // Preload image to reduce delay on first load
      ExpoImage.prefetch(downloadURL);

      // Update Firestore and context
      const userDocRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userDocRef, { profilePhoto: downloadURL });
      setUserData(prev => ({ ...prev, profilePhoto: downloadURL }));

      Alert.alert("Success", "Profile photo updated!");
    } catch (error) {
      console.error("Upload error:", error);
      Alert.alert("Upload Error", "Failed to upload profile photo.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        <ThemedView style={styles.header}>
          <ThemedText style={styles.title}>Settings</ThemedText>
        </ThemedView>

        <ThemedView style={styles.content}>
          <TouchableOpacity onPress={handleSelectProfilePhoto} style={styles.profileImageButton}>
            {userData?.profilePhoto ? (
              <ExpoImage
                source={{ uri: userData.profilePhoto }}
                style={styles.profileImage}
                contentFit="cover"
                transition={150}
              />
            ) : (
              <Ionicons name="person-circle-outline" size={80} color="gray" />
            )}
            <ThemedText style={styles.uploadText}>
              {uploading ? "Uploading..." : "Tap to change profile photo"}
            </ThemedText>
          </TouchableOpacity>

          <ThemedView style={styles.settingSection}>
            <ThemedText style={styles.settingSectionTitle}>Theme</ThemedText>
            <ThemedView style={styles.themeSelector}>
              {["light", "dark", "system"].map(mode => (
                <TouchableOpacity
                  key={mode}
                  style={[
                    styles.themeButton,
                    themePreference === mode && styles.themeButtonActive
                  ]}
                  onPress={() => setThemePreference(mode)}
                >
                  <ThemedText style={[
                    styles.themeButtonText,
                    themePreference === mode && styles.themeButtonTextActive
                  ]}>
                    {mode.charAt(0).toUpperCase() + mode.slice(1)}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </ThemedView>
          </ThemedView>

          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={24} color="white" />
            <ThemedText style={styles.logoutButtonText}>Logout</ThemedText>
          </TouchableOpacity>

          <ThemedView style={styles.settingItem}>
            <ThemedText style={styles.settingItemText}>Account Settings</ThemedText>
            <Ionicons name="chevron-forward-outline" size={24} color="gray" />
          </ThemedView>
          <ThemedView style={styles.settingItem}>
            <ThemedText style={styles.settingItemText}>Notifications</ThemedText>
            <Ionicons name="chevron-forward-outline" size={24} color="gray" />
          </ThemedView>
        </ThemedView>
      </ScrollView>
    </ThemedView>
  );
};

export default Settings;

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  header: { padding: 20, borderBottomWidth: 1, borderBottomColor: '#e0e0e0' },
  title: { fontSize: 24, fontWeight: 'bold' },
  content: { padding: 20 },

  profileImageButton: {
    alignItems: 'center',
    marginBottom: 20,
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    marginBottom: 10,
  },
  uploadText: {
    fontSize: 14,
    color: 'gray',
  },

  settingSection: { marginBottom: 20 },
  settingSectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  themeSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#f0f0f0',
    borderRadius: 10,
    padding: 5,
  },
  themeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  themeButtonActive: {
    backgroundColor: '#007AFF',
  },
  themeButtonText: {
    fontWeight: 'bold',
    color: '#007AFF',
  },
  themeButtonTextActive: {
    color: 'white',
  },

  logoutButton: {
    backgroundColor: '#FF3B30',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
    borderRadius: 10,
    gap: 10,
    marginTop: 20,
    marginBottom: 20,
  },
  logoutButtonText: { color: 'white', fontSize: 16, fontWeight: 'bold' },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  settingItemText: { fontSize: 16 },
});