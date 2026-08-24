// src/pages/ProfileSettings.jsx
import React, { useState, useEffect } from 'react';
import { Container, Card, Form, Button, Alert, Row, Col, Badge } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { updatePassword, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { auth } from '../firebase/config';

const ProfileSettings = () => {
  const { currentUser, userProfile, updateUserProfile, getDisplayName } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [profile, setProfile] = useState({
    displayName: '',
    bio: '',
    twitchUsername: '',
    discordTag: '',
    youtubeChannel: ''
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  // Load profile from context
  useEffect(() => {
    if (userProfile) {
      setProfile({
        displayName: userProfile.displayName || '',
        bio: userProfile.bio || '',
        twitchUsername: userProfile.twitchUsername || '',
        discordTag: userProfile.discordTag || '',
        youtubeChannel: userProfile.youtubeChannel || ''
      });
    } else if (currentUser) {
      setProfile(prev => ({
        ...prev,
        displayName: currentUser.displayName || currentUser.email?.split('@')[0] || ''
      }));
    }
  }, [userProfile, currentUser]);

  const handleProfileChange = (e) => {
    setProfile({ ...profile, [e.target.name]: e.target.value });
  };

  const handleSaveProfile = async () => {
    if (!profile.displayName.trim()) {
      setError('Display name cannot be empty.');
      return;
    }
    setLoading(true); setError(''); setSuccess('');
    try {
      await updateUserProfile({
        displayName: profile.displayName.trim(),
        bio: profile.bio,
        twitchUsername: profile.twitchUsername.trim(),
        discordTag: profile.discordTag.trim(),
        youtubeChannel: profile.youtubeChannel.trim()
      });
      setSuccess('Profile updated!');
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to save profile');
    } finally { setLoading(false); }
  };

  const handleChangePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('Passwords do not match.'); return;
    }
    if (passwordData.newPassword.length < 6) {
      setError('New password must be at least 6 characters.'); return;
    }
    setLoading(true); setError(''); setSuccess('');
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, passwordData.currentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, passwordData.newPassword);
      setSuccess('Password updated!');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Current password is incorrect.');
      } else {
        setError(err.message || 'Failed to change password');
      }
    } finally { setLoading(false); }
  };

  if (!currentUser) { navigate('/login'); return null; }

  return (
    <div className="ps-page">
      <Container className="py-4">
        <Row className="justify-content-center">
          <Col lg={8}>
            <div className="ps-header mb-4">
              <div className="ps-avatar-lg">
                {getDisplayName().charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="ps-title">{getDisplayName()}</h2>
                <p className="ps-email">{currentUser.email}</p>
                <Badge className="ps-role-badge">{userProfile?.role || 'Participant'}</Badge>
              </div>
            </div>

            {error && <Alert className="ps-alert-danger" dismissible onClose={() => setError('')}>{error}</Alert>}
            {success && <Alert className="ps-alert-success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}

            {/* Profile */}
            <Card className="ps-card mb-4">
              <Card.Header className="ps-card-header">
                <h5 className="mb-0"><i className="bi bi-person me-2"></i>Profile</h5>
              </Card.Header>
              <Card.Body>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label className="ps-label">Display Name</Form.Label>
                      <Form.Control name="displayName" value={profile.displayName}
                        onChange={handleProfileChange} placeholder="Your gamer tag"
                        className="ps-input" disabled={loading} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label className="ps-label">Email</Form.Label>
                      <Form.Control value={currentUser.email} disabled className="ps-input" style={{ opacity: 0.5 }} />
                    </Form.Group>
                  </Col>
                  <Col md={12}>
                    <Form.Group>
                      <Form.Label className="ps-label">Bio</Form.Label>
                      <Form.Control as="textarea" rows={3} name="bio" value={profile.bio}
                        onChange={handleProfileChange} placeholder="Tell us about yourself..."
                        className="ps-input" disabled={loading} />
                    </Form.Group>
                  </Col>
                </Row>
              </Card.Body>
            </Card>

            {/* Socials */}
            <Card className="ps-card mb-4">
              <Card.Header className="ps-card-header">
                <h5 className="mb-0"><i className="bi bi-controller me-2"></i>Social & Streaming</h5>
              </Card.Header>
              <Card.Body>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label className="ps-label">
                        <i className="bi bi-twitch me-1" style={{ color: '#9146ff' }}></i>Twitch Username
                      </Form.Label>
                      <Form.Control name="twitchUsername" value={profile.twitchUsername}
                        onChange={handleProfileChange} placeholder="your_twitch_name"
                        className="ps-input" disabled={loading} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label className="ps-label">
                        <i className="bi bi-discord me-1" style={{ color: '#5865F2' }}></i>Discord Tag
                      </Form.Label>
                      <Form.Control name="discordTag" value={profile.discordTag}
                        onChange={handleProfileChange} placeholder="username#1234"
                        className="ps-input" disabled={loading} />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label className="ps-label">
                        <i className="bi bi-youtube me-1" style={{ color: '#ff0000' }}></i>YouTube
                      </Form.Label>
                      <Form.Control name="youtubeChannel" value={profile.youtubeChannel}
                        onChange={handleProfileChange} placeholder="@YourChannel"
                        className="ps-input" disabled={loading} />
                    </Form.Group>
                  </Col>
                </Row>
              </Card.Body>
            </Card>

            <div className="d-flex justify-content-end mb-4">
              <Button className="ps-btn-primary" onClick={handleSaveProfile} disabled={loading}>
                {loading ? 'Saving...' : 'Save Profile'}
              </Button>
            </div>

            {/* Password */}
            {currentUser.providerData?.[0]?.providerId === 'password' && (
              <Card className="ps-card mb-4">
                <Card.Header className="ps-card-header">
                  <h5 className="mb-0"><i className="bi bi-shield-lock me-2"></i>Change Password</h5>
                </Card.Header>
                <Card.Body>
                  <Row className="g-3">
                    <Col md={12}>
                      <Form.Control type="password" placeholder="Current password"
                        value={passwordData.currentPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                        className="ps-input" disabled={loading} />
                    </Col>
                    <Col md={6}>
                      <Form.Control type="password" placeholder="New password"
                        value={passwordData.newPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                        className="ps-input" disabled={loading} />
                    </Col>
                    <Col md={6}>
                      <Form.Control type="password" placeholder="Confirm new password"
                        value={passwordData.confirmPassword}
                        onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                        className="ps-input" disabled={loading} />
                    </Col>
                  </Row>
                  <div className="d-flex justify-content-end mt-3">
                    <Button className="ps-btn-danger" onClick={handleChangePassword}
                      disabled={loading || !passwordData.currentPassword || !passwordData.newPassword}>
                      {loading ? 'Updating...' : 'Update Password'}
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            )}
          </Col>
        </Row>
      </Container>

      <style>{`
        .ps-page { background: #0a0a0a; min-height: 100vh; color: #f0f0f0; font-family: 'Outfit', sans-serif; }
        .ps-header { display: flex; align-items: center; gap: 20px; background: #111; border: 1px solid #1e1e1e; border-radius: 12px; padding: 24px 28px; }
        .ps-avatar-lg { width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg, #00d4ff, #0099cc); display: flex; align-items: center; justify-content: center; color: #000; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.5rem; flex-shrink: 0; }
        .ps-title { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.5rem; color: #f0f0f0; margin: 0; }
        .ps-email { color: #666; font-size: 0.9rem; margin: 2px 0 6px; }
        .ps-role-badge { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.65rem; letter-spacing: 1px; background: rgba(52,208,88,0.12) !important; color: #34d058 !important; border: 1px solid rgba(52,208,88,0.2); padding: 3px 10px; text-transform: uppercase; }
        .ps-card { background: #111 !important; border: 1px solid #1e1e1e !important; border-radius: 12px !important; }
        .ps-card-header { background: #0e0e0e !important; border-bottom: 1px solid #1e1e1e !important; color: #f0f0f0 !important; font-family: 'Rajdhani', sans-serif; padding: 16px 20px !important; }
        .ps-label { font-weight: 600; color: #aaa; font-size: 0.85rem; margin-bottom: 0.4rem; }
        .ps-input { background: #0a0a0a !important; border: 1px solid #222 !important; color: #f0f0f0 !important; border-radius: 8px; }
        .ps-input:focus { border-color: #00d4ff !important; box-shadow: 0 0 0 2px rgba(0,212,255,0.1) !important; }
        .ps-input::placeholder { color: #444 !important; }
        .ps-btn-primary { background: linear-gradient(135deg, #00d4ff, #0099cc) !important; border: none !important; color: #000 !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.95rem; letter-spacing: 0.5px; padding: 10px 28px; border-radius: 8px; text-transform: uppercase; }
        .ps-btn-primary:hover { box-shadow: 0 0 15px rgba(0,212,255,0.25); }
        .ps-btn-danger { background: rgba(255,62,62,0.1) !important; border: 1px solid rgba(255,62,62,0.25) !important; color: #ff6b6b !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; border-radius: 6px; padding: 8px 20px; }
        .ps-alert-danger { background: rgba(255,62,62,0.06) !important; border: 1px solid rgba(255,62,62,0.15) !important; color: #ff6b6b !important; border-radius: 8px; }
        .ps-alert-success { background: rgba(52,208,88,0.06) !important; border: 1px solid rgba(52,208,88,0.15) !important; color: #34d058 !important; border-radius: 8px; }
      `}</style>
    </div>
  );
};

export default ProfileSettings;
