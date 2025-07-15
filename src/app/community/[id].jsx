import { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  Alert,
  RefreshControl,
  Modal,
  TextInput,
  Platform,
  KeyboardAvoidingView
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc, collection, query, orderBy, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../../utils/firebaseConfig';

import ThemedView from "../../components/ThemedView";
import ThemedText from "../../components/ThemedText";

const CommunityPage = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [community, setCommunity] = useState(null);
  const [posts, setPosts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isCreator, setIsCreator] = useState(false);
  const [showCreatePostModal, setShowCreatePostModal] = useState(false);
  const [showCreateGameModal, setShowCreateGameModal] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [gameTitle, setGameTitle] = useState('');
  const [gameLocation, setGameLocation] = useState('');
  const [gameDetails, setGameDetails] = useState('');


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
        setIsCreator(communityData.createdBy === auth.currentUser?.uid);
        
        // Fetch community posts
        const postsQuery = query(
          collection(db, 'communities', id, 'posts'),
          orderBy('createdAt', 'desc')
        );
        const postsSnapshot = await getDocs(postsQuery);
        const postsData = postsSnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setPosts(postsData);
      }
    } catch (error) {
      console.error('Error fetching community:', error);
      Alert.alert('Error', 'Failed to load community data');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchCommunityData();
  };

  const handleCreatePost = async () => {
    if (!postTitle.trim()) {
      Alert.alert('Error', 'Post title cannot be empty.');
      return;
    }
    if (!postContent.trim()) {
      Alert.alert('Error', 'Post content cannot be empty.');
      return;
    }

    try {
      await addDoc(collection(db, 'communities', id, 'posts'), {
        title: postTitle,
        content: postContent,
        authorName: auth.currentUser?.displayName || 'Anonymous',
        authorId: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
        likes: 0,
        comments: 0,
      });
      setPostTitle('');
      setPostContent('');
      setShowCreatePostModal(false);
      Alert.alert('Success', 'Post created successfully!');
      fetchCommunityData(); // Refresh posts after creation
    } catch (error) {
      console.error('Error creating post:', error);
      Alert.alert('Error', 'Failed to create post.');
    }
  };

  const handleCreateGame = async () => {
    if (!gameTitle.trim()) {
      Alert.alert('Error', 'Game title cannot be empty.');
      return;
    }
    if (!gameLocation.trim()) {
      Alert.alert('Error', 'Game location cannot be empty.');
      return;
    }
    if (!gameDetails.trim()) {
      Alert.alert('Error', 'Game details cannot be empty.');
      return;
    }

    try {
      await addDoc(collection(db, 'communities', id, 'games'), {
        title: gameTitle,
        location: gameLocation,
        details: gameDetails,
        authorName: auth.currentUser?.displayName || 'Anonymous',
        authorId: auth.currentUser?.uid,
        createdAt: serverTimestamp(),
        participants: [], // Initialize participants
      });
      setGameTitle('');
      setGameLocation('');
      setGameDetails('');
      setShowCreateGameModal(false);
      Alert.alert('Success', 'Game created successfully!');
      fetchCommunityData(); // Refresh games after creation
    } catch (error) {
      console.error('Error creating game:', error);
      Alert.alert('Error', 'Failed to create game.');
    }
  };

  if (!community) {
    return (
      <ThemedView style={styles.loadingContainer}>
        <ThemedText>Loading community...</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen 
        options={{
          headerTitle: community?.name || 'Community',
          headerLeft: () => (
            <TouchableOpacity 
              onPress={() => router.back()}
              style={styles.headerButton}
            >
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          ),
          headerRight: isCreator ? () => (
            <TouchableOpacity 
              onPress={() => router.push(`/community/${id}/settings`)}
              style={styles.headerButton}
            >
              <Ionicons name="settings-outline" size={24} color="#007AFF" />
            </TouchableOpacity>
          ) : undefined
        }}
      />
      <ScrollView 
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Community Header */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            {community.imageUrl ? (
              <Image 
                source={{ uri: community.imageUrl }} 
                style={styles.communityImage}
              />
            ) : (
              <View style={[styles.communityImage, styles.placeholderImage]}>
                <Ionicons name="people" size={40} color="#007AFF" />
              </View>
            )}
            <View style={styles.headerInfo}>
              <ThemedText style={styles.communityName}>{community.name}</ThemedText>
              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Ionicons name="people-outline" size={16} color="#666" />
                  <ThemedText style={styles.statText}>
                    {community.memberCount || 0} members
                  </ThemedText>
                </View>
                <View style={styles.stat}>
                  <Ionicons name="location-outline" size={16} color="#666" />
                  <ThemedText style={styles.statText}>
                    {community.location || 'Various locations'}
                  </ThemedText>
                </View>
              </View>
            </View>
          </View>
          
          <ThemedText style={styles.description}>
            {community.description}
          </ThemedText>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity 
            style={[styles.actionButton, styles.chatButton]}
            onPress={() => router.push(`/community/${id}/chat`)}
          >
            <Ionicons name="chatbubbles-outline" size={20} color="#007AFF" />
            <ThemedText style={styles.actionButtonText}>Chat</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionButton, styles.postButton]}
            onPress={() => setShowCreatePostModal(true)}
          >
            <Ionicons name="create-outline" size={20} color="#007AFF" />
            <ThemedText style={styles.actionButtonText}>Post</ThemedText>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.actionButton, styles.gameButton]}
            onPress={() => setShowCreateGameModal(true)}
          >
            <Ionicons name="basketball-outline" size={20} color="#007AFF" />
            <ThemedText style={styles.actionButtonText}>Game</ThemedText>
          </TouchableOpacity>
        </View>

        {/* Community Posts */}
        <View style={styles.postsSection}>
          <View style={styles.sectionHeader}>
            <ThemedText style={styles.sectionTitle}>Recent Posts</ThemedText>
            <TouchableOpacity 
              style={styles.sortButton}
              onPress={() => {
                // TODO: Implement sort options
                Alert.alert('Coming Soon', 'Sort options will be available soon!');
              }}
            >
              <Ionicons name="filter-outline" size={20} color="#007AFF" />
              <ThemedText style={styles.sortButtonText}>Sort</ThemedText>
            </TouchableOpacity>
          </View>
          {posts.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="newspaper-outline" size={40} color="#666" />
              <ThemedText style={styles.emptyStateText}>
                No posts yet. Be the first to post!
              </ThemedText>
            </View>
          ) : (
            posts.map(post => (
              <View key={post.id} style={styles.postCard}>
                <View style={styles.postHeader}>
                  <ThemedText style={styles.postAuthor}>
                    Posted by {post.authorName || 'Anonymous'}
                  </ThemedText>
                  <ThemedText style={styles.postTime}>
                    {/* TODO: Add proper time formatting */}
                    {new Date(post.createdAt).toLocaleDateString()}
                  </ThemedText>
                </View>
                <ThemedText style={styles.postTitle}>{post.title}</ThemedText>
                <ThemedText style={styles.postContent}>{post.content}</ThemedText>
                <View style={styles.postActions}>
                  <TouchableOpacity style={styles.postAction}>
                    <Ionicons name="heart-outline" size={20} color="#666" />
                    <ThemedText style={styles.postActionText}>
                      {post.likes || 0}
                    </ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.postAction}>
                    <Ionicons name="chatbubble-outline" size={20} color="#666" />
                    <ThemedText style={styles.postActionText}>
                      {post.comments || 0}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Create Post Modal */}
      <Modal
        visible={showCreatePostModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCreatePostModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Create Post</ThemedText>
              <TouchableOpacity 
                onPress={() => setShowCreatePostModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.titleInput}
              placeholder="Post title"
              placeholderTextColor="#999"
              value={postTitle}
              onChangeText={setPostTitle}
            />

            <TextInput
              style={styles.contentInput}
              placeholder="What's on your mind?"
              placeholderTextColor="#999"
              multiline
              textAlignVertical="top"
              value={postContent}
              onChangeText={setPostContent}
            />

            <TouchableOpacity
              style={[styles.submitButton, !postTitle.trim() && styles.submitButtonDisabled]}
              onPress={handleCreatePost}
              disabled={!postTitle.trim()}
            >
              <ThemedText style={styles.submitButtonText}>Post</ThemedText>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Create Game Modal */}
      <Modal
        visible={showCreateGameModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCreateGameModal(false)}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>Create Game</ThemedText>
              <TouchableOpacity 
                onPress={() => setShowCreateGameModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.titleInput}
              placeholder="Game title"
              placeholderTextColor="#999"
              value={gameTitle}
              onChangeText={setGameTitle}
            />

            <TextInput
              style={styles.input}
              placeholder="Location"
              placeholderTextColor="#999"
              value={gameLocation}
              onChangeText={setGameLocation}
            />

            <View style={styles.dateTimeContainer}>
              <TouchableOpacity 
                style={styles.dateTimeButton}
                onPress={() => {
                  // TODO: Add date picker
                  Alert.alert('Coming Soon', 'Date picker will be available soon!');
                }}
              >
                <Ionicons name="calendar-outline" size={24} color="#007AFF" />
                <ThemedText style={styles.dateTimeButtonText}>
                  Set Date
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.dateTimeButton}
                onPress={() => {
                  // TODO: Add time picker
                  Alert.alert('Coming Soon', 'Time picker will be available soon!');
                }}
              >
                <Ionicons name="time-outline" size={24} color="#007AFF" />
                <ThemedText style={styles.dateTimeButtonText}>
                  Set Time
                </ThemedText>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.contentInput}
              placeholder="Game details (rules, requirements, etc.)"
              placeholderTextColor="#999"
              multiline
              textAlignVertical="top"
              value={gameDetails}
              onChangeText={setGameDetails}
            />

            <TouchableOpacity
              style={[styles.submitButton, !gameTitle.trim() && styles.submitButtonDisabled]}
              onPress={handleCreateGame}
              disabled={!gameTitle.trim()}
            >
              <ThemedText style={styles.submitButtonText}>Create Game</ThemedText>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 16,
    backgroundColor: '#F8FDFF',
    paddingBottom: 8,  // Reduced padding to bring action buttons closer
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  communityImage: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginRight: 16,
  },
  placeholderImage: {
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flex: 1,
  },
  communityName: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 16,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 14,
    color: '#666',
  },
  description: {
    fontSize: 16,
    color: '#444',
    lineHeight: 22,
  },
  actionButtons: {
    flexDirection: 'row',
    padding: 16,
    paddingTop: 8,
    paddingBottom: 8,
    backgroundColor: '#F8FDFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F0F9FF',
    borderRadius: 20,
    gap: 4,
  },
  chatButton: {
    flex: 0.8,
  },
  postButton: {
    flex: 0.8,
  },
  gameButton: {
    flex: 0.8,
  },
  actionButtonText: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '600',
  },
  postsSection: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
  },
  emptyStateText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  postCard: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  postAuthor: {
    fontSize: 14,
    color: '#666',
  },
  postTime: {
    fontSize: 14,
    color: '#999',
  },
  postTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  postContent: {
    fontSize: 16,
    color: '#444',
    lineHeight: 22,
    marginBottom: 12,
  },
  postActions: {
    flexDirection: 'row',
    gap: 16,
  },
  postAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postActionText: {
    fontSize: 14,
    color: '#666',
  },
  headerButton: {
    padding: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#F8FDFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 8,
  },
  titleInput: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 12,
  },
  contentInput: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 12,
    minHeight: 120,
  },
  input: {
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 12,
  },
  dateTimeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  dateTimeButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    backgroundColor: '#F0F9FF',
    borderRadius: 12,
    gap: 8,
  },
  dateTimeButtonText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sortButtonText: {
    fontSize: 14,
    color: '#007AFF',
  },
});

export default CommunityPage; 