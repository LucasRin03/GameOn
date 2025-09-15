import React, { useState } from 'react';
import { StyleSheet, View, TextInput, Button, Alert, SafeAreaView, useColorScheme } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../utils/firebaseConfig';
import { collection, query, where, getDocs } from 'firebase/firestore';
import ThemedText from '../components/ThemedText';
import ThemedView from '../components/ThemedView';
import Spacer from '../components/Spacer';
import { Link } from 'expo-router';
import { router } from 'expo-router';
import ThemedLogo from '../components/ThemedLogo';

const LoginScreen = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const colorScheme = useColorScheme();

  const inputTextColor = colorScheme === 'dark' ? '#fff' : '#000';
  const inputBgColor = colorScheme === 'dark' ? '#1c1b29' : '#fff';

  const handleLogin = async () => {
    try {
      console.log('🔐 Login attempt started');
      console.log('📧 Identifier:', identifier);
      console.log('🔑 Password length:', password.length);
      
      if (!identifier.trim() || !password.trim()) {
        Alert.alert('Login Failed', 'Please enter both username/email and password');
        return;
      }

      let email = identifier;
      
      // If the identifier is not an email, try to find the user by username
      if (!identifier.includes('@')) {
        console.log('👤 Attempting username login');
        const usersRef = collection(db, 'users');
        // Get all users with username matching case-insensitive
        const q = query(
          usersRef, 
          where('username', '>=', identifier.toLowerCase()),
          where('username', '<=', identifier.toLowerCase() + '\uf8ff')
        );
        const querySnapshot = await getDocs(q);
        console.log('📊 Username query results:', querySnapshot.docs.length, 'users found');
        
        // Find exact match ignoring case
        const userDoc = querySnapshot.docs.find(
          doc => doc.data().username.toLowerCase() === identifier.toLowerCase()
        );
        
        if (!userDoc) {
          console.log('❌ Username not found in database');
          Alert.alert('Login Failed', 'Username not found');
          return;
        }
        
        email = userDoc.data().email;
        console.log('✅ Username found, using email:', email);
      } else {
        console.log('📧 Attempting email login');
      }

      console.log('🔥 Attempting Firebase authentication');
      await signInWithEmailAndPassword(auth, email, password);
      console.log('✅ Login successful');
      router.replace("/");
    } catch (error) {
      console.error('❌ Login error details:', {
        code: error.code,
        message: error.message,
        stack: error.stack
      });
      
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/invalid-email') {
        Alert.alert('Login Failed', 'Invalid username/email or password');
      } else if (error.code === 'auth/network-request-failed') {
        Alert.alert('Connection Error', 'Please check your internet connection and try again.');
      } else if (error.code === 'auth/too-many-requests') {
        Alert.alert('Too Many Attempts', 'Too many failed login attempts. Please try again later.');
      } else {
        Alert.alert('Login Failed', `Error: ${error.code || error.message}`);
      }
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <ThemedLogo style={styles.logo} />
        <ThemedText style={styles.tagline}>Find Your Next Match</ThemedText>
      </SafeAreaView>
      <View style={styles.card}>
        <View style={{ alignItems: 'center', marginBottom: 8 }}>
          <ThemedText style={styles.title}>Let's Play</ThemedText>
          <View style={styles.titleUnderline} />
        </View>
        <Spacer height={20} />
        <TextInput
          style={styles.input}
          placeholder="Email or Username"
          placeholderTextColor="#888"
          autoCapitalize="none"
          value={identifier}
          onChangeText={setIdentifier}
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
        <Spacer height={20} />
        <View style={styles.buttonWrapper}>
          <Button title="Login" onPress={handleLogin} color="#007AFF" />
        </View>
        <Spacer height={10} />
        <ThemedText style={styles.accountText}>
          Don't have an account? <Link href="/register" style={styles.linkText}><ThemedText style={styles.linkText}>Register here</ThemedText></Link>
        </ThemedText>
      </View>
    </ThemedView>
  );
};

export default LoginScreen;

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
  safeArea: {
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
  },
  logo: {
    width: 300,
    height: 300,
    resizeMode: 'contain',
    marginBottom: -20,
    marginTop: -20,
  },
  tagline: {
    fontSize: 24,
    color: '#222',
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 0,
    letterSpacing: 1,
    textShadowColor: '#aaa',
    textShadowOffset: { width: 2, height: 3 },
    textShadowRadius: 6,
    elevation: 3,
    textAlign: 'center',
    position: 'relative',
  },
});