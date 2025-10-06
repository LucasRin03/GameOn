import { useLocalSearchParams, Stack } from "expo-router";
import { useEffect, useState } from "react";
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
import ChatInterface from "../../components/ChatInterface";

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
  const [isLoading, setIsLoading] = useState(true);

  const chatId =
    currentUser?.uid > receiverId
      ? `${currentUser.uid}_${receiverId}`
      : `${receiverId}_${currentUser?.uid}`;

  useEffect(() => {
    if (!chatId) return;
    const messagesRef = collection(db, "chats", chatId, "messages");
    const q = query(messagesRef, orderBy("timestamp"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messageList = snapshot.docs.map((doc) => ({ 
        id: doc.id, 
        ...doc.data(),
        userId: doc.data().senderId, // Map senderId to userId for ChatInterface
        userName: doc.data().senderId === currentUser?.uid ? 'You' : name || 'Unknown',
        createdAt: doc.data().timestamp
      }));
      setMessages(messageList);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [chatId]);

  const handleSendMessage = async (messageText) => {
    if (!messageText.trim()) return;

    try {
      await addDoc(collection(db, "chats", chatId, "messages"), {
        text: messageText,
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
          lastMessage: messageText,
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

    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: `Chat with ${name || "User"}`,
          headerBackTitle: "Back",
        }}
      />
      <ChatInterface
        messages={messages}
        onSendMessage={handleSendMessage}
        isLoading={isLoading}
        placeholder="Type your message..."
        currentUserId={currentUser?.uid}
      />
    </>
  );
}