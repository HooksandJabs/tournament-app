// src/pages/AdminSetup.jsx
// Temporary page to help set up the first admin user
// Remove or protect this page after initial setup!

import React, { useState } from 'react';
import { Container, Card, Button, Alert, Form } from 'react-bootstrap';
import { useAuth } from '../context/AuthContext';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase/config';

const AdminSetup = () => {
  const { currentUser } = useAuth();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [userInfo, setUserInfo] = useState(null);
  const [secretCode, setSecretCode] = useState('');

  // Secret code to prevent unauthorized access
  // Change this to something secure!
  const SETUP_SECRET = 'tournyup2024';

  const checkCurrentUser = async () => {
    if (!currentUser) {
      setError('You must be logged in first');
      return;
    }

    try {
      setLoading(true);
      const docRef = doc(db, 'users', currentUser.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setUserInfo(docSnap.data());
        setStatus(`Current role: ${docSnap.data().role || 'none'}`);
      } else {
        setUserInfo(null);
        setStatus('No user profile found in Firestore');
      }
    } catch (err) {
      setError(`Error checking user: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const makeAdmin = async () => {
    if (!currentUser) {
      setError('You must be logged in first');
      return;
    }

    if (secretCode !== SETUP_SECRET) {
      setError('Invalid secret code');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const docRef = doc(db, 'users', currentUser.uid);
      
      await setDoc(docRef, {
        email: currentUser.email,
        displayName: currentUser.displayName || currentUser.email?.split('@')[0] || 'Admin',
        role: 'admin',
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
        },
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp()
      }, { merge: true });

      setStatus('Successfully set as admin! Refresh the page and go to /admin');
      setUserInfo({ role: 'admin' });
    } catch (err) {
      setError(`Error setting admin: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const initializeSettings = async () => {
    if (secretCode !== SETUP_SECRET) {
      setError('Invalid secret code');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const settingsRef = doc(db, 'settings', 'permissions');
      
      await setDoc(settingsRef, {
        roles: {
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
          }
        },
        updatedAt: serverTimestamp()
      });

      setStatus('Settings initialized successfully!');
    } catch (err) {
      setError(`Error initializing settings: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="py-5">
      <Card className="shadow">
        <Card.Header className="bg-warning">
          <h4 className="mb-0">⚠️ Admin Setup (Remove after use!)</h4>
        </Card.Header>
        <Card.Body>
          <Alert variant="warning">
            <strong>Security Warning:</strong> This page should be removed or protected after initial setup.
            It allows setting up the first admin user.
          </Alert>

          {error && <Alert variant="danger">{error}</Alert>}
          {status && <Alert variant="info">{status}</Alert>}

          <div className="mb-4">
            <h5>Current User Info:</h5>
            {currentUser ? (
              <ul>
                <li><strong>UID:</strong> {currentUser.uid}</li>
                <li><strong>Email:</strong> {currentUser.email}</li>
                <li><strong>Display Name:</strong> {currentUser.displayName || 'Not set'}</li>
                {userInfo && <li><strong>Current Role:</strong> {userInfo.role || 'none'}</li>}
              </ul>
            ) : (
              <p className="text-danger">Not logged in. Please log in first.</p>
            )}
          </div>

          <Form.Group className="mb-3">
            <Form.Label>Secret Code</Form.Label>
            <Form.Control
              type="password"
              placeholder="Enter setup secret code"
              value={secretCode}
              onChange={(e) => setSecretCode(e.target.value)}
            />
            <Form.Text className="text-muted">
              Default: tournyup2024 (change this in the code for security)
            </Form.Text>
          </Form.Group>

          <div className="d-flex gap-2 flex-wrap">
            <Button 
              variant="info" 
              onClick={checkCurrentUser}
              disabled={loading || !currentUser}
            >
              {loading ? 'Checking...' : 'Check My Status'}
            </Button>

            <Button 
              variant="danger" 
              onClick={makeAdmin}
              disabled={loading || !currentUser || !secretCode}
            >
              {loading ? 'Setting...' : 'Make Me Admin'}
            </Button>

            <Button 
              variant="primary" 
              onClick={initializeSettings}
              disabled={loading || !secretCode}
            >
              {loading ? 'Initializing...' : 'Initialize Role Settings'}
            </Button>
          </div>

          <hr className="my-4" />

          <h5>Manual Setup (if buttons don't work):</h5>
          <p>Go to Firebase Console → Firestore Database → Create these documents:</p>
          
          <Card className="bg-light mb-3">
            <Card.Body>
              <strong>Collection:</strong> users<br />
              <strong>Document ID:</strong> {currentUser?.uid || '[your-user-id]'}<br />
              <strong>Fields:</strong>
              <pre className="mt-2 p-2 bg-white border rounded">
{`{
  "email": "${currentUser?.email || 'your@email.com'}",
  "displayName": "${currentUser?.displayName || 'Admin'}",
  "role": "admin",
  "createdAt": [timestamp],
  "updatedAt": [timestamp]
}`}
              </pre>
            </Card.Body>
          </Card>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default AdminSetup;
