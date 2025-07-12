import React, { useState } from 'react';
import { StyleSheet, View, TextInput, Button, Alert, useColorScheme } from 'react-native';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../utils/firebaseConfig';
import ThemedText from '../components/ThemedText';
import ThemedView from '../components/ThemedView';
import Spacer from '../components/Spacer';
import { Link, router } from 'expo-router';

const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const colorScheme = useColorScheme();

  const inputTextColor = colorScheme === 'dark' ? '#fff' : '#000';
  const inputBgColor = colorScheme === 'dark' ? '#1c1b29' : '#fff';

  const handleLogin = async () => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      Alert.alert("Login Successful", "You have successfully logged in!");
      router.replace("/");
    } catch (error) {
      Alert.alert("Login Failed", error.message);
    }
  };

  return (
    <ThemedView style={styles.container}>
      <ThemedText style={styles.title}>Login</ThemedText>
      <Spacer height={20} />
      <TextInput
        style={[styles.input, { color: inputTextColor, backgroundColor: inputBgColor }]}
        placeholder="Email"
        placeholderTextColor="#888"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />
      <Spacer height={10} />
      <TextInput
        style={[styles.input, { color: inputTextColor, backgroundColor: inputBgColor }]}
        placeholder="Password"
        placeholderTextColor="#888"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />
      <Spacer height={20} />
      <Button title="Login" onPress={handleLogin} />
      <Spacer height={10} />
      <ThemedText style={styles.accountText}>
        Don't have an account?{' '}
        <Link href="/register" style={styles.linkText}>
          <ThemedText style={styles.linkText}>Register here</ThemedText>
        </Link>
      </ThemedText>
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
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  input: {
    width: '90%',
    padding: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 5,
  },
  linkText: {
    color: '#007bff',
    textDecorationLine: 'underline',
  },
  accountText: {
    marginTop: 10,
  },
});