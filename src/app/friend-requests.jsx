import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter, Stack } from 'expo-router';
import { collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import { db, auth } from '../utils/firebaseConfig';
import ThemedView from '../components/ThemedView';
import ThemedText from '../components/ThemedText';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { Image } from 'expo-image';

const FriendRequests = () => {
  const router = useRouter();
  const { themePreference } = useTheme();
  const isDark = themePreference === 'dark';
  
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const bgColor = isDark ? '#000' : '#E0F2FE';
  const cardBg = isDark ? '#1a1a1a' : '#FFFFFF';
  const textColor = isDark ? '#fff' : '#1a1a1a';
  const mutedText = isDark ? '#aaa' : '#6B7280';

  useEffect(() => {
    fetchPendingRequests();
  }, []);

  const fetchPendingRequests = async () => {
    try {
      const currentUserId = auth.currentUser?.uid;
      if (!currentUserId) return;

      // Get pending friend requests where current user is the recipient
      const requestsQuery = query(
        collection(db, 'friendships'),
        where('users', 'array-contains', currentUserId),
        where('status', '==', 'pending')
      );
      
      const requestsSnapshot = await getDocs(requestsQuery);
      const requests = requestsSnapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() }))
        .filter(request => request.requestedBy !== currentUserId); // Only incoming requests

      setPendingRequests(requests);
    } catch (error) {
      console.error('Error fetching friend requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptRequest = async (requestId, requesterId) => {
    try {
      // Update friendship status to 'friends'
      await updateDoc(doc(db, 'friendships', requestId), {
        status: 'friends',
        acceptedAt: new Date().toISOString()
      });

      // Remove from pending requests
      setPendingRequests(prev => prev.filter(req => req.id !== requestId));
      
      Alert.alert('Success', 'Friend request accepted!');
    } catch (error) {
      console.error('Error accepting friend request:', error);
      Alert.alert('Error', 'Failed to accept friend request');
    }
  };

  const handleRejectRequest = async (requestId) => {
    try {
      // Update friendship status to 'rejected'
      await updateDoc(doc(db, 'friendships', requestId), {
        status: 'rejected',
        rejectedAt: new Date().toISOString()
      });

      // Remove from pending requests
      setPendingRequests(prev => prev.filter(req => req.id !== requestId));
      
      Alert.alert('Success', 'Friend request rejected');
    } catch (error) {
      console.error('Error rejecting friend request:', error);
      Alert.alert('Error', 'Failed to reject friend request');
    }
  };

  return (
    <>
      <Stack.Screen 
        options={{
          title: "Friend Requests",
          headerStyle: { backgroundColor: bgColor },
          headerTintColor: textColor,
          headerTitleStyle: { fontWeight: 'bold' }
        }} 
      />
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          
          {loading ? (
            <ThemedText style={{ color: textColor, textAlign: 'center', marginTop: 50 }}>
              Loading friend requests...
            </ThemedText>
          ) : pendingRequests.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={64} color={mutedText} />
              <ThemedText style={[styles.emptyTitle, { color: textColor }]}>
                No Friend Requests
              </ThemedText>
              <ThemedText style={[styles.emptyText, { color: mutedText }]}>
                You don't have any pending friend requests at the moment.
              </ThemedText>
            </View>
          ) : (
            pendingRequests.map((request) => (
              <View key={request.id} style={[styles.requestCard, { backgroundColor: cardBg }]}>
                <View style={styles.requestInfo}>
                  <ThemedText style={[styles.requesterName, { color: textColor }]}>
                    {request.requestedByName}
                  </ThemedText>
                  <ThemedText style={[styles.requestText, { color: mutedText }]}>
                    wants to be your friend
                  </ThemedText>
                  <ThemedText style={[styles.requestDate, { color: mutedText }]}>
                    {new Date(request.createdAt).toLocaleDateString()}
                  </ThemedText>
                </View>
                
                <View style={styles.requestActions}>
                  <TouchableOpacity 
                    style={styles.acceptButton}
                    onPress={() => handleAcceptRequest(request.id, request.requestedBy)}
                  >
                    <Ionicons name="checkmark" size={20} color="#fff" />
                    <ThemedText style={styles.acceptButtonText}>Accept</ThemedText>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.rejectButton}
                    onPress={() => handleRejectRequest(request.id)}
                  >
                    <Ionicons name="close" size={20} color="#fff" />
                    <ThemedText style={styles.rejectButtonText}>Reject</ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
          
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
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  requestCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  requestInfo: {
    marginBottom: 12,
  },
  requesterName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  requestText: {
    fontSize: 14,
    marginBottom: 4,
  },
  requestDate: {
    fontSize: 12,
  },
  requestActions: {
    flexDirection: 'row',
    gap: 12,
  },
  acceptButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  acceptButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
  rejectButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EF4444',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  rejectButtonText: {
    color: '#fff',
    fontWeight: '600',
  },
});

export default FriendRequests;
