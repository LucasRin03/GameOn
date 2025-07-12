import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "./firebaseConfig";

export const uploadProfilePhoto = async (uri, userId) => {
  const storage = getStorage();
  const response = await fetch(uri);
  const blob = await response.blob();

  const storageRef = ref(storage, `profilePhotos/${userId}.jpg`);
  await uploadBytes(storageRef, blob);
  const downloadURL = await getDownloadURL(storageRef);

  // Save to Firestore
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, { photoURL: downloadURL });

  return downloadURL;
};