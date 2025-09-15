import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  RefreshControl
} from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  getDocs,
  addDoc,
  serverTimestamp,
  deleteDoc,
  updateDoc,
  increment,
  onSnapshot
} from 'firebase/firestore';
import { db, auth } from '../../../../utils/firebaseConfig';
import ThemedView from '../../../../components/ThemedView';
import ThemedText from '../../../../components/ThemedText';

const PostDetailScreen = () => {
  const { id, postId } = useLocalSearchParams();
  const router = useRouter();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [userRoles, setUserRoles] = useState({});
  const [isCreator, setIsCreator] = useState(false);
  const [commentCount, setCommentCount] = useState(0);

  useEffect(() => {
    fetchPostData();
    
    // Set up real-time listener for comments
    const commentsRef = collection(db, 'communities', id, 'posts', postId, 'comments');
    const commentsQuery = query(commentsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(commentsQuery, (snapshot) => {
      const commentsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setComments(commentsData);
      setCommentCount(commentsData.length);
      
      // Update the post's comment count in Firestore
      updateDoc(doc(db, 'communities', id, 'posts', postId), {
        commentCount: commentsData.length
      }).catch(error => console.error('Error updating comment count:', error));
    });

    // Cleanup subscription
    return () => unsubscribe();
  }, [id, postId]);

  const fetchPostData = async () => {
    try {
      setRefreshing(true);
      const postDoc = await getDoc(doc(db, 'communities', id, 'posts', postId));
      
      if (postDoc.exists()) {
        const postData = { id: postDoc.id, ...postDoc.data() };
        
        // Get community data for roles
        const communityDoc = await getDoc(doc(db, 'communities', id));
        if (communityDoc.exists()) {
          const communityData = communityDoc.data();
          setIsCreator(communityData.createdBy === auth.currentUser?.uid);
        }
        
        setPost(postData);
      } else {
        Alert.alert('Error', 'Post not found');
        router.back();
      }
    } catch (error) {
      console.error('Error fetching post:', error);
      Alert.alert('Error', 'Failed to load post data');
    } finally {
      setRefreshing(false);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim()) {
      Alert.alert('Error', 'Comment cannot be empty');
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to comment');
        return;
      }

      // Get user's display name
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      const userData = userDoc.exists() ? userDoc.data() : {};
      const displayName = user.displayName || userData.displayName || userData.username || 'Anonymous';

      // Add comment
      await addDoc(collection(db, 'communities', id, 'posts', postId, 'comments'), {
        content: newComment,
        authorId: user.uid,
        authorName: displayName,
        authorPhotoURL: user.photoURL,
        createdAt: serverTimestamp()
      });

      setNewComment('');
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment');
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteDoc(doc(db, 'communities', id, 'posts', postId, 'comments', commentId));
    } catch (error) {
      console.error('Error deleting comment:', error);
      Alert.alert('Error', 'Failed to delete comment');
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '';
    
    const date = timestamp.toDate();
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) {
      return 'Just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}m ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}h ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  if (!post) {
    return (
      <ThemedView style={styles.loadingContainer}>
        <ThemedText>Loading post...</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen 
        options={{
          headerTitle: 'Discussion',
          headerLeft: () => (
            <TouchableOpacity 
              onPress={() => router.back()}
              style={styles.headerButton}
            >
              <Ionicons name="arrow-back" size={24} color="#007AFF" />
            </TouchableOpacity>
          )
        }}
      />
      
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 88 : 0}
      >
        <ScrollView
          style={styles.scrollView}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={fetchPostData} />
          }
        >
          <View style={styles.postCard}>
            <View style={styles.postHeader}>
              <View style={styles.authorContainer}>
                {post.authorPhotoURL ? (
                  <Image 
                    source={{ uri: post.authorPhotoURL }} 
                    style={styles.authorPhoto} 
                  />
                ) : (
                  <View style={styles.authorPhotoPlaceholder}>
                    <Ionicons name="person" size={16} color="#666" />
                  </View>
                )}
                <View>
                  <ThemedText style={styles.postAuthor}>
                    {post.authorName}
                  </ThemedText>
                  <ThemedText style={styles.postTime}>
                    {formatDate(post.createdAt)}
                    {post.editedAt && ' • edited'}
                  </ThemedText>
                </View>
              </View>
            </View>
            <ThemedText style={styles.postTitle}>{post.title}</ThemedText>
            <ThemedText style={styles.postContent}>{post.content}</ThemedText>
            <View style={styles.postStats}>
              <View style={styles.postStat}>
                <Ionicons name="chatbubble-outline" size={16} color="#666" />
                <ThemedText style={styles.postStatText}>
                  {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
                </ThemedText>
              </View>
              <View style={styles.postStat}>
                <Ionicons name="heart-outline" size={16} color="#666" />
                <ThemedText style={styles.postStatText}>
                  {post?.likes || 0} {(post?.likes || 0) === 1 ? 'like' : 'likes'}
                </ThemedText>
              </View>
            </View>
          </View>

          <View style={styles.commentsSection}>
            <View style={styles.commentsSectionHeader}>
              <ThemedText style={styles.commentsTitle}>
                Comments
              </ThemedText>
              <View style={styles.commentCount}>
                <ThemedText style={styles.commentCountText}>
                  {commentCount}
                </ThemedText>
              </View>
            </View>
            
            {comments.length === 0 ? (
              <View style={styles.emptyComments}>
                <Ionicons name="chatbubbles-outline" size={40} color="#666" />
                <ThemedText style={styles.emptyCommentsText}>
                  No comments yet. Be the first to comment!
                </ThemedText>
              </View>
            ) : (
              comments.map(comment => (
                <View key={comment.id} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <View style={styles.authorContainer}>
                      {comment.authorPhotoURL ? (
                        <Image 
                          source={{ uri: comment.authorPhotoURL }} 
                          style={styles.commentAuthorPhoto} 
                        />
                      ) : (
                        <View style={styles.commentAuthorPhotoPlaceholder}>
                          <Ionicons name="person" size={14} color="#666" />
                        </View>
                      )}
                      <View>
                        <ThemedText style={styles.commentAuthor}>
                          {comment.authorName}
                        </ThemedText>
                        <ThemedText style={styles.commentTime}>
                          {formatDate(comment.createdAt)}
                        </ThemedText>
                      </View>
                    </View>
                    {(comment.authorId === auth.currentUser?.uid || 
                      isCreator || 
                      userRoles[auth.currentUser?.uid]?.includes('moderator')) && (
                      <TouchableOpacity
                        style={styles.deleteButton}
                        onPress={() => {
                          Alert.alert(
                            'Delete Comment',
                            'Are you sure you want to delete this comment?',
                            [
                              {
                                text: 'Cancel',
                                style: 'cancel'
                              },
                              {
                                text: 'Delete',
                                style: 'destructive',
                                onPress: () => handleDeleteComment(comment.id)
                              }
                            ]
                          );
                        }}
                      >
                        <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <ThemedText style={styles.commentContent}>
                    {comment.content}
                  </ThemedText>
                </View>
              ))
            )}
          </View>
        </ScrollView>

        <View style={styles.commentInputContainer}>
          <View style={styles.commentInput}>
            <TextInput
              style={styles.input}
              placeholder="Write a comment..."
              placeholderTextColor="#8E8E93"
              value={newComment}
              onChangeText={setNewComment}
              multiline
            />
            <TouchableOpacity
              style={[styles.sendButton, !newComment.trim() && styles.sendButtonDisabled]}
              onPress={handleAddComment}
              disabled={!newComment.trim()}
            >
              <Ionicons 
                name="arrow-up-circle" 
                size={28} 
                color={newComment.trim() ? "#007AFF" : "#C7C7CC"} 
              />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F8FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  headerButton: {
    padding: 8,
  },
  postCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  authorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  authorPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  authorPhotoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  postAuthor: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  postTime: {
    fontSize: 14,
    color: '#666',
  },
  postTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 12,
    lineHeight: 28,
  },
  postContent: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
    marginBottom: 16,
  },
  postStats: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingTop: 12,
    gap: 16,
  },
  postStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  postStatText: {
    fontSize: 14,
    color: '#666',
  },
  commentsSection: {
    padding: 16,
  },
  commentsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  commentsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginRight: 8,
  },
  commentCount: {
    backgroundColor: '#F0F0F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  commentCountText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  emptyComments: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 16,
  },
  emptyCommentsText: {
    marginTop: 12,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  commentCard: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  commentAuthorPhoto: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  commentAuthorPhotoPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  commentAuthor: {
    fontSize: 14,
    fontWeight: '600',
  },
  commentTime: {
    fontSize: 12,
    color: '#666',
  },
  commentContent: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  deleteButton: {
    padding: 4,
  },
  commentInputContainer: {
    borderTopWidth: 0.5,
    borderTopColor: '#C6C6C8',
    backgroundColor: '#FFFFFF',
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  commentInput: {
    flexDirection: 'row',
    alignItems: 'center', // Center items vertically
    backgroundColor: '#F2F2F7',
    borderRadius: 20,
    paddingHorizontal: 12,
    minHeight: 40, // Fixed height for better alignment
  },
  input: {
    flex: 1,
    fontSize: 16,
    maxHeight: 100,
    paddingVertical: 8,
    paddingRight: 8,
    color: '#000000',
    textAlignVertical: 'center', // Center text vertically
  },
  sendButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    opacity: 1,
  },
});

export default PostDetailScreen; 