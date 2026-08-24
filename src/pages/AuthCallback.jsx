// src/pages/AuthCallback.jsx
import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Container, Spinner, Alert } from 'react-bootstrap';

const AuthCallback = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Processing authentication...');

  useEffect(() => {
    handleCallback();
  }, []);

  const handleCallback = async () => {
    try {
      // Check for token in URL hash (implicit flow)
      const hash = location.hash.substring(1);
      const hashParams = new URLSearchParams(hash);
      const accessToken = hashParams.get('access_token');
      
      // Check for code in URL query (authorization code flow)
      const searchParams = new URLSearchParams(location.search);
      const code = searchParams.get('code');
      const errorParam = searchParams.get('error');
      
      // Handle errors
      if (errorParam) {
        console.error('Auth error:', errorParam);
        setError(`Authentication failed: ${errorParam}`);
        setTimeout(() => navigate('/login'), 3000);
        return;
      }

      // Handle implicit flow (token in hash)
      if (accessToken) {
        setStatus('Saving authentication...');
        
        // Store token
        localStorage.setItem('twitch_token', accessToken);
        
        // Fetch user info
        try {
          const response = await fetch('https://api.twitch.tv/helix/users', {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Client-Id': import.meta.env.VITE_TWITCH_CLIENT_ID
            }
          });
          
          if (response.ok) {
            const data = await response.json();
            const user = data.data[0];
            
            // Store user info
            localStorage.setItem('twitch_user', JSON.stringify(user));
            
            setStatus('Authentication successful! Redirecting...');
          }
        } catch (err) {
          console.error('Failed to fetch user info:', err);
          // Continue anyway - token is saved
        }
        
        // Get redirect URL or default to home
        const redirectUrl = sessionStorage.getItem('auth_redirect') || '/';
        sessionStorage.removeItem('auth_redirect');
        
        setTimeout(() => navigate(redirectUrl), 500);
        return;
      }

      // Handle authorization code flow (code in query)
      if (code) {
        setStatus('Exchanging authorization code...');
        
        // Note: Authorization code flow requires server-side token exchange
        // For now, store the code and redirect - the app should handle this differently
        console.log('Authorization code received:', code);
        
        // Since we can't exchange the code client-side (needs client_secret),
        // we'll redirect and let the app know auth was attempted
        setError('Authorization code flow requires server-side setup. Please use the Twitch button on login page.');
        setTimeout(() => navigate('/login'), 3000);
        return;
      }

      // No token or code found
      setError('No authentication data received. Please try again.');
      setTimeout(() => navigate('/login'), 3000);
      
    } catch (err) {
      console.error('Auth callback error:', err);
      setError('Authentication failed. Please try again.');
      setTimeout(() => navigate('/login'), 3000);
    }
  };

  return (
    <Container className="d-flex flex-column justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
      {error ? (
        <Alert variant="danger" className="text-center">
          <Alert.Heading>Authentication Error</Alert.Heading>
          <p>{error}</p>
          <p className="mb-0">Redirecting to login...</p>
        </Alert>
      ) : (
        <div className="text-center">
          <Spinner animation="border" variant="primary" className="mb-3" />
          <h4>{status}</h4>
          <p className="text-muted">Please wait...</p>
        </div>
      )}
    </Container>
  );
};

export default AuthCallback;
