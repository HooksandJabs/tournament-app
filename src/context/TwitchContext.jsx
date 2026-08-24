// src/context/TwitchContext.jsx
import React, { createContext, useContext, useState, useEffect } from 'react';

const TwitchContext = createContext();

export const useTwitch = () => {
  const context = useContext(TwitchContext);
  if (!context) {
    throw new Error('useTwitch must be used within TwitchProvider');
  }
  return context;
};

export const TwitchProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize from localStorage on mount
  useEffect(() => {
    const storedToken = localStorage.getItem('twitch_token');
    const storedUser = localStorage.getItem('twitch_user');
    
    if (storedToken) {
      setAccessToken(storedToken);
      
      if (storedUser) {
        try {
          setUser(JSON.parse(storedUser));
        } catch (e) {
          console.error('Failed to parse stored user:', e);
        }
      }
      
      // Validate token and fetch fresh user data
      validateAndFetchUser(storedToken);
    } else {
      setLoading(false);
    }
  }, []);

  const validateAndFetchUser = async (token) => {
    try {
      const response = await fetch('https://api.twitch.tv/helix/users', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Client-Id': import.meta.env.VITE_TWITCH_CLIENT_ID
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const userData = data.data[0];
        setUser(userData);
        localStorage.setItem('twitch_user', JSON.stringify(userData));
      } else {
        // Token is invalid, clear everything
        console.log('Twitch token invalid, clearing...');
        logout();
      }
    } catch (error) {
      console.error('Failed to validate token:', error);
      // Keep existing data if network error
    } finally {
      setLoading(false);
    }
  };

  const login = () => {
    // Store current URL for redirect after auth
    sessionStorage.setItem('auth_redirect', window.location.pathname);
    
    const clientId = import.meta.env.VITE_TWITCH_CLIENT_ID;
    const basePath = import.meta.env.BASE_URL || '/tournament-app/';
    const redirectUri = import.meta.env.VITE_TWITCH_REDIRECT_URI || `${window.location.origin}${basePath}auth/callback`;
    
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token', // Implicit flow
      scope: 'user:read:email',
      state: Math.random().toString(36).substring(7)
    });
    
    window.location.href = `https://id.twitch.tv/oauth2/authorize?${params}`;
  };

  const logout = () => {
    setUser(null);
    setAccessToken(null);
    localStorage.removeItem('twitch_token');
    localStorage.removeItem('twitch_user');
  };

  // Handle auth callback (called from AuthCallback component if needed)
  const handleAuthCallback = async (token) => {
    setLoading(true);
    try {
      setAccessToken(token);
      localStorage.setItem('twitch_token', token);
      
      await validateAndFetchUser(token);
    } catch (error) {
      console.error('Auth callback failed:', error);
      logout();
    }
  };

  return (
    <TwitchContext.Provider value={{
      user,
      accessToken,
      loading,
      login,
      logout,
      handleAuthCallback,
      isAuthenticated: !!user && !!accessToken
    }}>
      {children}
    </TwitchContext.Provider>
  );
};

export default TwitchContext;
