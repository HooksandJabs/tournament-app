// src/auth/useAuth.js
// Re-export useAuth from AuthContext with backward compatibility
import { useContext } from 'react';
import AuthContext from '../context/AuthContext';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  
  // Provide both 'user' and 'currentUser' for backward compatibility
  return {
    ...context,
    user: context.currentUser, // Alias for components using 'user'
  };
};

export default useAuth;
