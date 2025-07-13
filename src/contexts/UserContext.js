import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../utils/firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { Image } from 'react-native';

const UserContext = createContext();

export const useUser = () => {
  const context = useContext(UserContext);
  if (!context) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};

export const UserProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchUserData = async (uid) => {
    try {
      const userDoc = await getDoc(doc(db, 'users', uid));
      if (userDoc.exists()) {
        const data = userDoc.data();

        // Prefetch profile picture if available
        if (data.profilePic) {
          await Image.prefetch(data.profilePic);
        }

        setUserData({ uid, ...data });
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged(async (user) => {
      if (user) {
        await fetchUserData(user.uid);
      } else {
        setUserData(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const value = {
    userData,
    setUserData,
    loading,
    refreshUserData: async () => {
      if (auth.currentUser) {
        await fetchUserData(auth.currentUser.uid);
      }
    },
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};