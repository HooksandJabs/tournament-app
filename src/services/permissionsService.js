// src/services/permissionsService.js
import { 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc,
  collection,
  getDocs,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase/config';

const USERS_COLLECTION = 'users';
const SETTINGS_COLLECTION = 'settings';
const PERMISSIONS_DOC = 'permissions';

// Default role permissions
export const DEFAULT_PERMISSIONS = {
  admin: {
    label: 'Administrator',
    description: 'Full access to all features',
    permissions: {
      createTournament: true,
      editAnyTournament: true,
      cancelAnyTournament: true,
      deleteAnyTournament: true,
      manageUsers: true,
      manageRoles: true,
      viewAdminPanel: true,
      accessRefereeDashboard: true,
      registerForTournaments: true,
      viewAllTournaments: true
    }
  },
  organizer: {
    label: 'Tournament Organizer',
    description: 'Can create and manage their own tournaments',
    permissions: {
      createTournament: true,
      editAnyTournament: false,
      cancelAnyTournament: false,
      deleteAnyTournament: false,
      manageUsers: false,
      manageRoles: false,
      viewAdminPanel: false,
      accessRefereeDashboard: true,
      registerForTournaments: true,
      viewAllTournaments: true
    }
  },
  referee: {
    label: 'Referee',
    description: 'Can access referee dashboard for assigned tournaments',
    permissions: {
      createTournament: false,
      editAnyTournament: false,
      cancelAnyTournament: false,
      deleteAnyTournament: false,
      manageUsers: false,
      manageRoles: false,
      viewAdminPanel: false,
      accessRefereeDashboard: true,
      registerForTournaments: true,
      viewAllTournaments: true
    }
  },
  participant: {
    label: 'Participant',
    description: 'Can register for and participate in tournaments',
    permissions: {
      createTournament: false,
      editAnyTournament: false,
      cancelAnyTournament: false,
      deleteAnyTournament: false,
      manageUsers: false,
      manageRoles: false,
      viewAdminPanel: false,
      accessRefereeDashboard: false,
      registerForTournaments: true,
      viewAllTournaments: false
    }
  },
  guest: {
    label: 'Guest',
    description: 'Limited access - can only view public tournaments',
    permissions: {
      createTournament: false,
      editAnyTournament: false,
      cancelAnyTournament: false,
      deleteAnyTournament: false,
      manageUsers: false,
      manageRoles: false,
      viewAdminPanel: false,
      accessRefereeDashboard: false,
      registerForTournaments: false,
      viewAllTournaments: false
    }
  }
};

// Permission labels for UI
export const PERMISSION_LABELS = {
  createTournament: 'Create Tournaments',
  editAnyTournament: 'Edit Any Tournament',
  cancelAnyTournament: 'Cancel Any Tournament',
  deleteAnyTournament: 'Delete Any Tournament',
  manageUsers: 'Manage Users',
  manageRoles: 'Manage Roles & Permissions',
  viewAdminPanel: 'View Admin Panel',
  accessRefereeDashboard: 'Access Referee Dashboard',
  registerForTournaments: 'Register for Tournaments',
  viewAllTournaments: 'View All Tournaments (including full)'
};

export const permissionsService = {
  // Get role permissions from Firestore (or use defaults)
  async getRolePermissions() {
    try {
      const docRef = doc(db, SETTINGS_COLLECTION, PERMISSIONS_DOC);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return docSnap.data().roles || DEFAULT_PERMISSIONS;
      }
      
      // Initialize with defaults if not exists
      await setDoc(docRef, { 
        roles: DEFAULT_PERMISSIONS,
        updatedAt: serverTimestamp()
      });
      
      return DEFAULT_PERMISSIONS;
    } catch (error) {
      console.error('Error fetching role permissions:', error);
      return DEFAULT_PERMISSIONS;
    }
  },

  // Update role permissions
  async updateRolePermissions(role, permissions) {
    try {
      const docRef = doc(db, SETTINGS_COLLECTION, PERMISSIONS_DOC);
      const currentPerms = await this.getRolePermissions();
      
      currentPerms[role] = {
        ...currentPerms[role],
        permissions: {
          ...currentPerms[role].permissions,
          ...permissions
        }
      };
      
      await setDoc(docRef, { 
        roles: currentPerms,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      return { success: true };
    } catch (error) {
      console.error('Error updating role permissions:', error);
      throw error;
    }
  },

  // Get user profile with role
  async getUserProfile(userId) {
    try {
      const docRef = doc(db, USERS_COLLECTION, userId);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      }
      
      return null;
    } catch (error) {
      console.error('Error fetching user profile:', error);
      return null;
    }
  },

  // Create or update user profile
  async setUserProfile(userId, profileData) {
    try {
      const docRef = doc(db, USERS_COLLECTION, userId);
      await setDoc(docRef, {
        ...profileData,
        updatedAt: serverTimestamp()
      }, { merge: true });
      
      return { success: true };
    } catch (error) {
      console.error('Error setting user profile:', error);
      throw error;
    }
  },

  // Update user role
  async updateUserRole(userId, role) {
    try {
      const docRef = doc(db, USERS_COLLECTION, userId);
      await updateDoc(docRef, {
        role,
        updatedAt: serverTimestamp()
      });
      
      return { success: true };
    } catch (error) {
      console.error('Error updating user role:', error);
      throw error;
    }
  },

  // Get all users
  async getAllUsers() {
    try {
      const querySnapshot = await getDocs(collection(db, USERS_COLLECTION));
      const users = [];
      
      querySnapshot.forEach((doc) => {
        users.push({ id: doc.id, ...doc.data() });
      });
      
      return users;
    } catch (error) {
      console.error('Error fetching users:', error);
      throw error;
    }
  },

  // Get users by role
  async getUsersByRole(role) {
    try {
      const q = query(
        collection(db, USERS_COLLECTION),
        where('role', '==', role)
      );
      
      const querySnapshot = await getDocs(q);
      const users = [];
      
      querySnapshot.forEach((doc) => {
        users.push({ id: doc.id, ...doc.data() });
      });
      
      return users;
    } catch (error) {
      console.error('Error fetching users by role:', error);
      throw error;
    }
  },

  // Check if user has permission
  async checkPermission(userId, permission) {
    try {
      const userProfile = await this.getUserProfile(userId);
      const role = userProfile?.role || 'participant';
      const rolePermissions = await this.getRolePermissions();
      
      return rolePermissions[role]?.permissions?.[permission] || false;
    } catch (error) {
      console.error('Error checking permission:', error);
      return false;
    }
  },

  // Get user's effective permissions
  async getUserPermissions(userId) {
    try {
      const userProfile = await this.getUserProfile(userId);
      const role = userProfile?.role || 'participant';
      const rolePermissions = await this.getRolePermissions();
      
      return {
        role,
        roleLabel: rolePermissions[role]?.label || 'Participant',
        permissions: rolePermissions[role]?.permissions || DEFAULT_PERMISSIONS.participant.permissions
      };
    } catch (error) {
      console.error('Error getting user permissions:', error);
      return {
        role: 'participant',
        roleLabel: 'Participant',
        permissions: DEFAULT_PERMISSIONS.participant.permissions
      };
    }
  },

  // Get multiple user profiles by IDs
  async getMultipleUserProfiles(userIds) {
    try {
      if (!userIds || userIds.length === 0) return {};
      
      const profiles = {};
      
      // Fetch in batches of 10 (Firestore 'in' query limit)
      const batches = [];
      for (let i = 0; i < userIds.length; i += 10) {
        batches.push(userIds.slice(i, i + 10));
      }
      
      for (const batch of batches) {
        const q = query(
          collection(db, USERS_COLLECTION),
          where('__name__', 'in', batch)
        );
        
        const querySnapshot = await getDocs(q);
        querySnapshot.forEach((doc) => {
          profiles[doc.id] = { id: doc.id, ...doc.data() };
        });
      }
      
      return profiles;
    } catch (error) {
      console.error('Error fetching multiple user profiles:', error);
      return {};
    }
  },

  // Initialize new user with default role
  async initializeUser(userId, userData) {
    try {
      const existingProfile = await this.getUserProfile(userId);
      
      if (!existingProfile) {
        await this.setUserProfile(userId, {
          ...userData,
          role: 'participant', // Default role for new users
          createdAt: serverTimestamp()
        });
      }
      
      return { success: true };
    } catch (error) {
      console.error('Error initializing user:', error);
      throw error;
    }
  }
};

export default permissionsService;
