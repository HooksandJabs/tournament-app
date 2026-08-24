// src/components/layout/Navbar.jsx
import React, { useState } from 'react';
import { Navbar, Container, Nav, Button, Badge } from 'react-bootstrap';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/useAuth';

const NavigationBar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  // Safely try to get auth - may use different context depending on setup
  let user = null;
  let isAdmin = false;
  let logout = null;
  try {
    const auth = useAuth();
    user = auth.user || auth.currentUser || null;
    isAdmin = auth.isAdmin || false;
    logout = auth.logout || auth.signOut || null;
  } catch (e) {
    // Auth context not available
  }

  const isActive = (path) => location.pathname === path;

  const handleLogout = async () => {
    try {
      if (logout) await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const navLinkStyle = (path) => ({
    color: isActive(path) ? '#00d4ff' : '#8892b0',
    fontFamily: "'Outfit', sans-serif",
    fontWeight: isActive(path) ? '700' : '500',
    fontSize: '0.82rem',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '22px 16px',
    transition: 'all 0.2s ease',
    position: 'relative',
    textDecoration: 'none',
    borderBottom: isActive(path) ? '2px solid #00d4ff' : '2px solid transparent'
  });

  return (
    <Navbar
      expand="lg"
      expanded={expanded}
      onToggle={() => setExpanded(!expanded)}
      style={{
        background: 'linear-gradient(90deg, #0a0a14 0%, #12121f 50%, #0a0a14 100%)',
        borderBottom: '1px solid rgba(0, 212, 255, 0.12)',
        backdropFilter: 'blur(12px)',
        padding: 0,
        minHeight: '64px',
        zIndex: 1000
      }}
      variant="dark"
    >
      <Container>
        {/* Brand */}
        <Navbar.Brand
          as={Link}
          to="/"
          onClick={() => setExpanded(false)}
          style={{
            fontFamily: "'Rajdhani', sans-serif",
            fontWeight: '700',
            fontSize: '1.5rem',
            letterSpacing: '0.1em',
            background: 'linear-gradient(135deg, #00d4ff, #00c853)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            padding: '8px 0'
          }}
        >
          TOURNY UP
        </Navbar.Brand>

        {/* Mobile Toggle */}
        <Navbar.Toggle
          aria-controls="main-navbar"
          style={{
            border: '1px solid rgba(255,255,255,0.1)',
            padding: '6px 10px'
          }}
        />

        <Navbar.Collapse id="main-navbar">
          <Nav className="ms-auto align-items-lg-center">
            <Nav.Link
              as={Link}
              to="/tournaments"
              onClick={() => setExpanded(false)}
              style={navLinkStyle('/tournaments')}
            >
              Tournaments
            </Nav.Link>

            <Nav.Link
              as={Link}
              to="/about"
              onClick={() => setExpanded(false)}
              style={navLinkStyle('/about')}
            >
              About
            </Nav.Link>

            {user && (
              <>
                <Nav.Link
                  as={Link}
                  to="/structure"
                  onClick={() => setExpanded(false)}
                  style={navLinkStyle('/structure')}
                >
                  Structure
                </Nav.Link>

                <Nav.Link
                  as={Link}
                  to="/bracket"
                  onClick={() => setExpanded(false)}
                  style={navLinkStyle('/bracket')}
                >
                  Brackets
                </Nav.Link>

                <Nav.Link
                  as={Link}
                  to="/dashboard"
                  onClick={() => setExpanded(false)}
                  style={navLinkStyle('/dashboard')}
                >
                  Dashboard
                </Nav.Link>

                {isAdmin && (
                  <Nav.Link
                    as={Link}
                    to="/admin"
                    onClick={() => setExpanded(false)}
                    style={{
                      ...navLinkStyle('/admin'),
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px'
                    }}
                  >
                    Admin
                    <span style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: '#00c853',
                      display: 'inline-block',
                      boxShadow: '0 0 6px rgba(0,200,83,0.5)'
                    }} />
                  </Nav.Link>
                )}
              </>
            )}

            {/* Auth Button */}
            <div className="ms-lg-3 my-2 my-lg-0">
              {user ? (
                <Button
                  onClick={handleLogout}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(255,82,82,0.4)',
                    color: '#ff5252',
                    borderRadius: '8px',
                    fontFamily: "'Outfit', sans-serif",
                    fontWeight: '600',
                    fontSize: '0.82rem',
                    letterSpacing: '0.04em',
                    padding: '8px 20px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(255,82,82,0.1)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Logout
                </Button>
              ) : (
                <Button
                  as={Link}
                  to="/login"
                  onClick={() => setExpanded(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid rgba(0,212,255,0.4)',
                    color: '#00d4ff',
                    borderRadius: '8px',
                    fontFamily: "'Outfit', sans-serif",
                    fontWeight: '600',
                    fontSize: '0.82rem',
                    letterSpacing: '0.04em',
                    padding: '8px 20px',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = 'rgba(0,212,255,0.08)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  Login
                </Button>
              )}
            </div>
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
};

export default NavigationBar;
