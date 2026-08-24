// src/context/AuthContext.jsx
import React, { createContext, useState, useEffect, useContext } from 'react';
import { 
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../firebase/config';

const AuthContext = createContext({});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  // ─── Create or update Firestore user doc ───
  const ensureUserDoc = async (user) => {
    if (!user) { setUserProfile(null); return null; }
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      
      if (userSnap.exists()) {
        const data = userSnap.data();
        setUserProfile(data);
        // Sync displayName from Firestore → Auth if Auth is missing it
        if (data.displayName && !user.displayName) {
          await updateProfile(user, { displayName: data.displayName }).catch(() => {});
        }
        return data;
      } else {
        // First time — create the user doc
        const newProfile = {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || '',
          photoURL: user.photoURL || '',
          twitchUsername: '',
          discordTag: '',
          bio: '',
          role: 'participant',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        await setDoc(userRef, newProfile);
        setUserProfile(newProfile);
        return newProfile;
      }
    } catch (err) {
      console.error('Error ensuring user doc:', err);
      // Fallback profile from Auth
      const fallback = {
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email?.split('@')[0] || '',
        photoURL: user.photoURL || ''
      };
      setUserProfile(fallback);
      return fallback;
    }
  };

  // ─── Sign up with email, password, and display name ───
  const signup = async (email, password, displayName) => {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    // Set displayName on the Auth profile
    if (displayName) {
      await updateProfile(result.user, { displayName });
    }
    // Create Firestore user doc
    const userRef = doc(db, 'users', result.user.uid);
    const profile = {
      uid: result.user.uid,
      email: email,
      displayName: displayName || email.split('@')[0],
      photoURL: '',
      twitchUsername: '',
      discordTag: '',
      bio: '',
      role: 'participant',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    await setDoc(userRef, profile);
    setUserProfile(profile);
    return result;
  };

  // ─── Sign in with email/password ───
  const login = (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  // ─── Sign out ───
  const logout = async () => {
    setUserProfile(null);
    return signOut(auth);
  };

  // ─── Sign in with Google ───
  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    await ensureUserDoc(result.user);
    return result;
  };

  // ─── Update display name (Auth + Firestore) ───
  const updateDisplayName = async (newName) => {
    if (!currentUser) throw new Error('Not logged in');
    // Update Firebase Auth
    await updateProfile(currentUser, { displayName: newName });
    // Update Firestore
    const userRef = doc(db, 'users', currentUser.uid);
    await updateDoc(userRef, { displayName: newName, updatedAt: serverTimestamp() });
    // Update local state
    setUserProfile(prev => ({ ...prev, displayName: newName }));
    // Force Auth to refresh
    setCurrentUser({ ...currentUser, displayName: newName });
  };

  // ─── Update full profile ───
  const updateUserProfile = async (updates) => {
    if (!currentUser) throw new Error('Not logged in');
    const userRef = doc(db, 'users', currentUser.uid);
    const cleanUpdates = { ...updates, updatedAt: serverTimestamp() };
    // If displayName changed, also update Auth profile
    if (updates.displayName && updates.displayName !== currentUser.displayName) {
      await updateProfile(currentUser, { displayName: updates.displayName });
      setCurrentUser({ ...currentUser, displayName: updates.displayName });
    }
    await updateDoc(userRef, cleanUpdates);
    setUserProfile(prev => ({ ...prev, ...updates }));
  };

  // ─── Monitor auth state ───
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await ensureUserDoc(user);
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Helper: get display name with fallbacks
  const getDisplayName = () => {
    return userProfile?.displayName || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'User';
  };

  const value = {
    currentUser,
    userProfile,
    signup,
    login,
    logout,
    signInWithGoogle,
    updateDisplayName,
    updateUserProfile,
    getDisplayName,
    loading
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
