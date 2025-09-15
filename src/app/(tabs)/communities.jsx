import { useState, useEffect } from 'react'
import { 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  View, 
  Modal, 
  Image,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  Pressable,  // Add Pressable import
  Platform     // Add Platform import
} from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { collection, addDoc, query, orderBy, getDocs, where, increment, doc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore'
import { db, auth } from '../../utils/firebaseConfig'
import * as ImagePicker from 'expo-image-picker'

import ThemedView from "../../components/ThemedView"
import ThemedText from "../../components/ThemedText"

const Communities = () => {
  const router = useRouter()
  const [communities, setCommunities] = useState([])
  const [filteredCommunities, setFilteredCommunities] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showFilterModal, setShowFilterModal] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTab, setActiveTab] = useState('all') // Add activeTab state
  const [filters, setFilters] = useState({
    sport: 'All Sports',
    location: 'All Locations',
    memberSize: 'Any Size',
    privacy: 'All',
    sortBy: 'Newest'
  })
  // Add new state for tracking join requests
  const [joinRequests, setJoinRequests] = useState({})
  // Add new state for tracking memberships
  const [memberships, setMemberships] = useState({})
  const [selectedSport, setSelectedSport] = useState('All Sports')
  const [showFilters, setShowFilters] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    sport: '',
    description: '',
    location: '',
    isPrivate: false,
    imageUrl: null
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  // List of available sports
  const sportOptions = [
    'All Sports',
    'Tennis',
    'Basketball',
    'Football',
    'Volleyball',
    'Badminton',
    'Table Tennis',
    'Other'
  ]

  // Filter options
  const filterOptions = {
    memberSize: [
      'Any Size',
      '< 10 members',
      '10-50 members',
      '50+ members'
    ],
    privacy: [
      'All',
      'Public Only',
      'Private Only'
    ],
    sortBy: [
      'Newest',
      'Most Members',
      'Alphabetical'
    ]
  }

  // Updated location mapping
  const locationGroups = {
    'East': ['Bedok', 'Tampines', 'Pasir Ris', 'Changi', 'East Coast', 'Paya Lebar'],
    'West': ['Jurong East', 'Jurong West', 'Clementi', 'Bukit Batok', 'Bukit Panjang', 'Choa Chu Kang'],
    'North': ['Woodlands', 'Yishun', 'Sembawang', 'Admiralty', 'Marsiling', 'Khatib'],
    'South': ['Bukit Merah', 'Queenstown', 'Tiong Bahru', 'Alexandra', 'Telok Blangah', 'Harbourfront'],
    'Central': ['Bishan', 'Toa Payoh', 'Ang Mo Kio', 'Newton', 'Novena', 'Thomson']
  }

  // Simplified location options for the filter
  const locationOptions = ['All Locations', 'East', 'West', 'North', 'South', 'Central']

  // Helper function to get region from location
  const getRegionFromLocation = (location) => {
    return Object.entries(locationGroups).find(([region, locations]) => 
      locations.some(loc => location.toLowerCase().includes(loc.toLowerCase()))
    )?.[0]
  }

  // Add new function to fetch user's memberships and requests
  const fetchUserStatus = async () => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      // Fetch memberships
      const membershipRef = collection(db, 'memberships');
      const membershipQuery = query(membershipRef, where('userId', '==', user.uid));
      const membershipSnapshot = await getDocs(membershipQuery);
      
      const membershipData = {};
      membershipSnapshot.forEach((doc) => {
        membershipData[doc.data().communityId] = doc.data().status; // 'member' or 'pending'
      });
      
      setMemberships(membershipData);
    } catch (error) {
      console.error('Error fetching user status:', error);
    }
  };

  // Update useEffect to fetch user status
  useEffect(() => {
    fetchCommunities()
    fetchUserStatus()
  }, [])

  // Fetch communities from Firestore
  const fetchCommunities = async () => {
    try {
      setIsLoading(true)
      const communitiesRef = collection(db, 'communities')
      const q = query(communitiesRef, orderBy('createdAt', 'desc'))
      const querySnapshot = await getDocs(q)
      
      const communitiesData = []
      querySnapshot.forEach((doc) => {
        communitiesData.push({ id: doc.id, ...doc.data() })
      })
      
      setCommunities(communitiesData)
    } catch (error) {
      console.error('Error fetching communities:', error)
    } finally {
      setIsLoading(false)
    }
  }

  // Modified filter function to handle My Communities tab
  const filterCommunities = () => {
    let filtered = [...communities]
    
    // First filter by tab
    if (activeTab === 'my') {
      filtered = filtered.filter(community => 
        memberships[community.id] === 'member' || community.createdBy === auth.currentUser?.uid
      )
    }
    
    // Apply search filter
    if (searchQuery.trim()) {
      const searchLower = searchQuery.toLowerCase()
      filtered = filtered.filter(community => 
        community.name?.toLowerCase().includes(searchLower) ||
        community.description?.toLowerCase().includes(searchLower)
      )
    }
    
    // Apply sport filter
    if (filters.sport !== 'All Sports') {
      filtered = filtered.filter(community => community.sport === filters.sport)
    }

    // Apply location filter with region-based matching
    if (filters.location !== 'All Locations') {
      filtered = filtered.filter(community => {
        if (!community.location) return false
        
        // Get the region of the community's location
        const communityRegion = getRegionFromLocation(community.location)
        
        // Match if the selected filter is the same as the community's region
        return communityRegion === filters.location
      })
    }

    // Apply member size filter
    if (filters.memberSize !== 'Any Size') {
      filtered = filtered.filter(community => {
        const memberCount = community.memberCount || 0
        switch (filters.memberSize) {
          case '< 10 members':
            return memberCount < 10
          case '10-50 members':
            return memberCount >= 10 && memberCount <= 50
          case '50+ members':
            return memberCount > 50
          default:
            return true
        }
      })
    }

    // Apply privacy filter
    if (filters.privacy !== 'All') {
      filtered = filtered.filter(community => {
        if (filters.privacy === 'Public Only') return !community.isPrivate
        if (filters.privacy === 'Private Only') return community.isPrivate
        return true
      })
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (filters.sortBy) {
        case 'Most Members':
          return (b.memberCount || 0) - (a.memberCount || 0)
        case 'Alphabetical':
          return a.name.localeCompare(b.name)
        case 'Newest':
        default:
          return new Date(b.createdAt) - new Date(a.createdAt)
      }
    })
    
    setFilteredCommunities(filtered)
  }

  // Update filtered results when search or filters change
  useEffect(() => {
    filterCommunities()
  }, [searchQuery, filters, communities, activeTab]) // Added activeTab to dependency array

  // Handle image picking
  const handleImagePick = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      })

      if (!result.canceled) {
        setFormData(prev => ({ ...prev, imageUrl: result.assets[0].uri }))
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image')
    }
  }

  // Handle form submission
  const handleCreateCommunity = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Please enter a community name')
      return
    }

    try {
      setIsSubmitting(true)
      const user = auth.currentUser
      if (!user) {
        Alert.alert('Error', 'You must be logged in to create a community')
        return
      }

      // TODO: Handle image upload to Firebase Storage
      
      const communityData = {
        ...formData,
        createdBy: user.uid,
        createdAt: new Date().toISOString(),
        memberCount: 1,
        members: [user.uid]
      }

      // Create the community
      const docRef = await addDoc(collection(db, 'communities'), communityData)
      
      // Create membership document for the creator
      await addDoc(collection(db, 'memberships'), {
        userId: user.uid,
        communityId: docRef.id,
        status: 'member',
        createdAt: new Date().toISOString()
      });

      // Update local memberships state
      setMemberships(prev => ({
        ...prev,
        [docRef.id]: 'member'
      }));
      
      Alert.alert(
        'Success',
        'Community created successfully!',
        [{ 
          text: 'OK',
          onPress: () => {
            setShowCreateModal(false)
            setFormData({
              name: '',
              sport: '',
              description: '',
              location: '',
              isPrivate: false,
              imageUrl: null
            })
            fetchCommunities() // Refresh the list
          }
        }]
      )
    } catch (error) {
      console.error('Error creating community:', error)
      Alert.alert('Error', 'Failed to create community')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Add function to handle join/request
  const handleJoinCommunity = async (communityId, isPrivate) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to join communities');
      return;
    }

      const membershipRef = collection(db, 'memberships');
      const status = isPrivate ? 'pending' : 'member';
      
      // Add membership document
      await addDoc(membershipRef, {
        userId: user.uid,
        communityId: communityId,
        status: status,
        createdAt: new Date().toISOString()
      });

      // If private, create notification for admin
      if (isPrivate) {
        const notificationRef = collection(db, 'notifications');
        await addDoc(notificationRef, {
          type: 'join_request',
          communityId: communityId,
          userId: user.uid,
          status: 'pending',
          createdAt: new Date().toISOString()
        });

        Alert.alert(
          'Request Sent',
          'Your request to join has been sent to the community admin.'
        );
      } else {
        // For public communities, update member count
        const communityRef = doc(db, 'communities', communityId);
        await updateDoc(communityRef, {
          memberCount: increment(1)
        });

        Alert.alert(
          'Success',
          'You have successfully joined the community!'
        );
      }

      // Update local state
      setMemberships(prev => ({
        ...prev,
        [communityId]: status
      }));

      // Refresh communities to update member count
      fetchCommunities();
    } catch (error) {
      console.error('Error joining community:', error);
      Alert.alert('Error', 'Failed to join community. Please try again.');
    }
  };

  // Add handleLeaveCommunity function
  const handleLeaveCommunity = async (communityId) => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Error', 'You must be logged in to leave communities');
        return;
      }

      // Find the membership document
      const membershipRef = collection(db, 'memberships');
      const membershipQuery = query(
        membershipRef,
        where('userId', '==', user.uid),
        where('communityId', '==', communityId),
        where('status', '==', 'member')
      );

      const membershipSnapshot = await getDocs(membershipQuery);
      if (!membershipSnapshot.empty) {
        // Delete the membership document
        const membershipDoc = membershipSnapshot.docs[0];
        await deleteDoc(doc(db, 'memberships', membershipDoc.id));

        // Update community member count
        const communityRef = doc(db, 'communities', communityId);
        await updateDoc(communityRef, {
          memberCount: increment(-1)
        });

        // Update local state to remove membership
        setMemberships(prev => {
          const updated = { ...prev };
          delete updated[communityId];
          return updated;
        });

        // Refresh communities to update member count
        fetchCommunities();
      }
    } catch (error) {
      console.error('Error leaving community:', error);
      Alert.alert('Error', 'Failed to leave community. Please try again.');
    }
  };

  // Update the renderCommunityCard function
  const renderCommunityCard = ({ item }) => {
    const isCreator = item.createdBy === auth.currentUser?.uid;
    const membershipStatus = memberships[item.id];

    const handleCardPress = () => {
      if (membershipStatus === 'member' || isCreator) {
        router.push(`/community/${item.id}`);
      }
    };

    const renderJoinButton = (item) => {
      const isCreator = item.createdBy === auth.currentUser?.uid;
      const membershipStatus = memberships[item.id];

      if (isCreator) {
        return null;
      }

      if (membershipStatus === 'member') {
        return (
          <TouchableOpacity 
            style={styles.joinedButton}
            onPress={() => {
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
                    onPress: () => handleLeaveCommunity(item.id)
                  }
                ]
              );
            }}
          >
            <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
            <ThemedText style={styles.joinedButtonText}>Joined</ThemedText>
          </TouchableOpacity>
        );
      }

      if (membershipStatus === 'pending') {
        return (
          <View style={styles.pendingButton}>
            <Ionicons name="time" size={16} color="#FFA000" />
            <ThemedText style={styles.pendingButtonText}>Pending</ThemedText>
          </View>
        );
      }

      return (
        <TouchableOpacity 
          style={[styles.joinButton, styles.joinNowButton]}
          onPress={() => handleJoinCommunity(item.id, item.isPrivate)}
        >
          <Ionicons name="enter-outline" size={16} color="#fff" />
          <ThemedText style={styles.joinNowButtonText}>Join Now</ThemedText>
        </TouchableOpacity>
      );
    };

    return (
      <TouchableOpacity 
        style={[
          styles.communityCard,
          (membershipStatus === 'member' || isCreator) && styles.activeCommunityCard
        ]}
        onPress={handleCardPress}
        activeOpacity={membershipStatus === 'member' || isCreator ? 0.2 : 1}
      >
        <View style={styles.communityHeader}>
          {item.imageUrl ? (
            <Image 
              source={{ uri: item.imageUrl }}
              style={styles.communityImage}
            />
          ) : (
            <View style={[styles.communityImage, styles.placeholderImage]}>
              <Ionicons name="people" size={30} color="#007AFF" />
            </View>
          )}
          <View style={styles.communityInfo}>
            <ThemedText style={styles.communityName}>{item.name}</ThemedText>
            <ThemedText style={styles.communityType}>{item.sport || 'All Sports'}</ThemedText>
          </View>
          {renderJoinButton(item)}
        </View>
        <ThemedText style={styles.communityDescription} numberOfLines={2}>
          {item.description}
        </ThemedText>
        <View style={styles.communityStats}>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={16} color="#666" />
            <ThemedText style={styles.statText}>{item.memberCount || 0} members</ThemedText>
          </View>
          <View style={styles.statItem}>
            <Ionicons name="location-outline" size={16} color="#666" />
            <ThemedText style={styles.statText}>{item.location || 'Various locations'}</ThemedText>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Render empty state
  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="planet-outline" size={80} color="#007AFF" />
      <ThemedText style={styles.emptyStateTitle}>No Communities Found</ThemedText>
      <ThemedText style={styles.emptyStateDescription}>
        Be the first to create a sports community and connect with players in your area!
      </ThemedText>
      <TouchableOpacity 
        style={styles.createButton}
        onPress={() => setShowCreateModal(true)}
      >
        <Ionicons name="add-circle-outline" size={24} color="#fff" />
        <ThemedText style={styles.createButtonText}>Create Community</ThemedText>
      </TouchableOpacity>
    </View>
  )

  // Modified renderFilterOption for locations to show region info
  const renderFilterOption = (title, options, currentValue, onSelect) => {
    if (title === 'Location') {
      return (
        <View style={styles.filterSection}>
          <ThemedText style={styles.filterTitle}>{title}</ThemedText>
          <TouchableOpacity
              style={[
              styles.allLocationsButton,
              currentValue === 'All Locations' && styles.allLocationsButtonActive
              ]}
            onPress={() => onSelect('All Locations')}
            >
            <Ionicons 
              name="location" 
              size={20} 
              color={currentValue === 'All Locations' ? '#fff' : '#007AFF'} 
            />
              <ThemedText style={[
              styles.allLocationsText,
              currentValue === 'All Locations' && styles.allLocationsTextActive
              ]}>
              All Locations
              </ThemedText>
            </TouchableOpacity>

          {Object.entries(locationGroups).map(([region, locations]) => (
            <TouchableOpacity
              key={region}
              style={[
                styles.regionOption,
                currentValue === region && styles.regionOptionActive
              ]}
              onPress={() => onSelect(region)}
            >
              <View>
                <View style={styles.regionHeaderContainer}>
                  <Ionicons 
                    name="location" 
                    size={16} 
                    color={currentValue === region ? '#fff' : '#007AFF'} 
                  />
              <ThemedText style={[
                    styles.regionText,
                    currentValue === region && styles.regionTextActive
              ]}>
                    {region}
              </ThemedText>
                </View>
              <ThemedText style={[
                  styles.regionAreaText,
                  currentValue === region && styles.regionAreaTextActive
              ]}>
                  {locations.slice(0, 3).join(', ')} and more
              </ThemedText>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )
    }
    
    // Return original render for other filter types
    return (
      <View style={styles.filterSection}>
        <ThemedText style={styles.filterTitle}>{title}</ThemedText>
        <View style={styles.filterOptionsContainer}>
          {options.map((option) => (
        <TouchableOpacity
              key={option}
              style={[
                styles.filterOption,
                currentValue === option && styles.filterOptionActive
              ]}
              onPress={() => onSelect(option)}
            >
              <ThemedText style={[
                styles.filterOptionText,
                currentValue === option && styles.filterOptionTextActive
              ]}>
                {option}
              </ThemedText>
        </TouchableOpacity>
          ))}
        </View>
      </View>
    )
  }

  return (
    <ThemedView style={styles.container}>
      <View style={styles.header}>
        {/* Search Input */}
        <View style={styles.searchContainer}>
          <Ionicons name="search-outline" size={20} color="#666" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search communities..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearButton}
            >
              <Ionicons name="close-circle" size={20} color="#666" />
            </TouchableOpacity>
          ) : null}
        </View>
        
        {/* Filter Button */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowFilterModal(true)}
        >
          <View>
            <Ionicons name="filter" size={24} color="#007AFF" />
            {(filters.sport !== 'All Sports' || 
              filters.location !== 'All Locations' || 
              filters.memberSize !== 'Any Size' || 
              filters.privacy !== 'All') && (
              <View style={styles.filterIndicator} />
            )}
          </View>
        </TouchableOpacity>
        
        {/* Create Button */}
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowCreateModal(true)}
        >
          <Ionicons name="add-circle-outline" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {/* Add Tab Switcher */}
      <View style={styles.tabContainer}>
        <View style={styles.tabWrapper}>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'all' && styles.activeTab]}
            onPress={() => setActiveTab('all')}
          >
            <Ionicons 
              name="globe-outline" 
              size={20} 
              color={activeTab === 'all' ? '#007AFF' : '#666'} 
              style={styles.tabIcon}
            />
            <ThemedText style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>
              All Communities
            </ThemedText>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tab, activeTab === 'my' && styles.activeTab]}
            onPress={() => setActiveTab('my')}
          >
            <Ionicons 
              name="people-outline" 
              size={20} 
              color={activeTab === 'my' ? '#007AFF' : '#666'} 
              style={styles.tabIcon}
            />
            <ThemedText style={[styles.tabText, activeTab === 'my' && styles.activeTabText]}>
              My Communities
            </ThemedText>
          </TouchableOpacity>
        </View>
        <View style={styles.tabIndicatorContainer}>
          <View 
            style={[
              styles.tabIndicator, 
              { transform: [{ translateX: activeTab === 'my' ? '100%' : '0%' }] }
            ]} 
          />
        </View>
      </View>

      <FlatList
        data={filteredCommunities}
        renderItem={renderCommunityCard}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={renderEmptyState}
        showsVerticalScrollIndicator={false}
        refreshing={isLoading}
        onRefresh={fetchCommunities}
      />

      {/* Filter Modal */}
            <Modal
        visible={showFilterModal}
              animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFilterModal(false)}
      >
        <Pressable 
          style={styles.modalOverlay}
          onPress={() => setShowFilterModal(false)}
        >
          <Pressable 
            style={styles.filterModalContainer} 
            onPress={e => e.stopPropagation()}
          >
            <View style={styles.filterModalHeader}>
              <ThemedText style={styles.filterModalTitle}>Filters</ThemedText>
              <TouchableOpacity 
                onPress={() => setShowFilterModal(false)}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.filterModalContent}>
              {renderFilterOption('Sport', sportOptions, filters.sport,
                (sport) => setFilters(prev => ({ ...prev, sport })))}
              
              {renderFilterOption('Location', locationOptions, filters.location,
                (location) => setFilters(prev => ({ ...prev, location })))}
              
              {renderFilterOption('Member Size', filterOptions.memberSize, filters.memberSize,
                (memberSize) => setFilters(prev => ({ ...prev, memberSize })))}
              
              {renderFilterOption('Privacy', filterOptions.privacy, filters.privacy,
                (privacy) => setFilters(prev => ({ ...prev, privacy })))}
              
              {renderFilterOption('Sort By', filterOptions.sortBy, filters.sortBy,
                (sortBy) => setFilters(prev => ({ ...prev, sortBy })))}
            </ScrollView>

            <View style={styles.filterModalFooter}>
              <TouchableOpacity
                style={styles.resetButton}
                onPress={() => {
                  // Reset all filters to default values
                  setFilters({
                    sport: 'All Sports',
                    location: 'All Locations',
                    memberSize: 'Any Size',
                    privacy: 'All',
                    sortBy: 'Newest'
                  });
                  // Reset search query as well
                  setSearchQuery('');
                }}
              >
                <ThemedText style={styles.resetButtonText}>Reset All</ThemedText>
                </TouchableOpacity>
              <TouchableOpacity
                style={styles.applyButton}
                onPress={() => setShowFilterModal(false)}
              >
                <ThemedText style={styles.applyButtonText}>Apply Filters</ThemedText>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
            </Modal>

      {/* Create Community Modal */}
      <Modal
        visible={showCreateModal}
        animationType="slide"
        transparent={true}  // Make modal transparent for overlay
        onRequestClose={() => setShowCreateModal(false)}
      >
        <Pressable 
          style={styles.modalOverlay} 
          onPress={() => setShowCreateModal(false)}
        >
          <Pressable style={styles.modalContainer} onPress={e => e.stopPropagation()}>
            <ThemedView style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <ThemedText style={styles.modalTitle}>Create Community</ThemedText>
          <TouchableOpacity 
                  onPress={() => setShowCreateModal(false)}
            style={styles.closeButton}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
                  <Ionicons name="close" size={24} color="#666" />
          </TouchableOpacity>
              </View>
              
              <ScrollView style={styles.formContainer}>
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
                        Add Community Image
                      </ThemedText>
                    </>
                  )}
                </TouchableOpacity>

                {/* Name Input */}
                <View style={styles.inputContainer}>
                  <ThemedText style={styles.inputLabel}>Community Name</ThemedText>
                  <TextInput
                    style={styles.input}
                    value={formData.name}
                    onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
                    placeholder="Enter community name"
                    placeholderTextColor="#999"
                  />
                </View>

                {/* Sport Selection */}
                <View style={styles.inputContainer}>
                  <ThemedText style={styles.inputLabel}>Sport</ThemedText>
                  <View style={styles.sportOptionsContainer}>
                    {sportOptions.map((sport) => (
                      <TouchableOpacity
                        key={sport}
                        style={[
                          styles.sportOption,
                          formData.sport === sport && styles.sportOptionSelected
                        ]}
                        onPress={() => setFormData(prev => ({ ...prev, sport }))}
                      >
                        <ThemedText style={[
                          styles.sportOptionText,
                          formData.sport === sport && styles.sportOptionTextSelected
                        ]}>
                          {sport}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Description Input */}
                <View style={styles.inputContainer}>
                  <ThemedText style={styles.inputLabel}>Description</ThemedText>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    value={formData.description}
                    onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
                    placeholder="Describe your community..."
                    placeholderTextColor="#999"
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                  />
                </View>

                {/* Location Input */}
                <View style={styles.inputContainer}>
                  <ThemedText style={styles.inputLabel}>Location</ThemedText>
                  <TouchableOpacity
                    style={[
                      styles.allLocationsButton,
                      !formData.location && styles.allLocationsButtonActive
                    ]}
                    onPress={() => setFormData(prev => ({ ...prev, location: '' }))}
                  >
                    <Ionicons 
                      name="location" 
                      size={20} 
                      color={!formData.location ? '#fff' : '#007AFF'} 
                    />
                    <ThemedText style={[
                      styles.allLocationsText,
                      !formData.location && styles.allLocationsTextActive
                    ]}>
                      All Locations
                    </ThemedText>
                  </TouchableOpacity>

                  {Object.entries(locationGroups).map(([region, locations]) => (
                    <TouchableOpacity
                      key={region}
                      style={[
                        styles.regionOption,
                        formData.location === region && styles.regionOptionActive
                      ]}
                      onPress={() => setFormData(prev => ({ ...prev, location: region }))}
                    >
                      <View>
                        <View style={styles.regionHeaderContainer}>
                          <Ionicons 
                            name="location" 
                            size={16} 
                            color={formData.location === region ? '#fff' : '#007AFF'} 
                          />
                          <ThemedText style={[
                            styles.regionText,
                            formData.location === region && styles.regionTextActive
                          ]}>
                            {region}
                          </ThemedText>
                        </View>
                        <ThemedText style={[
                          styles.regionAreaText,
                          formData.location === region && styles.regionAreaTextActive
                        ]}>
                          {locations.slice(0, 3).join(', ')} and more
                        </ThemedText>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Privacy Toggle */}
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

                {/* Submit Button */}
                <TouchableOpacity
                  style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
                  onPress={handleCreateCommunity}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <Ionicons name="add-circle-outline" size={24} color="#fff" />
                      <ThemedText style={styles.submitButtonText}>
                        Create Community
                      </ThemedText>
                    </>
                  )}
          </TouchableOpacity>
              </ScrollView>
        </ThemedView>
          </Pressable>
        </Pressable>
      </Modal>
    </ThemedView>
  )
}

export default Communities

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 20,
    gap: 8,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  addButton: {
    padding: 8,
    marginLeft: 'auto',  // This ensures the button stays on the right
  },
  listContent: {
    padding: 16,
    paddingTop: 8,
  },
  communityCard: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  communityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  communityImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  placeholderImage: {
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityInfo: {
    flex: 1,
  },
  communityName: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  communityType: {
    fontSize: 14,
    color: '#666',
  },
  communityDescription: {
    fontSize: 14,
    color: '#444',
    marginBottom: 12,
    lineHeight: 20,
  },
  communityStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: '#666',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    marginTop: 60,
  },
  emptyStateTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 24,
    marginBottom: 12,
  },
  emptyStateDescription: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end', // Makes modal slide up from bottom
  },
  modalContainer: {
    backgroundColor: '#F8FDFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '95%',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.25,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  modalContent: {
    flex: 1,
    backgroundColor: '#F8FDFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  closeButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
  },
  formContainer: {
    padding: 16,
  },
  imagePickerButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F0F9FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 24,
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
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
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
  sportOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sportOption: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F8FDFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 8,
  },
  sportOptionSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  sportOptionText: {
    fontSize: 14,
    color: '#666',
  },
  sportOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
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
  submitButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    marginBottom: 40,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FDFF',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#333',
    paddingVertical: 8,
  },
  clearButton: {
    padding: 4,
  },
  filterButton: {
    padding: 8,
    borderRadius: 8,
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
  },
  filterContainer: {
    maxHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    backgroundColor: '#F8FDFF',
  },
  filterContent: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  filterChip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#F0F9FF',
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  filterChipActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterChipText: {
    fontSize: 14,
    color: '#007AFF',
  },
  filterChipTextActive: {
    color: '#fff',
    fontWeight: '500',
  },
  filterIndicator: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#007AFF',
  },
  filterModalContainer: {
    backgroundColor: '#F8FDFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    height: '80%',
    width: '100%',
    position: 'absolute',
    bottom: 0,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.25,
        shadowRadius: 5,
      },
      android: {
        elevation: 5,
      },
    }),
  },
  filterModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  filterModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  filterModalContent: {
    padding: 16,
  },
  filterSection: {
    marginBottom: 24,
  },
  filterTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    color: '#333',
  },
  filterOptionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterOption: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: '#F8FDFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 8,
  },
  filterOptionActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterOptionText: {
    fontSize: 14,
    color: '#666',
  },
  filterOptionTextActive: {
    color: '#fff',
    fontWeight: '500',
  },
  filterModalFooter: {
    flexDirection: 'row',
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    gap: 12,
  },
  resetButton: {
    flex: 1,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#007AFF',
    alignItems: 'center',
    marginBottom: 12,
  },
  resetButtonText: {
    color: '#007AFF',
    fontSize: 16,
    fontWeight: '600',
  },
  applyButton: {
    flex: 2,
    padding: 14,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    marginBottom: 12,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  allLocationsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#F0F9FF',
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#007AFF',
    gap: 8,
  },
  allLocationsButtonActive: {
    backgroundColor: '#007AFF',
  },
  allLocationsText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  allLocationsTextActive: {
    color: '#fff',
  },
  regionOption: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F8FDFF',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginBottom: 8,
    width: '100%',
  },
  regionOptionActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  regionHeaderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  regionText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  regionTextActive: {
    color: '#fff',
  },
  regionAreaText: {
    fontSize: 13,
    color: '#666',
    marginLeft: 22, // Aligns with text after icon
  },
  regionAreaTextActive: {
    color: 'rgba(255, 255, 255, 0.8)',
  },
  joinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginLeft: 'auto',
    gap: 4,
  },
  joinNowButton: {
    backgroundColor: '#007AFF',
  },
  joinNowButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  requestButton: {
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#007AFF',
  },
  requestButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
  },
  joinedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginLeft: 'auto',
    gap: 4,
    backgroundColor: '#E8F5E9',
  },
  joinedButtonText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: '600',
  },
  pendingButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    marginLeft: 'auto',
    gap: 4,
    backgroundColor: '#FFF3E0',
  },
  pendingButtonText: {
    color: '#FFA000',
    fontSize: 14,
    fontWeight: '600',
  },
  activeCommunityCard: {
    borderColor: '#E0E0E0',
    borderWidth: 1,
  },
  tabContainer: {
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  tabWrapper: {
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    position: 'relative',
  },
  activeTab: {
    backgroundColor: 'transparent',
  },
  tabIcon: {
    marginRight: 6,
  },
  tabText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  tabIndicatorContainer: {
    height: 2,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    position: 'relative',
  },
  tabIndicator: {
    position: 'absolute',
    height: '100%',
    width: '50%',
    backgroundColor: '#007AFF',
    borderRadius: 1,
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
  postMenuButton: {
    padding: 4,
  },
  postCard: {
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  postTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  postContent: {
    fontSize: 14,
    color: '#444',
    marginBottom: 12,
    lineHeight: 20,
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  postAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  postActionText: {
    fontSize: 12,
    color: '#666',
  },
})