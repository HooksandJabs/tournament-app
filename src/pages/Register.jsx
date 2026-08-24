// src/pages/Register.jsx
import React, { useState } from 'react';
import { Container, Form, Button, Card, Row, Col, Alert } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTwitch } from '../context/TwitchContext';

const Register = () => {
  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup, signInWithGoogle } = useAuth();
  const { login: twitchLogin } = useTwitch();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match.');
    }
    if (formData.password.length < 6) {
      return setError('Password must be at least 6 characters.');
    }
    if (!formData.displayName.trim()) {
      return setError('Please enter a display name.');
    }

    try {
      setError('');
      setLoading(true);
      await signup(formData.email, formData.password, formData.displayName.trim());
      navigate('/dashboard');
    } catch (error) {
      console.error('Registration error:', error);
      if (error.code === 'auth/email-already-in-use') {
        setError('An account with this email already exists.');
      } else if (error.code === 'auth/invalid-email') {
        setError('Invalid email address.');
      } else if (error.code === 'auth/weak-password') {
        setError('Password too weak. Use at least 6 characters.');
      } else {
        setError('Failed to create account. Try again.');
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
        setError('Pop-up blocked. Allow pop-ups for this site.');
      } else {
        setError('Google sign-in failed. Try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleTwitchSignIn = () => {
    twitchLogin();
  };

  return (
    <div className="auth-page">
      <div className="auth-grid-bg"></div>
      <div className="auth-glow auth-glow-1"></div>
      <div className="auth-glow auth-glow-2"></div>

      <Container className="position-relative" style={{ zIndex: 2, padding: '2rem 1rem' }}>
        <Row className="justify-content-center">
          <Col md={6} lg={5} xl={4}>
            <Card className="auth-card">
              <Card.Body className="p-4 p-md-5">
                {/* Logo */}
                <div className="text-center mb-4">
                  <div className="auth-logo">TU</div>
                  <h2 className="auth-title">Create Account</h2>
                  <p className="auth-subtitle">Join the tournament platform</p>
                </div>

                {error && (
                  <Alert className="auth-alert" dismissible onClose={() => setError('')}>
                    {error}
                  </Alert>
                )}

                {/* Social Buttons First */}
                <div className="d-flex gap-3 mb-3">
                  <Button
                    className="auth-btn-social flex-fill"
                    onClick={handleGoogleSignIn}
                    disabled={loading}
                  >
                    <svg width="18" height="18" viewBox="0 0 18 18" style={{ marginRight: 8 }}>
                      <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 01-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z" fill="#4285F4"/>
                      <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
                      <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
                      <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
                    </svg>
                    Google
                  </Button>

                  <Button
                    className="auth-btn-twitch flex-fill"
                    onClick={handleTwitchSignIn}
                    disabled={loading}
                  >
                    <svg width="18" height="18" viewBox="0 0 256 268" style={{ marginRight: 8 }}>
                      <path d="M17.458 0L0 46.556v186.201h63.983v34.934h34.931l34.898-34.934h52.36L256 162.954V0H17.458zm23.259 23.263H232.73v128.029l-40.739 40.736H128L93.113 226.92v-34.893H40.717V23.263zm64.008 116.405H128V69.844h-23.275v69.824zm63.997 0h23.27V69.844h-23.27v69.824z" fill="#9146FF"/>
                    </svg>
                    Twitch
                  </Button>
                </div>

                {/* Divider */}
                <div className="auth-divider">
                  <span>or sign up with email</span>
                </div>

                <Form onSubmit={handleSubmit}>
                  <Form.Group className="mb-3">
                    <Form.Label className="auth-label">Display Name</Form.Label>
                    <Form.Control
                      type="text"
                      placeholder="Your gamer tag / display name"
                      value={formData.displayName}
                      onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                      required
                      className="auth-input"
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="auth-label">Email Address</Form.Label>
                    <Form.Control
                      type="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      className="auth-input"
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-3">
                    <Form.Label className="auth-label">Password</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Create a password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required
                      className="auth-input"
                      disabled={loading}
                    />
                  </Form.Group>

                  <Form.Group className="mb-4">
                    <Form.Label className="auth-label">Confirm Password</Form.Label>
                    <Form.Control
                      type="password"
                      placeholder="Confirm your password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      required
                      className="auth-input"
                      disabled={loading}
                    />
                  </Form.Group>

                  <Button type="submit" className="auth-btn-submit w-100 mb-4" disabled={loading}>
                    {loading ? 'Creating Account...' : 'Create Account'}
                  </Button>
                </Form>

                <div className="text-center">
                  <p className="auth-footer-text">
                    Already have an account?{' '}
                    <Link to="/login" className="auth-link">Sign In</Link>
                  </p>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>

      <style>{`
        .auth-page {
          background: #0d0d0d;
          min-height: 100vh;
          display: flex;
          align-items: center;
          position: relative;
          overflow: hidden;
          font-family: 'Outfit', 'Segoe UI', sans-serif;
        }
        .auth-grid-bg {
          position: absolute; inset: 0;
          background-image:
            linear-gradient(rgba(0,212,255,0.02) 1px, transparent 1px),
            linear-gradient(90deg, rgba(0,212,255,0.02) 1px, transparent 1px);
          background-size: 60px 60px;
          mask-image: radial-gradient(ellipse at center, black 30%, transparent 70%);
          -webkit-mask-image: radial-gradient(ellipse at center, black 30%, transparent 70%);
        }
        .auth-glow { position: absolute; border-radius: 50%; filter: blur(100px); pointer-events: none; }
        .auth-glow-1 { width: 400px; height: 400px; background: rgba(0,212,255,0.06); top: 10%; left: -5%; }
        .auth-glow-2 { width: 300px; height: 300px; background: rgba(145,70,255,0.04); bottom: 5%; right: 5%; }

        .auth-card {
          background: #151515 !important;
          border: 1px solid #2a2a2a !important;
          border-radius: 16px !important;
          box-shadow: 0 20px 60px rgba(0,0,0,0.4);
        }
        .auth-logo {
          width: 64px; height: 64px;
          background: linear-gradient(135deg, #00d4ff, #9146ff);
          border-radius: 14px;
          margin: 0 auto 1rem;
          display: flex; align-items: center; justify-content: center;
          color: #000;
          font-family: 'Rajdhani', sans-serif;
          font-size: 1.5rem; font-weight: 700;
        }
        .auth-title {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700; font-size: 1.75rem;
          color: #f0f0f0; margin-bottom: 0.25rem;
        }
        .auth-subtitle { color: #666; font-size: 0.95rem; }
        .auth-alert {
          background: rgba(255,62,62,0.08) !important;
          border: 1px solid rgba(255,62,62,0.2) !important;
          color: #ff6b6b !important;
          border-radius: 8px; font-size: 0.9rem;
        }
        .auth-label { font-weight: 600; color: #ccc; font-size: 0.85rem; margin-bottom: 0.4rem; }
        .auth-input {
          background: #1a1a1a !important;
          border: 1px solid #2a2a2a !important;
          color: #f0f0f0 !important;
          border-radius: 8px; padding: 0.7rem 1rem; font-size: 0.95rem;
        }
        .auth-input:focus {
          border-color: #00d4ff !important;
          box-shadow: 0 0 0 2px rgba(0,212,255,0.12) !important;
        }
        .auth-input::placeholder { color: #555 !important; }
        .auth-btn-submit {
          background: linear-gradient(135deg, #00d4ff, #0099cc) !important;
          border: none !important; color: #000 !important;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700; font-size: 1rem;
          letter-spacing: 0.5px; padding: 0.75rem;
          border-radius: 8px; text-transform: uppercase;
          transition: all 0.2s ease;
        }
        .auth-btn-submit:hover { box-shadow: 0 0 20px rgba(0,212,255,0.25); }
        .auth-divider {
          position: relative; text-align: center; margin: 1.25rem 0;
        }
        .auth-divider::before {
          content: ''; position: absolute;
          top: 50%; left: 0; right: 0;
          height: 1px; background: #2a2a2a;
        }
        .auth-divider span {
          position: relative; background: #151515;
          padding: 0 12px; color: #555; font-size: 0.8rem;
        }
        .auth-btn-social {
          background: #1a1a1a !important;
          border: 1px solid #2a2a2a !important;
          color: #ccc !important;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600; font-size: 0.9rem;
          padding: 0.65rem 1rem; border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s ease;
        }
        .auth-btn-social:hover {
          border-color: #3a3a3a !important;
          background: #222 !important;
          color: #f0f0f0 !important;
        }
        .auth-btn-twitch {
          background: rgba(145,70,255,0.08) !important;
          border: 1px solid rgba(145,70,255,0.2) !important;
          color: #b388ff !important;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600; font-size: 0.9rem;
          padding: 0.65rem 1rem; border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          transition: all 0.2s ease;
        }
        .auth-btn-twitch:hover {
          background: rgba(145,70,255,0.15) !important;
          border-color: rgba(145,70,255,0.35) !important;
          color: #d1b3ff !important;
        }
        .auth-footer-text { color: #666; font-size: 0.9rem; }
        .auth-link { color: #00d4ff; font-weight: 600; text-decoration: none; }
        .auth-link:hover { color: #33dfff; }
      `}</style>
    </div>
  );
};

export default Register;
