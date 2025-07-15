import { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  ScrollView, 
  TouchableOpacity, 
  TextInput,
  Alert,
  Image,
  ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { 
  doc, 
  getDoc, 
  updateDoc, 
  collection, 
  getDocs,
  query as firestoreQuery,
  where 
} from 'firebase/firestore';
import { db, auth } from '../../../utils/firebaseConfig';
import * as ImagePicker from 'expo-image-picker';

import ThemedView from "../../../components/ThemedView";
import ThemedText from "../../../components/ThemedText";

const CommunitySettings = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [community, setCommunity] = useState(null);
  const [members, setMembers] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    location: '',
    imageUrl: null,
    isPrivate: false
  });

  useEffect(() => {
    fetchCommunityData();
  }, [id]);

  const fetchCommunityData = async () => {
    try {
      setIsLoading(true);
      const communityDoc = await getDoc(doc(db, 'communities', id));
      
      if (communityDoc.exists()) {
        const communityData = { id: communityDoc.id, ...communityDoc.data() };
        setCommunity(communityData);
        setFormData({
          name: communityData.name || '',
          description: communityData.description || '',
          location: communityData.location || '',
          imageUrl: communityData.imageUrl || null,
          isPrivate: communityData.isPrivate || false
        });

        // Fetch members - fixed query
        const membersRef = collection(db, 'communities', id, 'members');
        const membersSnapshot = await getDocs(membersRef);
        const membersData = membersSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setMembers(membersData);
      }
    } catch (error) {
      console.error('Error fetching community:', error);
      Alert.alert('Error', 'Failed to load community data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleImagePick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        setFormData(prev => ({ ...prev, imageUrl: result.assets[0].uri }));
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Community name is required');
      return;
    }

    try {
      setIsSaving(true);
      
      // TODO: Handle image upload to Firebase Storage
      
      await updateDoc(doc(db, 'communities', id), {
        name: formData.name.trim(),
        description: formData.description.trim(),
        location: formData.location,
        imageUrl: formData.imageUrl,
        isPrivate: formData.isPrivate,
        updatedAt: new Date().toISOString()
      });

      Alert.alert('Success', 'Community settings updated successfully!');
      router.back();
    } catch (error) {
      console.error('Error updating community:', error);
      Alert.alert('Error', 'Failed to update community settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveMember = async (memberId) => {
    Alert.alert(
      'Remove Member',
      'Are you sure you want to remove this member?',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              // TODO: Implement member removal logic
              Alert.alert('Success', 'Member removed successfully');
            } catch (error) {
              console.error('Error removing member:', error);
              Alert.alert('Error', 'Failed to remove member');
            }
          }
        }
      ]
    );
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen 
        options={{
          headerTitle: 'Community Settings',
          headerLeft: () => (
            <TouchableOpacity 
              onPress={() => router.back()}
              style={styles.headerButton}
            >
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
        }}
      />
      
      <ScrollView style={styles.scrollView}>
        {/* Image Picker */}
        <TouchableOpacity 
          style={styles.imagePickerButton} 
          onPress={handleImagePick}
        >
          {formData.imageUrl ? (
            <Image 
              source={{ uri: formData.imageUrl }} 
              style={styles.previewImage}
            />
          ) : (
            <>
              <Ionicons name="image-outline" size={40} color="#007AFF" />
              <ThemedText style={styles.imagePickerText}>
                Change Community Image
              </ThemedText>
            </>
          )}
        </TouchableOpacity>

        {/* Community Info Form */}
        <View style={styles.form}>
          <View style={styles.inputContainer}>
            <ThemedText style={styles.label}>Community Name</ThemedText>
            <TextInput
              style={styles.input}
              value={formData.name}
              onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
              placeholder="Enter community name"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.inputContainer}>
            <ThemedText style={styles.label}>Description</ThemedText>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={formData.description}
              onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
              placeholder="Describe your community"
              placeholderTextColor="#999"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.inputContainer}>
            <ThemedText style={styles.label}>Location</ThemedText>
            <TextInput
              style={styles.input}
              value={formData.location}
              onChangeText={(text) => setFormData(prev => ({ ...prev, location: text }))}
              placeholder="Community location"
              placeholderTextColor="#999"
            />
          </View>

          <TouchableOpacity
            style={styles.privacyToggle}
            onPress={() => setFormData(prev => ({ ...prev, isPrivate: !prev.isPrivate }))}
          >
            <Ionicons 
              name={formData.isPrivate ? "lock-closed" : "lock-open"} 
              size={24} 
              color="#007AFF" 
            />
            <ThemedText style={styles.privacyText}>
              {formData.isPrivate ? 'Private Community' : 'Public Community'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        {/* Members Section */}
        <View style={styles.membersSection}>
          <ThemedText style={styles.sectionTitle}>Members</ThemedText>
          {members.map(member => (
            <View key={member.id} style={styles.memberRow}>
              <View style={styles.memberInfo}>
                <ThemedText style={styles.memberName}>
                  {member.name || 'Anonymous'}
                </ThemedText>
                <ThemedText style={styles.memberRole}>
                  {member.id === community.createdBy ? 'Creator' : 'Member'}
                </ThemedText>
              </View>
              {member.id !== community.createdBy && (
                <TouchableOpacity 
                  style={styles.removeButton}
                  onPress={() => handleRemoveMember(member.id)}
                >
                  <Ionicons name="person-remove" size={20} color="#FF3B30" />
                </TouchableOpacity>
              )}
            </View>
          ))}
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <ThemedText style={styles.saveButtonText}>Save Changes</ThemedText>
          )}
        </TouchableOpacity>
      </ScrollView>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  imagePickerButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginVertical: 24,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    borderRadius: 60,
  },
  imagePickerText: {
    fontSize: 14,
    color: '#007AFF',
    marginTop: 8,
    textAlign: 'center',
  },
  form: {
    padding: 16,
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  privacyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    marginBottom: 24,
  },
  privacyText: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  membersSection: {
    padding: 16,
    backgroundColor: '#F8FDFF',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '500',
  },
  memberRole: {
    fontSize: 14,
    color: '#666',
  },
  removeButton: {
    padding: 8,
  },
  saveButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    margin: 16,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default CommunitySettings; 