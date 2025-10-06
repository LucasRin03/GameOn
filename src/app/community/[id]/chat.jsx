import { useState, useEffect } from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  addDoc, 
  onSnapshot,
  serverTimestamp 
} from 'firebase/firestore';
import { db, auth } from '../../../utils/firebaseConfig';
import ChatInterface from '../../../components/ChatInterface';

const CommunityChat = () => {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Subscribe to messages
    const messagesRef = collection(db, 'communities', id, 'chat');
    const q = query(
      messagesRef,
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messageList = [];
      snapshot.forEach((doc) => {
        messageList.push({ id: doc.id, ...doc.data() });
      });
      setMessages(messageList.reverse());
      setIsLoading(false);
    }, (error) => {
      console.error('Error fetching messages:', error);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [id]);

  const handleSendMessage = async (messageText) => {
    if (!messageText.trim() || !auth.currentUser) return;

    try {
      const messagesRef = collection(db, 'communities', id, 'chat');
      await addDoc(messagesRef, {
        text: messageText.trim(),
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || 'Anonymous',
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  return (
    <>
      <Stack.Screen 
        options={{
          headerTitle: 'Community Chat',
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
      <ChatInterface
        messages={messages}
        onSendMessage={handleSendMessage}
        isLoading={isLoading}
        placeholder="Type a message..."
        currentUserId={auth.currentUser?.uid}
      />
    </>
  );
};

const styles = StyleSheet.create({
  headerButton: {
    padding: 8,
  },
});

export default CommunityChat; 