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
  where,
  updateDoc,
  increment,
  setDoc,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  writeBatch
} from 'firebase/firestore';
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
  const [isMember, setIsMember] = useState(false);
  const [membershipId, setMembershipId] = useState(null);
  const [showCreatePostModal, setShowCreatePostModal] = useState(false);
  const [showCreateGameModal, setShowCreateGameModal] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [gameTitle, setGameTitle] = useState('');
  const [gameLocation, setGameLocation] = useState('');
  const [gameDetails, setGameDetails] = useState('');
  const [editingPost, setEditingPost] = useState(null);
  const [editPostTitle, setEditPostTitle] = useState('');
  const [editPostContent, setEditPostContent] = useState('');
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [communityMembers, setCommunityMembers] = useState([]);
  const [userRoles, setUserRoles] = useState({});
  const [joinRequests, setJoinRequests] = useState([]);

  // Check membership status first
  const checkMembership = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to view communities');
        router.back();
        return;
      }

      // First check if user is the creator
      const communityDoc = await getDoc(doc(db, 'communities', id));
      if (communityDoc.exists() && communityDoc.data().createdBy === user.uid) {
        setIsCreator(true);
        setIsMember(true);
        return true;
      }

      const membershipsRef = collection(db, 'memberships');
      const membershipQuery = query(
        membershipsRef,
        where('userId', '==', user.uid),
        where('communityId', '==', id),
        where('status', '==', 'member')
      );

      const membershipSnapshot = await getDocs(membershipQuery);
      if (membershipSnapshot.empty) {
        Alert.alert(
          'Access Denied',
          'You must be a member to view this community.',
          [
            {
              text: 'OK',
              onPress: () => router.back()
            }
          ]
        );
        return false;
      }

      setIsMember(true);
      setMembershipId(membershipSnapshot.docs[0].id);
      return true;
    } catch (error) {
      console.error('Error checking membership:', error);
      Alert.alert('Error', 'Failed to verify membership status');
      router.back();
      return false;
    }
  };

  useEffect(() => {
    const initializePage = async () => {
      const hasMembership = await checkMembership();
      if (hasMembership) {
        fetchCommunityData();
      }
    };
    
    initializePage();
  }, [id]);

  useEffect(() => {
    if (!community) return;

    // Set up real-time listeners for each post's comment count
    const postsRef = collection(db, 'communities', id, 'posts');
    const postsQuery = query(postsRef, orderBy('createdAt', 'desc'));
    
    const unsubscribe = onSnapshot(postsQuery, (snapshot) => {
      const updatedPosts = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setPosts(prevPosts => {
        // Merge with existing posts to preserve other properties
        return updatedPosts.map(newPost => {
          const existingPost = prevPosts.find(p => p.id === newPost.id);
          return {
            ...newPost,
            hasLiked: existingPost?.hasLiked || false,
            authorPhotoURL: existingPost?.authorPhotoURL || newPost.authorPhotoURL,
          };
        });
      });
    });

    return () => unsubscribe();
  }, [community?.id]);

  useEffect(() => {
    if (!community) return;

    // Simplified query for join requests
    const notificationsRef = collection(db, 'notifications');
    const requestsQuery = query(
      notificationsRef,
      where('communityId', '==', id),
      where('type', '==', 'join_request'),
      where('status', '==', 'pending')
    );
    
    const unsubscribe = onSnapshot(requestsQuery, async (snapshot) => {
      const requests = [];
      for (const docSnapshot of snapshot.docs) {
        const requestData = docSnapshot.data();
        try {
          // Fetch user data for each request
          const userRef = doc(db, 'users', requestData.userId);
          const userDoc = await getDoc(userRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            requests.push({
              id: docSnapshot.id,
              ...requestData,
              user: {
                id: requestData.userId,
                displayName: userData.displayName || userData.username,
                photoURL: userData.photoURL
              }
            });
          }
        } catch (error) {
          console.error('Error fetching user data for request:', error);
        }
      }
      // Sort requests by creation time client-side instead
      requests.sort((a, b) => b.createdAt?.seconds - a.createdAt?.seconds);
      setJoinRequests(requests);
    });

    return () => unsubscribe();
  }, [community?.id]);

  const fetchCommunityData = async () => {
    try {
      setIsLoading(true);
      const communityDoc = await getDoc(doc(db, 'communities', id));
      
      if (communityDoc.exists()) {
        const communityData = { id: communityDoc.id, ...communityDoc.data() };
        setCommunity(communityData);
        setIsCreator(communityData.createdBy === auth.currentUser?.uid);
        
        // Fetch community posts with likes and comments
        const postsQuery = query(
          collection(db, 'communities', id, 'posts'),
          orderBy('createdAt', 'desc')
        );
        const postsSnapshot = await getDocs(postsQuery);
        
        const user = auth.currentUser;
        const postsData = await Promise.all(postsSnapshot.docs.map(async (doc) => {
          const postData = { id: doc.id, ...doc.data() };
          
          if (user) {
            // Check if user has liked this post
            const likesRef = collection(db, 'communities', id, 'posts', doc.id, 'likes');
            const userLikeQuery = query(likesRef, where('userId', '==', user.uid));
            const userLikeSnapshot = await getDocs(userLikeQuery);
            postData.hasLiked = !userLikeSnapshot.empty;
            
            // Get total likes
            const likesSnapshot = await getDocs(likesRef);
            postData.likes = likesSnapshot.size;
            
            // Get total comments
            const commentsRef = collection(db, 'communities', id, 'posts', doc.id, 'comments');
            const commentsSnapshot = await getDocs(commentsRef);
            postData.comments = commentsSnapshot.size;
          }
          
          return postData;
        }));
        
        setPosts(postsData);
        await fetchCommunityMembers();
      }
    } catch (error) {
      console.error('Error fetching community:', error);
      Alert.alert('Error', 'Failed to load community data');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  const fetchMembershipStatus = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      const membershipRef = collection(db, 'memberships');
      const membershipQuery = query(
        membershipRef, 
        where('userId', '==', user.uid),
        where('communityId', '==', id),
        where('status', '==', 'member')
      );
      
      const membershipSnapshot = await getDocs(membershipQuery);
      const isMemberNow = !membershipSnapshot.empty;
      setIsMember(isMemberNow);
      
      if (isMemberNow) {
        setMembershipId(membershipSnapshot.docs[0].id);
      }
    } catch (error) {
      console.error('Error fetching membership status:', error);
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
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to create a post');
        return;
      }

      // Get user's display name from Firebase Auth
      const displayName = user.displayName;
      
      // If no display name in Auth, try to get it from Firestore
      let authorName = displayName;
      if (!displayName) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          authorName = userDoc.data().displayName || userDoc.data().username;
        }
      }

      await addDoc(collection(db, 'communities', id, 'posts'), {
        title: postTitle,
        content: postContent,
        authorName: authorName || 'Anonymous',
        authorId: user.uid,
        authorPhotoURL: user.photoURL,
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

  const handleEditPost = async (postId) => {
    try {
      if (!editPostTitle.trim() || !editPostContent.trim()) {
        Alert.alert('Error', 'Post title and content cannot be empty.');
        return;
      }

      await updateDoc(doc(db, 'communities', id, 'posts', postId), {
        title: editPostTitle,
        content: editPostContent,
        editedAt: serverTimestamp()
      });

      setEditingPost(null);
      setEditPostTitle('');
      setEditPostContent('');
      setShowCreatePostModal(false); // Add this line to close the modal
      Alert.alert('Success', 'Post updated successfully!');
      fetchCommunityData();
    } catch (error) {
      console.error('Error updating post:', error);
      Alert.alert('Error', 'Failed to update post.');
    }
  };

  const handleLikePost = async (postId, currentLikes, hasLiked) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to like posts');
        return;
      }

      const postRef = doc(db, 'communities', id, 'posts', postId);
      const likeRef = doc(db, 'communities', id, 'posts', postId, 'likes', user.uid);

      if (hasLiked) {
        await deleteDoc(likeRef);
        await updateDoc(postRef, {
          likes: increment(-1)
        });
      } else {
        await setDoc(likeRef, {
          userId: user.uid,
          createdAt: serverTimestamp()
        });
        await updateDoc(postRef, {
          likes: increment(1)
        });
      }

      fetchCommunityData();
    } catch (error) {
      console.error('Error toggling like:', error);
      Alert.alert('Error', 'Failed to update like status');
    }
  };

  const formatPostDate = (timestamp) => {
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
    } else if (diffInSeconds < 604800) {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}d ago`;
    } else {
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await deleteDoc(doc(db, 'communities', id, 'posts', postId));
      Alert.alert('Success', 'Post deleted successfully');
      fetchCommunityData(); // Refresh posts
    } catch (error) {
      console.error('Error deleting post:', error);
      Alert.alert('Error', 'Failed to delete post');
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

  const handleLeaveCommunity = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to leave the community');
        return;
      }

      Alert.alert(
        'Leave Community',
        'Are you sure you want to leave this community?',
        [
          {
            text: 'Cancel',
            style: 'cancel'
          },
          {
            text: 'Leave',
            style: 'destructive',
            onPress: async () => {
              try {
                // Delete membership document
                if (membershipId) {
                  await deleteDoc(doc(db, 'memberships', membershipId));
                }

                // Update community member count
                const communityRef = doc(db, 'communities', id);
                await updateDoc(communityRef, {
                  memberCount: increment(-1)
                });

                // Update local state
                setIsMember(false);
                setMembershipId(null);

                // Show success message and navigate back
                Alert.alert(
                  'Success',
                  'You have left the community',
                  [
                    {
                      text: 'OK',
                      onPress: () => router.back()
                    }
                  ]
                );
              } catch (error) {
                console.error('Error leaving community:', error);
                Alert.alert('Error', 'Failed to leave community. Please try again.');
              }
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error leaving community:', error);
      Alert.alert('Error', 'Failed to leave community');
    }
  };

  const handleJoinCommunity = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to join communities');
        return;
      }

      // Add membership document
      const membershipRef = collection(db, 'memberships');
      const newMembershipDoc = await addDoc(membershipRef, {
        userId: user.uid,
        communityId: id,
        status: 'member',
        createdAt: new Date().toISOString()
      });

      // Update community member count
      const communityRef = doc(db, 'communities', id);
      await updateDoc(communityRef, {
        memberCount: increment(1)
      });

      // Update local state
      setIsMember(true);
      setMembershipId(newMembershipDoc.id);
      
      // Show success message
      Alert.alert('Success', 'You have joined the community!');
      
      // Refresh community data to update member count
      fetchCommunityData();
    } catch (error) {
      console.error('Error joining community:', error);
      Alert.alert('Error', 'Failed to join community. Please try again.');
    }
  };

  const fetchCommunityMembers = async () => {
    try {
      const membershipsRef = collection(db, 'memberships');
      const q = query(
        membershipsRef,
        where('communityId', '==', id),
        where('status', '==', 'member')
      );
      
      const membershipsSnapshot = await getDocs(q);
      const members = [];
      const roles = {};
      
      for (const memberDoc of membershipsSnapshot.docs) {
        const memberData = memberDoc.data();
        const userDoc = await getDoc(doc(db, 'users', memberData.userId));
        if (userDoc.exists()) {
          const userData = userDoc.data();
          members.push({
            id: memberData.userId,
            username: userData.username,
            displayName: userData.displayName,
            photoURL: userData.photoURL,
            roles: memberData.roles || []
          });
          roles[memberData.userId] = memberData.roles || [];
        }
      }
      
      setCommunityMembers(members);
      setUserRoles(roles);
    } catch (error) {
      console.error('Error fetching members:', error);
    }
  };

  const handleUpdateRole = async (userId, role, isAdding) => {
    try {
      const membershipsRef = collection(db, 'memberships');
      const q = query(
        membershipsRef,
        where('communityId', '==', id),
        where('userId', '==', userId)
      );
      
      const membershipSnapshot = await getDocs(q);
      if (!membershipSnapshot.empty) {
        const membershipDoc = membershipSnapshot.docs[0];
        await updateDoc(membershipDoc.ref, {
          roles: isAdding ? arrayUnion(role) : arrayRemove(role)
        });
        
        // Update local state
        fetchCommunityMembers();
        Alert.alert('Success', `Role ${isAdding ? 'added' : 'removed'} successfully`);
      }
    } catch (error) {
      console.error('Error updating role:', error);
      Alert.alert('Error', 'Failed to update role');
    }
  };

  const handleJoinRequest = async (requestId, userId, accept) => {
    try {
      const batch = writeBatch(db);
      
      // Update notification status
      const notificationRef = doc(db, 'notifications', requestId);
      batch.update(notificationRef, {
        status: accept ? 'accepted' : 'rejected'
      });

      // Find the membership document
      const membershipQuery = query(
        collection(db, 'memberships'),
        where('userId', '==', userId),
        where('communityId', '==', id)
      );
      const membershipSnapshot = await getDocs(membershipQuery);

      if (accept) {
        if (!membershipSnapshot.empty) {
          // Update existing membership document
          const membershipRef = membershipSnapshot.docs[0].ref;
          batch.update(membershipRef, {
            status: 'member',
            updatedAt: serverTimestamp()
          });

          // Update community member count
          const communityRef = doc(db, 'communities', id);
          batch.update(communityRef, {
            memberCount: increment(1),
            members: arrayUnion(userId)
          });
        } else {
          // Create new membership document if it doesn't exist
          const membershipRef = doc(collection(db, 'memberships'));
          batch.set(membershipRef, {
            userId: userId,
            communityId: id,
            status: 'member',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });

          // Update community member count
          const communityRef = doc(db, 'communities', id);
          batch.update(communityRef, {
            memberCount: increment(1),
            members: arrayUnion(userId)
          });
        }
      } else {
        // If rejected, delete the membership document
        if (!membershipSnapshot.empty) {
          const membershipRef = membershipSnapshot.docs[0].ref;
          batch.delete(membershipRef);
        }
      }

      await batch.commit();

      if (accept) {
        // Update local state to reflect the changes
        setIsMember(true);
        fetchCommunityData(); // Refresh community data to update member count
      }
      
      Alert.alert(
        'Success',
        `Request ${accept ? 'accepted' : 'rejected'} successfully`
      );
    } catch (error) {
      console.error('Error handling join request:', error);
      Alert.alert('Error', 'Failed to process join request');
    }
  };

  if (!community) {
    return (
      <ThemedView style={styles.loadingContainer}>
        <ThemedText>Loading community...</ThemedText>
      </ThemedView>
    );
  }

  const renderPostHeader = (post) => (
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
          <View style={styles.authorNameContainer}>
            <ThemedText style={styles.postAuthor}>
              {post.authorName}
            </ThemedText>
            {post.authorId === community.createdBy ? (
              <View style={[styles.roleTag, styles.ownerTag]}>
                <ThemedText style={styles.roleText}>Owner</ThemedText>
              </View>
            ) : userRoles[post.authorId]?.includes('moderator') && (
              <View style={[styles.roleTag, styles.modTag]}>
                <ThemedText style={[styles.roleText, styles.modText]}>Mod</ThemedText>
              </View>
            )}
          </View>
          <ThemedText style={styles.postTime}>
            {formatPostDate(post.createdAt)}
            {post.editedAt && ' • edited'}
          </ThemedText>
        </View>
      </View>
      {(post.authorId === auth.currentUser?.uid || 
        isCreator || 
        userRoles[auth.currentUser?.uid]?.includes('moderator')) && (
        <TouchableOpacity 
          style={styles.postMenuButton}
          onPress={() => {
            const options = [];
            
            if (post.authorId === auth.currentUser?.uid) {
              options.push({
                text: 'Edit Post',
                onPress: () => {
                  setEditingPost(post.id);
                  setEditPostTitle(post.title);
                  setEditPostContent(post.content);
                  setShowCreatePostModal(true);
                }
              });
            }
            
            if (post.authorId === auth.currentUser?.uid || 
                isCreator || 
                userRoles[auth.currentUser?.uid]?.includes('moderator')) {
              options.push({
                text: 'Delete Post',
                style: 'destructive',
                onPress: () => handleDeletePost(post.id)
              });
            }
            
            options.push({ text: 'Cancel', style: 'cancel' });
            
            Alert.alert(
              'Post Options',
              'What would you like to do?',
              options
            );
          }}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color="#666" />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderRoleModal = () => (
    <Modal
      visible={showRoleModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowRoleModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <ThemedText style={styles.modalTitle}>Manage Roles</ThemedText>
            <TouchableOpacity 
              onPress={() => setShowRoleModal(false)}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.membersList}>
            {communityMembers.map(member => (
              <View key={member.id} style={styles.memberItem}>
                <View style={styles.memberInfo}>
                  {member.photoURL ? (
                    <Image 
                      source={{ uri: member.photoURL }} 
                      style={styles.memberPhoto} 
                    />
                  ) : (
                    <View style={styles.memberPhotoPlaceholder}>
                      <Ionicons name="person" size={16} color="#666" />
                    </View>
                  )}
                  <View>
                    <ThemedText style={styles.memberName}>
                      {member.displayName || member.username}
                    </ThemedText>
                    <View style={styles.memberRoles}>
                      {member.id === community.createdBy && (
                        <View style={[styles.roleTag, styles.ownerTag]}>
                          <ThemedText style={styles.roleText}>Owner</ThemedText>
                        </View>
                      )}
                      {member.roles?.includes('moderator') && (
                        <View style={[styles.roleTag, styles.modTag]}>
                          <ThemedText style={[styles.roleText, styles.modText]}>
                            Mod
                          </ThemedText>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
                {member.id !== community.createdBy && (
                  <TouchableOpacity
                    style={styles.roleButton}
                    onPress={() => {
                      const isMod = member.roles?.includes('moderator');
                      handleUpdateRole(member.id, 'moderator', !isMod);
                    }}
                  >
                    <ThemedText style={styles.roleButtonText}>
                      {member.roles?.includes('moderator') ? 'Remove Mod' : 'Make Mod'}
                    </ThemedText>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderRequestsModal = () => (
    <Modal
      visible={showRequestsModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowRequestsModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <ThemedText style={styles.modalTitle}>Join Requests</ThemedText>
            <TouchableOpacity 
              onPress={() => setShowRequestsModal(false)}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.membersList}>
            {joinRequests.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="people-outline" size={40} color="#666" />
                <ThemedText style={styles.emptyStateText}>
                  No pending join requests
                </ThemedText>
              </View>
            ) : (
              joinRequests.map(request => (
                <View key={request.id} style={styles.memberItem}>
                  <View style={styles.memberInfo}>
                    {request.user.photoURL ? (
                      <Image 
                        source={{ uri: request.user.photoURL }} 
                        style={styles.memberPhoto} 
                      />
                    ) : (
                      <View style={styles.memberPhotoPlaceholder}>
                        <Ionicons name="person" size={16} color="#666" />
                      </View>
                    )}
                    <ThemedText style={styles.memberName}>
                      {request.user.displayName}
                    </ThemedText>
                  </View>
                  <View style={styles.requestActions}>
                    <TouchableOpacity
                      style={[styles.requestAction, styles.acceptButton]}
                      onPress={() => handleJoinRequest(request.id, request.user.id, true)}
                    >
                      <Ionicons name="checkmark" size={20} color="#4CAF50" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.requestAction, styles.rejectButton]}
                      onPress={() => handleJoinRequest(request.id, request.user.id, false)}
                    >
                      <Ionicons name="close" size={20} color="#FF3B30" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderHeaderRight = () => (
    <View style={styles.headerButtons}>
      {isCreator && (
        <>
          <TouchableOpacity 
            onPress={() => setShowRequestsModal(true)}
            style={styles.headerButton}
          >
            <View>
              <Ionicons name="people-circle-outline" size={24} color="#007AFF" />
              {joinRequests.length > 0 && (
                <View style={styles.requestBadge}>
                  <ThemedText style={styles.requestBadgeText}>
                    {joinRequests.length}
                  </ThemedText>
                </View>
              )}
            </View>
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => setShowRoleModal(true)}
            style={styles.headerButton}
          >
            <Ionicons name="people" size={24} color="#007AFF" />
          </TouchableOpacity>
          <TouchableOpacity 
            onPress={() => router.push(`/community/${id}/settings`)}
            style={styles.headerButton}
          >
            <Ionicons name="settings-outline" size={24} color="#007AFF" />
          </TouchableOpacity>
        </>
      )}
      {isMember && !isCreator ? (
        <TouchableOpacity 
          onPress={handleLeaveCommunity}
          style={styles.headerButton}
        >
          <Ionicons name="exit-outline" size={24} color="#FF3B30" />
        </TouchableOpacity>
      ) : !isCreator && (
        <TouchableOpacity 
          onPress={handleJoinCommunity}
          style={styles.joinButton}
        >
          <Ionicons name="enter-outline" size={20} color="#fff" />
          <ThemedText style={styles.joinButtonText}>Join</ThemedText>
        </TouchableOpacity>
      )}
    </View>
  );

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
          headerRight: renderHeaderRight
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
                {renderPostHeader(post)}
                <ThemedText style={styles.postTitle}>{post.title}</ThemedText>
                <ThemedText style={styles.postContent}>{post.content}</ThemedText>
                <View style={styles.postActions}>
                  <TouchableOpacity 
                    style={styles.postAction}
                    onPress={() => handleLikePost(post.id, post.likes, post.hasLiked)}
                  >
                    <Ionicons 
                      name={post.hasLiked ? "heart" : "heart-outline"} 
                      size={20} 
                      color={post.hasLiked ? "#FF3B30" : "#666"} 
                    />
                    <ThemedText style={[
                      styles.postActionText,
                      post.hasLiked && styles.postActionTextActive
                    ]}>
                      {post.likes || 0}
                    </ThemedText>
                  </TouchableOpacity>
                  <TouchableOpacity 
                    style={styles.postAction}
                    onPress={() => router.push(`/community/${id}/post/${post.id}`)}
                  >
                    <Ionicons name="chatbubble-outline" size={20} color="#666" />
                    <ThemedText style={styles.postActionText}>
                      {post.commentCount || 0}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Create/Edit Post Modal */}
      <Modal
        visible={showCreatePostModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowCreatePostModal(false);
          setEditingPost(null);
          setEditPostTitle('');
          setEditPostContent('');
        }}
      >
        <KeyboardAvoidingView 
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <ThemedText style={styles.modalTitle}>
                {editingPost ? 'Edit Post' : 'Create Post'}
              </ThemedText>
              <TouchableOpacity 
                onPress={() => {
                  setShowCreatePostModal(false);
                  setEditingPost(null);
                  setEditPostTitle('');
                  setEditPostContent('');
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.titleInput}
              placeholder="Post title"
              placeholderTextColor="#999"
              value={editingPost ? editPostTitle : postTitle}
              onChangeText={editingPost ? setEditPostTitle : setPostTitle}
            />

            <TextInput
              style={styles.contentInput}
              placeholder="What's on your mind?"
              placeholderTextColor="#999"
              multiline
              textAlignVertical="top"
              value={editingPost ? editPostContent : postContent}
              onChangeText={editingPost ? setEditPostContent : setPostContent}
            />

            <TouchableOpacity
              style={[
                styles.submitButton,
                (!editingPost && !postTitle.trim()) || 
                (editingPost && !editPostTitle.trim()) && 
                styles.submitButtonDisabled
              ]}
              onPress={() => editingPost ? handleEditPost(editingPost) : handleCreatePost()}
              disabled={(!editingPost && !postTitle.trim()) || (editingPost && !editPostTitle.trim())}
            >
              <ThemedText style={styles.submitButtonText}>
                {editingPost ? 'Save Changes' : 'Post'}
              </ThemedText>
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
      {renderRequestsModal()}
      {renderRoleModal()}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  postAuthor: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  postTime: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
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
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    gap: 4,
  },
  joinButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  authorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  authorPhoto: {
    width: 32,
    height: 32,
    borderRadius: 16,
    marginRight: 8,
  },
  authorPhotoPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  postMenuButton: {
    padding: 4,
  },
  authorNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  roleTag: {
    backgroundColor: '#007AFF20',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
  },
  roleText: {
    fontSize: 12,
    color: '#007AFF',
    fontWeight: '600',
  },
  postActionTextActive: {
    color: '#FF3B30',
  },
  ownerTag: {
    backgroundColor: '#007AFF20',
  },
  modTag: {
    backgroundColor: '#34C75920',
  },
  modText: {
    color: '#34C759',
  },
  membersList: {
    maxHeight: '80%',
  },
  memberItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  memberInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  memberPhoto: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  memberPhotoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  memberName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  memberRoles: {
    flexDirection: 'row',
    gap: 8,
  },
  roleButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#007AFF20',
  },
  roleButtonText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
  },
  requestBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  requestBadgeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  requestActions: {
    flexDirection: 'row',
    gap: 8,
  },
  requestAction: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: '#E8F5E9',
  },
  rejectButton: {
    backgroundColor: '#FFEBEE',
  },
});

export default CommunityPage; 