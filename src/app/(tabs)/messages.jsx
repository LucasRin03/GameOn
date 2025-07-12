import { useState, useCallback } from 'react'
import { StyleSheet, ScrollView, TouchableOpacity, Alert, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'

import ThemedView from "../../components/ThemedView"
import ThemedText from "../../components/ThemedText"

const Messages = () => {
  const router = useRouter()
  const [hasNewMessages, setHasNewMessages] = useState(false) // Placeholder for notification

  // TODO: Implement actual chat loading and display logic here

  return (
    <ThemedView style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={{ flexGrow: 1, backgroundColor: '#E0F2FE' }}>
        <View style={styles.content}>
          {/* Placeholder for chat list */}
          <View style={styles.messagePreviewCard}>
            <ThemedText style={styles.messageTitle}>No new messages</ThemedText>
            <ThemedText style={styles.messageText}>Start a conversation to see chats here!</ThemedText>
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  )
}

export default Messages

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E0F2FE',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    padding: 24,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  content: {
    padding: 20,
    backgroundColor: 'transparent',
  },
  messagePreviewCard: {
    backgroundColor: '#fff',
    padding: 18,
    borderRadius: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#e3e8ee',
  },
  messageTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#222',
  },
  messageText: {
    color: '#444',
    fontSize: 15,
  },
  linkText: {
    color: '#007AFF',
    textDecorationLine: 'underline',
    fontSize: 15,
    marginTop: 2,
    fontWeight: 'bold',
  },
  notificationBadge: {
    position: 'absolute',
    top: 5,
    right: 30,
    backgroundColor: 'red',
    borderRadius: 5,
    width: 10,
    height: 10,
  },
}); 