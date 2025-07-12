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
import { setDoc, doc } from 'firebase/firestore';
import { auth, db } from '../utils/firebaseConfig';
import ThemedText from '../components/ThemedText';
import ThemedView from '../components/ThemedView';
import Spacer from '../components/Spacer';
import { Link, router } from 'expo-router';

const RegisterScreen = () => {
  const colorScheme = useColorScheme();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [skill, setSkill] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [genderModalVisible, setGenderModalVisible] = useState(false);
  const [skillModalVisible, setSkillModalVisible] = useState(false);

  const handleRegister = async () => {
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        name,
        age: parseInt(age),
        gender,
        skill,
        email,
        profilePic: '',
        preferredLocation: '',
        locationCoords: {
          accuracy: null,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          latitude: null,
          longitude: null,
          speed: null,
        },
        updatedAt: new Date().toISOString(),
      });
      Alert.alert('Success', 'Account created successfully!');
      router.replace('/');
    } catch (error) {
      Alert.alert('Registration Failed', error.message);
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
      <ThemedText style={styles.title}>Register</ThemedText>
      <Spacer height={20} />
      <TextInput
        style={[styles.input, { color: inputTextColor, backgroundColor: inputBgColor }]}
        placeholder="Name"
        placeholderTextColor="#888"
        value={name}
        onChangeText={setName}
      />
      <Spacer height={10} />
      <TextInput
        style={[styles.input, { color: inputTextColor, backgroundColor: inputBgColor }]}
        placeholder="Age"
        placeholderTextColor="#888"
        keyboardType="numeric"
        value={age}
        onChangeText={setAge}
      />
      <Spacer height={10} />
      <Pressable
        style={[styles.input, { backgroundColor: inputBgColor }]}
        onPress={() => setGenderModalVisible(true)}
      >
        <Text style={{ color: gender ? inputTextColor : '#888' }}>
          {gender || 'Select Gender'}
        </Text>
      </Pressable>
      {renderModal(
        genderModalVisible,
        setGenderModalVisible,
        ['Male', 'Female', 'Other'],
        setGender,
        'Select Gender'
      )}
      <Spacer height={10} />
      <Pressable
        style={[styles.input, { backgroundColor: inputBgColor }]}
        onPress={() => setSkillModalVisible(true)}
      >
        <Text style={{ color: skill ? inputTextColor : '#888' }}>
          {skill || 'Select Skill Level'}
        </Text>
      </Pressable>
      {renderModal(
        skillModalVisible,
        setSkillModalVisible,
        ['Starter', 'Beginner', 'Intermediate', 'Advanced'],
        setSkill,
        'Select Skill Level'
      )}
      <Spacer height={10} />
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
      <Spacer height={10} />
      <TextInput
        style={[styles.input, { color: inputTextColor, backgroundColor: inputBgColor }]}
        placeholder="Confirm Password"
        placeholderTextColor="#888"
        secureTextEntry
        value={confirmPassword}
        onChangeText={setConfirmPassword}
      />
      <Spacer height={20} />
      <Button title="Register" onPress={handleRegister} />
      <Spacer height={10} />
      <ThemedText style={styles.accountText}>
        Already have an account?{' '}
        <Link href="/login" style={styles.linkText}>
          <ThemedText style={styles.linkText}>Login here</ThemedText>
        </Link>
      </ThemedText>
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalContent: {
    padding: 20,
    borderRadius: 10,
    width: '80%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  modalOption: {
    paddingVertical: 10,
    fontSize: 16,
  },
  linkText: {
    color: '#007bff',
    textDecorationLine: 'underline',
  },
  accountText: {
    marginTop: 10,
  },
});