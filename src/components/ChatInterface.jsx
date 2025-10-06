import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import ThemedView from './ThemedView';
import ThemedText from './ThemedText';
import { useTheme } from '../contexts/ThemeContext';

const ChatInterface = ({ 
  messages, 
  onSendMessage, 
  isLoading = false, 
  placeholder = "Type a message...",
  currentUserId 
}) => {
  const [messageText, setMessageText] = useState('');
  const flatListRef = useRef(null);
  const { themePreference } = useTheme();
  const isDark = themePreference === 'dark';

  const bgColor = isDark ? '#000' : '#E0F2FE';
  const textColor = isDark ? '#fff' : '#1a1a1a';
  const mutedText = isDark ? '#aaa' : '#6B7280';
  const inputBg = isDark ? '#1a1a1a' : '#FFFFFF';
  const ownMessageBg = '#007AFF';
  const otherMessageBg = isDark ? '#2a2a2a' : '#F0F0F0';

  useEffect(() => {
    // Auto-scroll to bottom when new messages arrive
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  const handleSend = async () => {
    if (!messageText.trim()) return;

    const message = messageText.trim();
    setMessageText('');
    
    if (onSendMessage) {
      await onSendMessage(message);
    }
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    return format(date, 'h:mm a');
  };

  const renderMessage = ({ item, index }) => {
    const isOwnMessage = item.userId === currentUserId;
    const showSender = index === 0 || 
      messages[index - 1].userId !== item.userId;

    return (
      <View style={[
        styles.messageContainer,
        isOwnMessage ? styles.ownMessageContainer : styles.otherMessageContainer
      ]}>
        {!isOwnMessage && showSender && (
          <ThemedText style={[styles.messageSender, { color: mutedText }]}>
            {item.userName || 'Unknown'}
          </ThemedText>
        )}
        <View style={[
          styles.messageContent,
          isOwnMessage ? [styles.ownMessageContent, { backgroundColor: ownMessageBg }] : [styles.otherMessageContent, { backgroundColor: otherMessageBg }],
          !showSender && !isOwnMessage && styles.consecutiveMessage
        ]}>
          <ThemedText style={[
            styles.messageText,
            isOwnMessage ? styles.ownMessageText : [styles.otherMessageText, { color: textColor }]
          ]}>
            {item.text}
          </ThemedText>
          {item.createdAt && (
            <ThemedText style={[
              styles.messageTime,
              isOwnMessage ? styles.ownMessageTime : [styles.otherMessageTime, { color: mutedText }]
            ]}>
              {formatTime(item.createdAt)}
            </ThemedText>
          )}
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#007AFF" />
          <ThemedText style={[styles.loadingText, { color: mutedText }]}>
            Loading messages...
          </ThemedText>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { backgroundColor: bgColor }]}>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={renderMessage}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.chatContainer}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => flatListRef.current?.scrollToEnd({ animated: true })}
        showsVerticalScrollIndicator={false}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={[styles.inputContainer, { backgroundColor: bgColor }]}>
          <TextInput
            style={[styles.input, { backgroundColor: inputBg, color: textColor }]}
            value={messageText}
            onChangeText={setMessageText}
            placeholder={placeholder}
            placeholderTextColor={mutedText}
            multiline
            maxHeight={100}
          />
          <TouchableOpacity 
            style={[
              styles.sendButton,
              !messageText.trim() && styles.sendButtonDisabled
            ]}
            onPress={handleSend}
            disabled={!messageText.trim()}
          >
            <Ionicons 
              name="send" 
              size={20} 
              color={messageText.trim() ? "#FFFFFF" : mutedText} 
            />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
  },
  chatContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  messageContainer: {
    marginBottom: 12,
  },
  ownMessageContainer: {
    alignItems: 'flex-end',
  },
  otherMessageContainer: {
    alignItems: 'flex-start',
  },
  messageSender: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
    marginLeft: 12,
  },
  messageContent: {
    maxWidth: '80%',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  ownMessageContent: {
    borderBottomRightRadius: 4,
  },
  otherMessageContent: {
    borderBottomLeftRadius: 4,
  },
  consecutiveMessage: {
    marginTop: -8,
  },
  messageText: {
    fontSize: 16,
    lineHeight: 20,
  },
  ownMessageText: {
    color: '#FFFFFF',
  },
  otherMessageText: {
    // Color set dynamically
  },
  messageTime: {
    fontSize: 11,
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  ownMessageTime: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  otherMessageTime: {
    // Color set dynamically
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 16,
    paddingTop: 8,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    maxHeight: 100,
    minHeight: 44,
    textAlignVertical: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  sendButtonDisabled: {
    backgroundColor: '#E5E7EB',
    shadowOpacity: 0,
    elevation: 0,
  },
});

export default ChatInterface;
