// src/pages/Register.jsx
import React, { useState, useEffect } from 'react';
import { Container, Form, Button, Card, Row, Col, Alert, Badge } from 'react-bootstrap';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTwitch } from '../context/TwitchContext';
import { db } from '../firebase/config';
import { doc, setDoc } from 'firebase/firestore';

const Register = () => {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    displayName: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Account info, 2: Twitch connection
  const [twitchConnected, setTwitchConnected] = useState(false);
  const [twitchUserData, setTwitchUserData] = useState(null);

  const { signup, signInWithGoogle } = useAuth();
  const { user: twitchUser, login: twitchLogin, handleAuthCallback } = useTwitch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Handle Twitch OAuth callback
  useEffect(() => {
    const code = searchParams.get('code');
    const state = searchParams.get('state');

    if (code && state === 'register') {
      handleTwitchCallback(code);
    }
  }, [searchParams]);

  // Check if Twitch is connected
  useEffect(() => {
    if (twitchUser) {
      setTwitchConnected(true);
      setTwitchUserData(twitchUser);
    }
  }, [twitchUser]);

  const handleTwitchCallback = async (code) => {
    try {
      setLoading(true);
      await handleAuthCallback(code);
      setTwitchConnected(true);
      // Stay on step 2 to show success
    } catch (error) {
      console.error('Twitch auth error:', error);
      setError('Failed to connect Twitch account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStep1Submit = async (e) => {
    e.preventDefault();

    // Validation
    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match');
    }

    if (formData.password.length < 6) {
      return setError('Password must be at least 6 characters');
    }

    if (!formData.displayName.trim()) {
      return setError('Display name is required');
    }

    // Move to step 2 for Twitch connection
    setError('');
    setStep(2);
  };

  const connectTwitch = () => {
    // Store form data in session storage to persist after redirect
    sessionStorage.setItem('registrationData', JSON.stringify(formData));
    // Redirect to Twitch OAuth with state parameter
    window.location.href = `https://id.twitch.tv/oauth2/authorize?` +
      `client_id=${import.meta.env.VITE_TWITCH_CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(window.location.origin + '/register')}` +
      `&response_type=code` +
      `&scope=user:read:email` +
      `&state=register`;
  };

  const completeRegistration = async () => {
    if (!twitchConnected || !twitchUserData) {
      return setError('Please connect your Twitch account to continue');
    }

    try {
      setError('');
      setLoading(true);

      // Retrieve stored form data if coming back from Twitch OAuth
      const storedData = sessionStorage.getItem('registrationData');
      const registrationData = storedData ? JSON.parse(storedData) : formData;

      // Create Firebase account
      const userCredential = await signup(registrationData.email, registrationData.password);
      const user = userCredential.user;

      // Save user profile with Twitch data
      await setDoc(doc(db, 'users', user.uid), {
        email: registrationData.email,
        displayName: registrationData.displayName,
        twitchId: twitchUserData.id,
        twitchUsername: twitchUserData.display_name || twitchUserData.login,
        twitchProfileImage: twitchUserData.profile_image_url,
        twitchEmail: twitchUserData.email,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });

      // Clear session storage
      sessionStorage.removeItem('registrationData');

      navigate('/dashboard');
    } catch (error) {
      console.error('Registration error:', error);

      if (error.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists.');
      } else if (error.code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else {
        setError('Failed to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('Google sign-in is disabled. Please use the standard registration process with Twitch.');
  };

  const pageStyle = {
    background: 'linear-gradient(135deg, #000000 0%, #1A2B4C 50%, #2C5AA0 100%)',
    minHeight: '100vh',
    width: '100vw',
    marginLeft: 'calc(-50vw + 50%)',
    display: 'flex',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden'
  };

  const cardStyle = {
    borderRadius: '20px',
    background: 'rgba(255, 255, 255, 0.95)',
    backdropFilter: 'blur(10px)',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
    border: 'none'
  };

  const buttonStyle = {
    background: 'linear-gradient(135deg, #4A9EFF 0%, #2C5AA0 100%)',
    border: 'none',
    borderRadius: '10px',
    padding: '0.875rem 2rem',
    fontWeight: '600',
    fontSize: '1rem'
  };

  const inputStyle = {
    borderRadius: '10px',
    padding: '0.75rem 1rem',
    border: '2px solid #e9ecef',
    fontSize: '1rem'
  };

  // Load saved registration data if returning from Twitch OAuth
  useEffect(() => {
    const savedData = sessionStorage.getItem('registrationData');
    if (savedData && step === 1) {
      const data = JSON.parse(savedData);
      setFormData(data);
      setStep(2); // Move to step 2 if we have saved data
    }
  }, []);

  return (
    <div style={pageStyle}>
      {/* Background Elements */}
      <div style={{
        position: 'absolute',
        top: '10%',
        right: '5%',
        width: '300px',
        height: '300px',
        borderRadius: '50%',
        background: '#4A9EFF',
        opacity: '0.1',
        animation: 'float 8s ease-in-out infinite'
      }}></div>

      <div style={{
        position: 'absolute',
        bottom: '10%',
        left: '5%',
        width: '200px',
        height: '200px',
        borderRadius: '50%',
        background: '#FF4444',
        opacity: '0.1',
        animation: 'float 8s ease-in-out infinite 3s'
      }}></div>

      <Container style={{ position: 'relative', zIndex: 2, padding: '2rem 1rem' }}>
        <Row className="justify-content-center">
          <Col md={6} lg={5} xl={4}>
            <Card style={cardStyle}>
              <Card.Body className="p-5">
                <div className="text-center mb-4">
                  <div style={{
                    width: '80px',
                    height: '80px',
                    background: 'linear-gradient(135deg, #4A9EFF 0%, #FF4444 100%)',
                    borderRadius: '15px',
                    margin: '0 auto 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: '2rem',
                    fontWeight: 'bold'
                  }}>
                    TU
                  </div>
                  <h2 style={{ color: '#343A40', fontWeight: '700', fontSize: '2rem', marginBottom: '0.5rem' }}>
                    Create Account
                  </h2>
                  <p style={{ color: '#6c757d', fontSize: '1rem' }}>
                    Join the tournament platform
                  </p>
                </div>

                {error && (
                  <Alert variant="danger" style={{
                    borderRadius: '10px',
                    border: 'none',
                    background: 'rgba(255, 68, 68, 0.1)',
                    color: '#FF4444',
                    borderLeft: '4px solid #FF4444'
                  }}>
                    {error}
                  </Alert>
                )}

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label style={{ fontWeight: '600', color: '#343A40', marginBottom: '0.5rem' }}>
                      Email Address
                    </Form.Label>
                    <Form.Control
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={(e) => setFormData({...formData, email: e.target.value})}
                      required
                      style={inputStyle}
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label style={{ fontWeight: '600', color: '#343A40', marginBottom: '0.5rem' }}>
                      Password
                    </Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Create a password"
                      value={formData.password}
                      onChange={(e) => setFormData({...formData, password: e.target.value})}
                      required
                      style={inputStyle}
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label style={{ fontWeight: '600', color: '#343A40', marginBottom: '0.5rem' }}>
                      Confirm Password
                    </Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Confirm your password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({...formData, confirmPassword: e.target.value})}
                      required
                      style={inputStyle}
                      disabled={loading}
                    />
                  </Form.Group>

                  <Button
                    type="submit"
                    style={buttonStyle}
                    className="w-100 mb-3"
                    disabled={loading}
                  >
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </Button>

                  {/* Divider */}
                  <div style={{
                    position: 'relative',
                    textAlign: 'center',
                    margin: '1.5rem 0'
                  }}>
                    <div style={{
                      position: 'absolute',
                      top: '50%',
                      left: '0',
                      right: '0',
                      height: '1px',
                      background: '#dee2e6'
                    }}></div>
                    <span style={{
                      background: 'white',
                      padding: '0 1rem',
                      color: '#6c757d',
                      fontSize: '0.875rem',
                      position: 'relative'
                    }}>
                      or
                    </span>
                  </div>

                  {/* Google Button */}
                  <Button
                    variant="outline-secondary"
                    className="w-100 mb-4"
                    style={{
                      border: '2px solid #dadce0',
                      color: '#343A40',
                      fontWeight: '600',
                      padding: '0.875rem 2rem',
                      borderRadius: '10px',
                      fontSize: '1rem'
                    }}
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                  >
                    <span style={{ marginRight: '0.5rem' }}>ðŸ”</span>
                    Sign up with Google
                  </Button>
                </Form>

                <div className="text-center">
                  <p style={{ color: '#343A40', marginBottom: '0.5rem' }}>
                    Already have an account?
                    <Link
                      to="/login"
                      style={{
                        color: '#4A9EFF',
                        fontWeight: '600',
                        marginLeft: '5px',
                        textDecoration: 'none'
                      }}
                    >
                      Sign In
                    </Link>
                  </p>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>

      {/* Add keyframes for animation */}
      <style>{`
        @keyframes float {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
            opacity: 0.1;
          }
          50% {
            transform: translateY(-30px) rotate(180deg);
            opacity: 0.15;
          }
        }
      `}</style>
    </div>
  );
};

export default Register;