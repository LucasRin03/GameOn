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

      await setDoc(
        doc(db, "messages", chatId),
        {
          lastMessage: input,
          timestamp: serverTimestamp(),
          participants: [currentUser.uid, receiverId],
          userPreview: {
            id: receiverId,
            name,
            profilePic,
          },
        },
        { merge: true }
      );

      setInput("");
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const renderItem = ({ item }) => (
    <View
      style={[
        styles.message,
        item.senderId === currentUser?.uid ? styles.sent : styles.received,
      ]}
    >
      <Text>{item.text}</Text>
    </View>
  );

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
  messageList: { padding: 10 },
  message: {
    padding: 10,
    borderRadius: 10,
    marginVertical: 5,
    maxWidth: "75%",
  },
  sent: {
    backgroundColor: "#DCF8C6",
    alignSelf: "flex-end",
  },
  received: {
    backgroundColor: "#E5E5EA",
    alignSelf: "flex-start",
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