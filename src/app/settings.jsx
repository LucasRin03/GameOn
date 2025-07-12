import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { signOut } from 'firebase/auth';
import { auth, db } from '../utils/firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { useTheme } from '../contexts/ThemeContext';

import ThemedView from "../components/ThemedView";
import ThemedText from "../components/ThemedText";
import Spacer from "../components/Spacer";

const Settings = () => {
  const router = useRouter();
  const { themePreference, setThemePreference } = useTheme();
  const [userProfile, setUserProfile] = useState(null);

  useEffect(() => {
    loadUserProfile();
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

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Error during logout:", error);
      Alert.alert('Logout Error', 'Failed to log out. Please try again.');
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
            <TouchableOpacity
              style={[
                styles.themeButton,
                themePreference === 'light' && styles.themeButtonActive
              ]}
              onPress={() => setThemePreference('light')}
            >
              <Ionicons name="sunny" size={24} color={themePreference === 'light' ? '#fff' : '#333'} />
              <ThemedText style={[
                styles.themeText,
                themePreference === 'light' && styles.themeTextActive
              ]}>Light</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeButton,
                themePreference === 'dark' && styles.themeButtonActive
              ]}
              onPress={() => setThemePreference('dark')}
            >
              <Ionicons name="moon" size={24} color={themePreference === 'dark' ? '#fff' : '#333'} />
              <ThemedText style={[
                styles.themeText,
                themePreference === 'dark' && styles.themeTextActive
              ]}>Dark</ThemedText>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
        >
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
  logoutButton: {
    backgroundColor: '#ff3b30',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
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