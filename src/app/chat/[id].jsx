import { useLocalSearchParams, Stack } from "expo-router";
import { useEffect, useState, useRef } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  addDoc,
  serverTimestamp,
  setDoc,
  getDoc,
} from "firebase/firestore";
import { auth, db } from "../../utils/firebaseConfig";
import {
  View,
  TextInput,
  FlatList,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
} from "react-native";
import { format } from "date-fns";

// Show timestamp if more than 15 minutes passed between messages
const shouldShowTimestamp = (prev, curr) => {
  if (!prev) return true;
  const prevTime = prev.timestamp?.seconds * 1000;
  const currTime = curr.timestamp?.seconds * 1000;
  return currTime - prevTime > 15 * 60 * 1000;
};

// Format the timestamp as Instagram-style label
const formatTimestampLabel = (timestamp) => {
  if (!timestamp?.seconds) return "";
  const date = new Date(timestamp.seconds * 1000);
  const now = new Date();

  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) return `Today at ${format(date, "h:mm a")}`;
  if (isYesterday) return `Yesterday at ${format(date, "h:mm a")}`;
  return format(date, "d MMMM yyyy 'at' h:mm a");
};

export default function ChatScreen() {
  const { id: receiverId, name, profilePic } = useLocalSearchParams();
  const currentUser = auth.currentUser;
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const flatListRef = useRef(null);

  const chatId =
    currentUser?.uid > receiverId
      ? `${currentUser.uid}_${receiverId}`
      : `${receiverId}_${currentUser?.uid}`;

  useEffect(() => {
    if (!chatId) return;
    const messagesRef = collection(db, "chats", chatId, "messages");
    const q = query(messagesRef, orderBy("timestamp"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setMessages(snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() })));
    });

    return () => unsubscribe();
  }, [chatId]);

  const sendMessage = async () => {
    if (input.trim() === "") return;

    try {
      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: input,
        senderId: currentUser.uid,
        receiverId,
        timestamp: serverTimestamp(),
      });

      // Fetch full profile from Firestore
      const userDoc = await getDoc(doc(db, "users", currentUser.uid));
      const currentProfile = userDoc.exists() ? userDoc.data() : {};

      const cleanProfilePic = (pic) => {
        if (!pic) return "";
        return typeof pic === "string" ? pic : pic?.uri || "";
      };

      await setDoc(
        doc(db, "messages", chatId),
        {
          lastMessage: input,
          timestamp: serverTimestamp(),
          participants: [currentUser.uid, receiverId],
          userPreviews: {
            [currentUser.uid]: {
              id: currentUser.uid,
              name:
                currentProfile.displayName ||
                currentUser.displayName ||
                currentUser.email ||
                "Unknown",
              profilePic:
                currentProfile.profilePhoto || cleanProfilePic(currentUser.photoURL),
            },
            [receiverId]: {
              id: receiverId,
              name,
              profilePic: cleanProfilePic(profilePic),
            },
          },
        },
        { merge: true }
      );

      setInput("");
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const renderItem = ({ item, index }) => {
    const isSent = item.senderId === currentUser?.uid;
    const prevMsg = index > 0 ? messages[index - 1] : null;
    const showTime = shouldShowTimestamp(prevMsg, item);

    return (
      <>
        {showTime && (
          <Text style={styles.timestampDivider}>
            {formatTimestampLabel(item.timestamp)}
          </Text>
        )}
        <View
          style={[
            styles.messageContainer,
            isSent ? styles.sent : styles.received,
          ]}
        >
          <View
            style={[
              styles.messageBubble,
              isSent ? styles.sentBubble : styles.receivedBubble,
            ]}
          >
            <Text style={styles.messageText}>{item.text}</Text>
          </View>
        </View>
      </>
    );
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `Chat with ${name || "User"}`,
          headerBackTitle: "Back",
        }}
      />
      <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={{ flex: 1 }}
          keyboardVerticalOffset={90}
        >
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: true })
            }
          />

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Type your message"
              placeholderTextColor="#999"
              returnKeyType="send"
              onSubmitEditing={sendMessage}
              blurOnSubmit={true}
              multiline={false}
            />
            <TouchableOpacity onPress={sendMessage} style={styles.sendButton}>
              <Text style={styles.sendText}>Send</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  messageList: {
    padding: 10,
  },
  messageContainer: {
    marginBottom: 10,
    maxWidth: "75%",
  },
  sent: {
    alignSelf: "flex-end",
    alignItems: "flex-end",
  },
  received: {
    alignSelf: "flex-start",
    alignItems: "flex-start",
  },
  messageBubble: {
    padding: 10,
    borderRadius: 10,
  },
  sentBubble: {
    backgroundColor: "#DCF8C6",
  },
  receivedBubble: {
    backgroundColor: "#E5E5EA",
  },
  messageText: {
    fontSize: 16,
  },
  timestampDivider: {
    alignSelf: "center",
    fontSize: 12,
    color: "#888",
    marginVertical: 10,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderColor: "#ccc",
    backgroundColor: "#fff",
  },
  input: {
    flex: 1,
    backgroundColor: "#f1f1f1",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 10,
    fontSize: 16,
    marginRight: 10,
  },
  sendButton: {
    backgroundColor: "#007AFF",
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
  },
  sendText: {
    color: "white",
    fontWeight: "bold",
  },
});