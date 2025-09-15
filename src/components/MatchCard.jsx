import React from "react";
import { View, Text, StyleSheet, TouchableOpacity, Alert } from "react-native";
import ThemedView from "./ThemedView";
import ThemedText from "./ThemedText";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { db, auth } from "../utils/firebaseConfig";
import { doc, updateDoc, arrayUnion, getDoc, addDoc, collection, query, where, getDocs } from "firebase/firestore";

const MatchCard = ({ match, isAvailable = false, isMyMatch = false, onMatchUpdate }) => {
  if (!match) return null;

  const {
    location,
    startTime,
    endTime,
    creatorName,
    playersNeeded,
    equipment = {},
    equipmentNotes = "",
    participants = [],
    skillLevel,
    matchType,
    status = 'open',
  } = match;

  const formattedStart = (() => {
    try {
      return startTime ? new Date(startTime).toLocaleString("en-US", {
        weekday: "short",
        day: "numeric", 
        month: "short",
        hour: "numeric",
        minute: "numeric",
        hour12: true,
      }) : 'Time not set';
    } catch (error) {
      console.error('Error formatting start time:', error, 'startTime:', startTime);
      return 'Invalid time';
    }
  })();

  const formattedEnd = (() => {
    try {
      return endTime ? new Date(endTime).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "numeric", 
        hour12: true,
      }) : 'End time not set';
    } catch (error) {
      console.error('Error formatting end time:', error, 'endTime:', endTime);
      return 'Invalid end time';
    }
  })();

  const capitalizedCreator =
    creatorName?.charAt(0).toUpperCase() + creatorName?.slice(1) || "Unknown";

  const equipmentList = Object.entries(equipment)
    .filter(([_, value]) => value)
    .map(([key]) => key.charAt(0).toUpperCase() + key.slice(1))
    .join(", ");

  const router = useRouter();
  const currentUserId = auth.currentUser?.uid;
  
  const currentParticipants = participants.length;
  const totalNeeded = playersNeeded + 1; // +1 for the creator
  const spotsLeft = playersNeeded;
  const isAlreadyJoined = participants.includes(currentUserId);
  
  const [hasRequestedJoin, setHasRequestedJoin] = React.useState(false);

  React.useEffect(() => {
    checkJoinRequestStatus();
  }, [match.id, currentUserId]);

  const checkJoinRequestStatus = async () => {
    if (!currentUserId || !isAvailable) return;
    
    try {
      const requestsQuery = query(
        collection(db, "joinRequests"),
        where("matchId", "==", match.id),
        where("userId", "==", currentUserId),
        where("status", "==", "pending")
      );
      const requestsSnapshot = await getDocs(requestsQuery);
      setHasRequestedJoin(!requestsSnapshot.empty);
    } catch (error) {
      console.error("Error checking join request status:", error);
    }
  };

  const handleJoinRequest = async () => {
    if (!currentUserId) {
      Alert.alert("Error", "You must be logged in to request to join a match");
      return;
    }

    if (isAlreadyJoined) {
      Alert.alert("Already Joined", "You have already joined this match");
      return;
    }

    if (hasRequestedJoin) {
      Alert.alert("Request Pending", "Your join request is already pending approval");
      return;
    }

    if (spotsLeft <= 0) {
      Alert.alert("Match Full", "This match is already full");
      return;
    }

    // Check if match is in the past
    const matchDateTime = new Date(`${match.matchDate}T${match.startTime}`);
    const now = new Date();
    
    if (matchDateTime <= now) {
      Alert.alert("Match Unavailable", "You cannot join matches that have already started or passed");
      return;
    }

    try {
      // Get current user details
      const userDoc = await getDoc(doc(db, "users", currentUserId));
      const userData = userDoc.exists() ? userDoc.data() : {};

      // Create join request
      await addDoc(collection(db, "joinRequests"), {
        matchId: match.id,
        userId: currentUserId,
        userName: userData.displayName || userData.username || "Unknown User",
        userEmail: userData.email || "",
        status: "pending",
        createdAt: new Date().toISOString(),
        matchTitle: `${match.matchType || 'Singles'} at ${match.location}`,
        matchCreatorId: match.createdBy
      });

      setHasRequestedJoin(true);
      Alert.alert("Request Sent", "Your join request has been sent to the match creator!");
      
      // Call callback to refresh data if provided
      if (onMatchUpdate) {
        onMatchUpdate();
      }
    } catch (error) {
      console.error("Error sending join request:", error);
      Alert.alert("Error", "Failed to send join request. Please try again.");
    }
  };

  const handleEditMatch = () => {
    // Navigate to edit match screen (we'll create this)
    router.push(`/edit-match/${match.id}`);
  };

  const handleViewDetails = () => {
    // Navigate to match details screen (we'll create this)
    router.push(`/match-details/${match.id}`);
  };

  const handleLeaveMatch = async () => {
    Alert.alert(
      "Leave Match",
      "Are you sure you want to leave this match?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Leave", 
          style: "destructive",
          onPress: async () => {
            try {
              console.log('🚪 User leaving match:', {
                matchId: match.id,
                userId: currentUserId,
                currentParticipants: match.participants || [],
                currentStatus: match.status,
                playersNeeded: match.playersNeeded
              });
              
              const matchRef = doc(db, "matches", match.id);
              const updatedParticipants = (match.participants || []).filter(id => id !== currentUserId);
              
              // If match was full and someone leaves, reopen it
              const wasFullBeforeLeaving = match.status === 'full';
              const playersNeeded = match.playersNeeded || 1;
              const totalCapacity = playersNeeded + 1; // +1 for creator
              const shouldReopen = wasFullBeforeLeaving && updatedParticipants.length < totalCapacity;
              
              console.log('🔄 Updating match:', {
                newParticipants: updatedParticipants,
                wasFullBeforeLeaving,
                shouldReopen,
                newStatus: shouldReopen ? 'open' : match.status
              });
              
              await updateDoc(matchRef, {
                participants: updatedParticipants,
                ...(shouldReopen && { status: 'open' }) // Reopen match if it was full
              });

              Alert.alert("Success", "You have left the match");
              
              // Call callback to refresh data if provided (with small delay to ensure DB update)
              if (onMatchUpdate) {
                setTimeout(() => {
                  onMatchUpdate();
                }, 500); // Small delay to ensure database update propagates
              }
            } catch (error) {
              console.error("Error leaving match:", error);
              Alert.alert("Error", "Failed to leave match. Please try again.");
            }
          }
        }
      ]
    );
  };

  return (
    <ThemedView style={styles.card}>
      {/* Header with status */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.matchType}>{matchType || 'Singles'}</Text>
          {skillLevel && <Text style={styles.skillLevel}>{skillLevel === 'intermediate' ? 'Inter' : skillLevel}</Text>}
        </View>
        <View style={[styles.statusBadge, 
          status === 'open' ? styles.statusOpen : 
          status === 'full' ? styles.statusFull : styles.statusClosed
        ]}>
          <Text style={styles.statusText}>
            {status === 'open' ? 'Open' : status === 'full' ? 'Full' : 'Closed'}
          </Text>
        </View>
      </View>

      {/* Host */}
      <View style={styles.row}>
        <Ionicons name="person-outline" size={18} color="#444" />
        <Text style={styles.text}>Host: {capitalizedCreator}</Text>
      </View>

      {/* Location */}
      <View style={styles.row}>
        <Ionicons name="location-outline" size={18} color="#444" />
        <Text style={styles.text}>{location}</Text>
      </View>

      {/* Date & Time */}
      <View style={styles.row}>
        <Ionicons name="calendar-outline" size={18} color="#444" />
        <Text style={styles.text}>
          {formattedStart} – {formattedEnd}
        </Text>
      </View>

      {/* Players Info */}
      <View style={styles.row}>
        <Ionicons name="people-outline" size={18} color="#444" />
        <View style={styles.playersContainer}>
          <Text style={styles.text}>
            {isMyMatch 
              ? `${currentParticipants}/${totalNeeded} players joined`
              : `${spotsLeft} player${spotsLeft !== 1 ? 's' : ''} needed`
            }
          </Text>
          {isMyMatch && currentParticipants > 1 && (
            <Text style={styles.participantsText}>
              {participants.slice(1).length} joined your match
            </Text>
          )}
        </View>
      </View>

      {/* Equipment */}
      {(equipmentList || equipmentNotes) && (
        <View style={styles.row}>
          <Ionicons name="tennisball-outline" size={18} color="#444" />
          <View style={styles.equipmentContainer}>
            {equipmentList && (
              <Text style={styles.text}>Equipment: {equipmentList}</Text>
            )}
            {equipmentNotes && (
              <Text style={styles.equipmentNotes}>{equipmentNotes}</Text>
            )}
          </View>
        </View>
      )}

      {/* Action Button for Available Games */}
      {isAvailable && status === 'open' && (
        <TouchableOpacity 
          style={[
            styles.joinButton,
            (isAlreadyJoined || hasRequestedJoin || spotsLeft <= 0) && styles.joinButtonDisabled
          ]}
          onPress={handleJoinRequest}
          disabled={isAlreadyJoined || hasRequestedJoin || spotsLeft <= 0}
        >
          <Ionicons 
            name={
              isAlreadyJoined ? "checkmark-circle" : 
              hasRequestedJoin ? "time-outline" : 
              "paper-plane-outline"
            } 
            size={20} 
            color="#fff" 
          />
          <Text style={styles.joinButtonText}>
            {isAlreadyJoined ? "Already Joined" : 
             hasRequestedJoin ? "Request Pending" : 
             "Request to Join"}
          </Text>
        </TouchableOpacity>
      )}

      {/* My Match Actions */}
      {isMyMatch && (
        <View style={styles.myMatchActions}>
          {/* Only show Edit button if user is the creator */}
          {match.createdBy === currentUserId ? (
            <>
              <TouchableOpacity style={styles.editButton} onPress={handleEditMatch}>
                <Ionicons name="create-outline" size={18} color="#007AFF" />
                <Text style={styles.editButtonText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.viewButton} onPress={handleViewDetails}>
                <Ionicons name="eye-outline" size={18} color="#007AFF" />
                <Text style={styles.viewButtonText}>Manage</Text>
              </TouchableOpacity>
            </>
          ) : (
            /* Show different options for matches user joined */
            <>
              <TouchableOpacity style={styles.viewButton} onPress={handleViewDetails}>
                <Ionicons name="eye-outline" size={18} color="#007AFF" />
                <Text style={styles.viewButtonText}>View Details</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.leaveButton} onPress={handleLeaveMatch}>
                <Ionicons name="exit-outline" size={18} color="#EF4444" />
                <Text style={styles.leaveButtonText}>Leave</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
    </ThemedView>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  matchType: {
    fontSize: 16,
    fontWeight: "700",
    color: "#333",
    textTransform: "capitalize",
  },
  skillLevel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#666",
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    textTransform: "capitalize",
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusOpen: {
    backgroundColor: "#DEF7EC",
  },
  statusFull: {
    backgroundColor: "#FEF3C7",
  },
  statusClosed: {
    backgroundColor: "#FEE2E2",
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#374151",
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 8,
  },
  text: {
    marginLeft: 8,
    color: "#333",
    fontSize: 14,
    flex: 1,
  },
  playersContainer: {
    flex: 1,
    marginLeft: 8,
  },
  participantsText: {
    color: "#007AFF",
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  equipmentContainer: {
    flex: 1,
    marginLeft: 8,
  },
  equipmentNotes: {
    color: "#333",
    fontSize: 14,
    marginTop: 2,
  },
  joinButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#007AFF",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 12,
    gap: 8,
  },
  joinButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  joinButtonDisabled: {
    backgroundColor: "#6B7280",
    opacity: 0.7,
  },
  myMatchActions: {
    flexDirection: "row",
    marginTop: 12,
    gap: 12,
  },
  editButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 122, 255, 0.1)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  editButtonText: {
    color: "#007AFF",
    fontSize: 14,
    fontWeight: "600",
  },
  viewButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 122, 255, 0.1)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  viewButtonText: {
    color: "#007AFF",
    fontSize: 14,
    fontWeight: "600",
  },
  leaveButton: {
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    backgroundColor: "#FEF2F2",
    borderRadius: 8,
    gap: 4,
    flex: 1,
    justifyContent: "center",
  },
  leaveButtonText: {
    color: "#EF4444",
    fontSize: 14,
    fontWeight: "600",
  },
});

export default MatchCard;