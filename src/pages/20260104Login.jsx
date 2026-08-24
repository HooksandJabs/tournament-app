// src/pages/Login.jsx - Firebase Enabled Version
import React, { useState } from 'react';
import { Container, Form, Button, Card, Row, Col, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Login = () => {
  const [credentials, setCredentials] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setError('');
      setLoading(true);
      
      // Firebase authentication
      await login(credentials.email, credentials.password);
      navigate('/dashboard');
    } catch (error) {
      console.error('Login error:', error);
      
      // Handle specific Firebase error codes
      if (error.code === 'auth/invalid-credential') {
        setError('Invalid email or password. Please try again.');
      } else if (error.code === 'auth/user-not-found') {
        setError('No account found with this email.');
      } else if (error.code === 'auth/wrong-password') {
        setError('Incorrect password. Please try again.');
      } else if (error.code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please try again later.');
      } else {
        setError('Failed to sign in. Please check your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setError('');
      setLoading(true);
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (error) {
      console.error('Google sign-in error:', error);
      if (error.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled.');
      } else if (error.code === 'auth/popup-blocked') {
        setError('Pop-up blocked. Please allow pop-ups for this site.');
      } else {
        setError('Failed to sign in with Google. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Inline styles for TOURNY UP theme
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
                    Welcome Back
                  </h2>
                  <p style={{ color: '#6c757d', fontSize: '1rem' }}>
                    Sign in to your tournament account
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
                      value={credentials.email}
                      onChange={(e) => setCredentials({...credentials, email: e.target.value})}
                      required
                      style={inputStyle}
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label style={{ fontWeight: '600', color: '#343A40', marginBottom: '0.5rem' }}>
                      Password
                    </Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Enter your password"
                      value={credentials.password}
                      onChange={(e) => setCredentials({...credentials, password: e.target.value})}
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
                    {loading ? 'Signing In...' : 'Sign In'}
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
                    <span style={{ marginRight: '0.5rem' }}>🔐</span>
                    Sign in with Google
                  </Button>
                </Form>

                <div className="text-center">
                  <p style={{ color: '#343A40', marginBottom: '0.5rem' }}>
                    Don't have an account? 
                    <Link 
                      to="/register" 
                      style={{ 
                        color: '#4A9EFF', 
                        fontWeight: '600', 
                        marginLeft: '5px',
                        textDecoration: 'none'
                      }}
                    >
                      Create Account
                    </Link>
                  </p>
                  <Link 
                    to="/forgot-password" 
                    style={{ 
                      color: '#6c757d', 
                      fontSize: '0.875rem',
                      textDecoration: 'none'
                    }}
                  >
                    Forgot your password?
                  </Link>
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

export default Login;
