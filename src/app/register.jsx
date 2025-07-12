import React, { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  Button,
  Alert,
  Pressable,
  Modal,
  View,
  Text,
  FlatList,
  useColorScheme,
} from 'react-native';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../utils/firebaseConfig'; // Import db
import { doc, setDoc } from 'firebase/firestore'; // Import Firestore functions
import ThemedText from '../components/ThemedText';
import ThemedView from '../components/ThemedView';
import Spacer from '../components/Spacer';
import { Link, router } from 'expo-router';
import { collection, query, where, getDocs } from 'firebase/firestore'; // Import Firestore collection, query, where, getDocs

const RegisterScreen = () => {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [skillModalVisible, setSkillModalVisible] = useState(false);

  const validateUsername = (username) => {
    // Check length
    if (username.length < 3 || username.length > 20) {
      return 'Username must be between 3 and 20 characters';
    }
    // Check for valid characters (letters, numbers, underscores, hyphens)
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      return 'Username can only contain letters, numbers, underscores, and hyphens';
    }
    return null;
  };

  const handleRegister = async () => {
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    if (!username.trim()) {
      Alert.alert("Registration Failed", "Username is required!");
      return;
    }

    const usernameError = validateUsername(username);
    if (usernameError) {
      Alert.alert("Registration Failed", usernameError);
      return;
    }

    try {
      // Check if username already exists
      const usersRef = collection(db, 'users');
      const q = query(
        usersRef, 
        where('username', '>=', username.toLowerCase()),
        where('username', '<=', username.toLowerCase() + '\uf8ff')
      );
      const querySnapshot = await getDocs(q);
      
      // Find exact match ignoring case
      const existingUser = querySnapshot.docs.find(
        doc => doc.data().username.toLowerCase() === username.toLowerCase()
      );

      if (existingUser) {
        Alert.alert("Registration Failed", "Username already taken");
        return;
      }

      // Create user with email and password
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      // Create user document in Firestore
      await setDoc(doc(db, 'users', userCredential.user.uid), {
        username: username.toLowerCase(), // Store username in lowercase
        displayName: username, // Store original username for display
        email,
        createdAt: new Date().toISOString(),
        isOnboardingComplete: false
      });

      Alert.alert(
        "Registration Successful", 
        "Please complete your profile to continue.",
        [
          {
            text: "OK",
            onPress: () => router.replace("/onboarding")
          }
        ]
      );
    } catch (error) {
      if (error.code === 'auth/email-already-in-use') {
        Alert.alert("Registration Failed", "This email is already registered");
      } else if (error.code === 'auth/invalid-email') {
        Alert.alert("Registration Failed", "Please enter a valid email address");
      } else if (error.code === 'auth/weak-password') {
        Alert.alert("Registration Failed", "Password should be at least 6 characters");
      } else {
        Alert.alert("Registration Failed", "An error occurred. Please try again.");
      }
    }
  };

  const renderModal = (visible, setVisible, options, setValue, title) => (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContent,
            { backgroundColor: colorScheme === 'dark' ? '#1c1b29' : '#fff' },
          ]}
        >
          <Text
            style={[
              styles.modalTitle,
              { color: colorScheme === 'dark' ? '#fff' : '#000' },
            ]}
          >
            {title}
          </Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => {
                  setValue(item);
                  setVisible(false);
                }}
              >
                <Text
                  style={[
                    styles.modalOption,
                    { color: colorScheme === 'dark' ? '#fff' : '#000' },
                  ]}
                >
                  {item}
                </Text>
              </Pressable>
            )}
          />
        </View>
      </View>
    </Modal>
  );

  const inputBgColor = colorScheme === 'dark' ? '#1c1b29' : '#fff';
  const inputTextColor = colorScheme === 'dark' ? '#fff' : '#000';

  return (
    <ThemedView style={styles.container}>
      <View style={styles.card}>
        <View style={{ alignItems: 'center', marginBottom: 8 }}>
          <ThemedText style={styles.title}>Join Us</ThemedText>
          <View style={styles.titleUnderline} />
        </View>
        <Spacer height={20} />
        <TextInput
          style={styles.input}
          placeholder="Username"
          placeholderTextColor="#888"
          autoCapitalize="none"
          value={username}
          onChangeText={setUsername}
        />
        <Spacer height={10} />
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#888"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
        <Spacer height={10} />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor="#888"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
        <Spacer height={10} />
        <TextInput
          style={styles.input}
          placeholder="Confirm Password"
          placeholderTextColor="#888"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />
        <Spacer height={20} />
        <View style={styles.buttonWrapper}>
          <Button title="Register" onPress={handleRegister} color="#007AFF" />
        </View>
        <Spacer height={10} />
        <ThemedText style={styles.accountText}>
          Already have an account? <Link href="/login" style={styles.linkText}><ThemedText style={styles.linkText}>Login here</ThemedText></Link>
        </ThemedText>
      </View>
    </ThemedView>
  );
};

export default RegisterScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#E0F2FE',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#F8FDFF',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    alignItems: 'center',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#222',
    marginBottom: 8,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: '#b3d1ff',
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
    elevation: 4,
  },
  titleUnderline: {
    height: 4,
    width: 60,
    backgroundColor: '#007AFF',
    borderRadius: 2,
    marginTop: -4,
    marginBottom: 8,
  },
  input: {
    width: '100%',
    padding: 14,
    borderWidth: 1,

    borderColor: '#e0e0e0',
    borderRadius: 8,
    backgroundColor: '#f9f9f9',
    color: '#222',
    fontSize: 16,
    marginBottom: 0,
  },
  buttonWrapper: {
    width: '100%',
    borderRadius: 8,
    overflow: 'hidden',
  },
  linkText: {
    color: '#007AFF',
    textDecorationLine: 'underline',
    fontWeight: 'bold',
  },
  accountText: {
    marginTop: 16,
    fontSize: 15,
    color: '#444',
    textAlign: 'center',
  },
});