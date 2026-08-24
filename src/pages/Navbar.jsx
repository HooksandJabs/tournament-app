// src/components/layout/Navbar.jsx
import React from 'react';
import { Navbar, Container, Nav, Button, Badge } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const NavigationBar = () => {
  const { currentUser, userProfile, getDisplayName, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const isAdmin = userProfile?.role === 'admin';

  return (
    <Navbar expand="lg" className="nb-bar py-2">
      <Container>
        <Navbar.Brand as={Link} to="/" className="nb-brand">TOURNY UP</Navbar.Brand>
        <Navbar.Toggle aria-controls="main-nav" className="nb-toggle" />
        <Navbar.Collapse id="main-nav">
          <Nav className="ms-auto align-items-lg-center">
            <Nav.Link as={Link} to="/tournaments" className="nb-link">TOURNAMENTS</Nav.Link>
            <Nav.Link as={Link} to="/about" className="nb-link">ABOUT</Nav.Link>

            {currentUser ? (
              <>
                <Nav.Link as={Link} to="/structure" className="nb-link">STRUCTURE</Nav.Link>
                <Nav.Link as={Link} to="/bracket" className="nb-link">BRACKETS</Nav.Link>
                <Nav.Link as={Link} to="/dashboard" className="nb-link">DASHBOARD</Nav.Link>

                {isAdmin && (
                  <Nav.Link as={Link} to="/admin" className="nb-link">
                    ADMIN <span className="nb-admin-dot"></span>
                  </Nav.Link>
                )}

                {/* User display name */}
                <Nav.Link as={Link} to="/ProfileSettings" className="nb-user">
                  <span className="nb-avatar">
                    {(getDisplayName()).charAt(0).toUpperCase()}
                  </span>
                  <span className="nb-username">{getDisplayName()}</span>
                </Nav.Link>

                <Button className="nb-logout" onClick={handleLogout}>
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Nav.Link as={Link} to="/login" className="nb-link">LOGIN</Nav.Link>
                <Button as={Link} to="/register" className="nb-signup">
                  Sign Up
                </Button>
              </>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>

      <style>{`
        .nb-bar { background: #0d0d0d !important; border-bottom: 1px solid #1e1e1e; }
        .nb-brand { font-family: 'Rajdhani', sans-serif !important; font-weight: 700 !important; font-size: 1.4rem !important; color: #00d4ff !important; letter-spacing: 1px; }
        .nb-brand:hover { color: #33dfff !important; }
        .nb-toggle { border-color: #333 !important; }
        .nb-toggle .navbar-toggler-icon { filter: invert(0.7); }
        .nb-link { font-family: 'Rajdhani', sans-serif !important; font-weight: 600 !important; font-size: 0.85rem !important; color: #999 !important; letter-spacing: 1px; padding: 8px 14px !important; transition: color 0.2s; }
        .nb-link:hover { color: #f0f0f0 !important; }
        .nb-admin-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #34d058; margin-left: 4px; vertical-align: middle; }

        .nb-user { display: flex !important; align-items: center; gap: 8px; padding: 4px 12px !important; margin: 0 8px; text-decoration: none !important; border-radius: 8px; transition: background 0.2s; }
        .nb-user:hover { background: rgba(255,255,255,0.04); }
        .nb-avatar { width: 30px; height: 30px; border-radius: 50%; background: linear-gradient(135deg, #00d4ff, #0099cc); display: flex; align-items: center; justify-content: center; color: #000; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; flex-shrink: 0; }
        .nb-username { font-family: 'Rajdhani', sans-serif; font-weight: 600; font-size: 0.85rem; color: #e0e0e0 !important; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        .nb-logout { background: transparent !important; border: 1px solid #ff3e3e !important; color: #ff3e3e !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.8rem; letter-spacing: 0.5px; padding: 6px 16px; border-radius: 6px; margin-left: 8px; transition: all 0.2s; }
        .nb-logout:hover { background: #ff3e3e !important; color: #000 !important; }

        .nb-signup { background: linear-gradient(135deg, #00d4ff, #0099cc) !important; border: none !important; color: #000 !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.8rem; letter-spacing: 0.5px; padding: 6px 16px; border-radius: 6px; margin-left: 8px; }
        .nb-signup:hover { box-shadow: 0 0 12px rgba(0,212,255,0.3); }

        @media (max-width: 991px) {
          .nb-user { margin: 8px 0; }
          .nb-logout, .nb-signup { margin: 8px 0; width: fit-content; }
        }
      `}</style>
    </Navbar>
  );
};

export default NavigationBar;
