// src/firebase/config.js
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
// Replace these values with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBigskjKEyWmkFzvAG-Gp8Yz4ByvOqstXo",
  authDomain: "tournament-app-fb8c8.firebaseapp.com",
  projectId: "tournament-app-fb8c8",
  storageBucket: "tournament-app-fb8c8.firebasestorage.app",
  messagingSenderId: "277420052781",
  appId: "1:277420052781:web:96959cdd417b1bc3a783a4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

export default app;