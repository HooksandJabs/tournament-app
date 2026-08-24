// src/pages/Home.jsx
import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Badge } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import './Home.css';

const Home = () => {
  const [featuredTournaments, setFeaturedTournaments] = useState([]);
  const [stats, setStats] = useState({ tournaments: 0, players: 0, matches: 0 });

  useEffect(() => {
    loadFeaturedTournaments();
  }, []);

  const loadFeaturedTournaments = async () => {
    try {
      const q = query(
        collection(db, 'tournaments'),
        limit(4)
      );
      const snapshot = await getDocs(q);
      const tournaments = [];
      snapshot.forEach((doc) => {
        tournaments.push({ id: doc.id, ...doc.data() });
      });
      // Sort client-side (newest first)
      tournaments.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
        const bTime = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
        return bTime - aTime;
      });
      setFeaturedTournaments(tournaments);

      // Calculate stats
      let totalPlayers = 0;
      let totalMatches = 0;
      tournaments.forEach(t => {
        totalPlayers += t.participants?.length || 0;
        if (t.bracket?.rounds) {
          t.bracket.rounds.forEach(r => {
            totalMatches += r.matches?.filter(m => m.status === 'completed').length || 0;
          });
        }
      });
      setStats({ tournaments: tournaments.length, players: totalPlayers, matches: totalMatches });
    } catch (err) {
      console.error('Error loading featured tournaments:', err);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'in_progress': return 'esports-live';
      case 'upcoming': return 'esports-upcoming';
      case 'completed': return 'esports-completed';
      default: return 'esports-upcoming';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'in_progress': return 'LIVE';
      case 'upcoming': return 'UPCOMING';
      case 'completed': return 'COMPLETED';
      default: return status?.toUpperCase() || 'UPCOMING';
    }
  };

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-grid-bg"></div>
        <div className="hero-glow hero-glow-1"></div>
        <div className="hero-glow hero-glow-2"></div>
        <div className="hero-scanline"></div>

        <Container className="hero-container position-relative">
          <Row className="align-items-center min-vh-85">
            <Col lg={7} className="mb-5 mb-lg-0">
              <div className="hero-content">
                <div className="hero-badge mb-4">
                  <span className="hero-badge-dot"></span>
                  <span>TOURNAMENT PLATFORM</span>
                </div>

                <h1 className="hero-title">
                  COMPETE.
                  <br />
                  <span className="hero-title-accent">STREAM.</span>
                  <br />
                  DOMINATE.
                </h1>

                <p className="hero-subtitle">
                  No more manual reporting. Create brackets, stream matches live via Twitch,
                  and let the results speak for themselves. Professional tournament management
                  the way it should be.
                </p>

                <div className="hero-actions">
                  <Button
                    as={Link}
                    to="/tournaments"
                    className="btn-hero-primary"
                    size="lg"
                  >
                    <i className="bi bi-trophy me-2"></i>
                    Browse Tournaments
                  </Button>
                  <Button
                    as={Link}
                    to="/create"
                    className="btn-hero-outline"
                    size="lg"
                  >
                    <i className="bi bi-plus-circle me-2"></i>
                    Create Tournament
                  </Button>
                </div>

                {/* Live Stats Bar */}
                <div className="hero-stats">
                  <div className="hero-stat">
                    <span className="hero-stat-number">{stats.tournaments || '—'}</span>
                    <span className="hero-stat-label">Tournaments</span>
                  </div>
                  <div className="hero-stat-divider"></div>
                  <div className="hero-stat">
                    <span className="hero-stat-number">{stats.players || '—'}</span>
                    <span className="hero-stat-label">Players</span>
                  </div>
                  <div className="hero-stat-divider"></div>
                  <div className="hero-stat">
                    <span className="hero-stat-number">{stats.matches || '—'}</span>
                    <span className="hero-stat-label">Matches Played</span>
                  </div>
                </div>
              </div>
            </Col>

            <Col lg={5}>
              <div className="hero-visual">
                <div className="hero-bracket-preview">
                  <div className="bracket-line bl-1"></div>
                  <div className="bracket-line bl-2"></div>
                  <div className="bracket-line bl-3"></div>
                  <div className="bracket-node bn-1">
                    <span className="node-label">Player 1</span>
                    <span className="node-score">3</span>
                  </div>
                  <div className="bracket-node bn-2">
                    <span className="node-label">Player 2</span>
                    <span className="node-score">1</span>
                  </div>
                  <div className="bracket-node bn-3">
                    <span className="node-label">Player 3</span>
                    <span className="node-score">2</span>
                  </div>
                  <div className="bracket-node bn-4">
                    <span className="node-label">Player 4</span>
                    <span className="node-score">0</span>
                  </div>
                  <div className="bracket-node bn-semi-1 node-active">
                    <span className="node-label">Player 1</span>
                    <span className="node-vs">VS</span>
                  </div>
                  <div className="bracket-node bn-semi-2">
                    <span className="node-label">Player 3</span>
                    <span className="node-vs">VS</span>
                  </div>
                  <div className="bracket-node bn-final node-champion">
                    <i className="bi bi-trophy-fill"></i>
                    <span className="node-label">FINALS</span>
                  </div>
                  <div className="bracket-pulse"></div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <Container>
          <div className="section-header text-center mb-5">
            <h2 className="section-title">
              WHY <span className="text-accent-cyan">TOURNY UP</span>?
            </h2>
            <div className="section-divider mx-auto"></div>
          </div>

          <Row className="g-4">
            <Col md={4}>
              <div className="feature-card">
                <div className="feature-icon-wrap">
                  <i className="bi bi-diagram-3"></i>
                </div>
                <h3 className="feature-title">Auto Brackets</h3>
                <p className="feature-text">
                  Single elimination, double elimination, round-robin, or Swiss —
                  brackets generate instantly with proper seeding and BYE handling.
                </p>
                <div className="feature-tag">BRACKET ENGINE</div>
              </div>
            </Col>
            <Col md={4}>
              <div className="feature-card feature-card-highlight">
                <div className="feature-icon-wrap">
                  <i className="bi bi-broadcast"></i>
                </div>
                <h3 className="feature-title">Live Streaming</h3>
                <p className="feature-text">
                  Twitch integration built in. Referees monitor live streams,
                  scores update in real-time, and viewers follow every match.
                </p>
                <div className="feature-tag tag-live">
                  <span className="live-dot"></span> TWITCH INTEGRATED
                </div>
              </div>
            </Col>
            <Col md={4}>
              <div className="feature-card">
                <div className="feature-icon-wrap">
                  <i className="bi bi-shield-check"></i>
                </div>
                <h3 className="feature-title">Referee Tools</h3>
                <p className="feature-text">
                  Dedicated referee dashboard with multi-stream monitoring,
                  violation logging, and instant match result reporting.
                </p>
                <div className="feature-tag">FAIR PLAY</div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Featured Tournaments */}
      <section className="tournaments-section">
        <Container>
          <div className="section-header text-center mb-5">
            <h2 className="section-title">
              FEATURED <span className="text-accent-gold">TOURNAMENTS</span>
            </h2>
            <div className="section-divider mx-auto"></div>
          </div>

          {featuredTournaments.length > 0 ? (
            <Row className="g-4">
              {featuredTournaments.map((tournament) => (
                <Col md={6} lg={3} key={tournament.id}>
                  <Card
                    className="tournament-card h-100"
                    as={Link}
                    to={`/tournament/${tournament.id}`}
                    style={{ textDecoration: 'none' }}
                  >
                    <Card.Body className="d-flex flex-column">
                      <div className="d-flex justify-content-between align-items-start mb-3">
                        <Badge className={`status-badge ${getStatusColor(tournament.status)}`}>
                          {tournament.status === 'in_progress' && <span className="live-dot me-1"></span>}
                          {getStatusLabel(tournament.status)}
                        </Badge>
                        <Badge className="format-badge">
                          {tournament.format?.replace('-', ' ').toUpperCase() || 'TBD'}
                        </Badge>
                      </div>

                      <h4 className="tournament-name">{tournament.name}</h4>

                      {tournament.game && (
                        <div className="tournament-game mb-2">
                          <i className="bi bi-controller me-2"></i>
                          {tournament.game}
                        </div>
                      )}

                      <div className="mt-auto">
                        <div className="tournament-meta">
                          <div className="meta-item">
                            <i className="bi bi-people-fill"></i>
                            <span>{tournament.participants?.length || 0} / {tournament.maxParticipants || '∞'}</span>
                          </div>
                          <div className="meta-item">
                            <i className="bi bi-calendar3"></i>
                            <span>
                              {tournament.startDate
                                ? new Date(tournament.startDate).toLocaleDateString()
                                : 'TBD'}
                            </span>
                          </div>
                        </div>

                        <div className="tournament-bar">
                          <div
                            className="tournament-bar-fill"
                            style={{
                              width: `${Math.min(
                                ((tournament.participants?.length || 0) / (tournament.maxParticipants || 1)) * 100,
                                100
                              )}%`
                            }}
                          ></div>
                        </div>
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              ))}
            </Row>
          ) : (
            <div className="no-tournaments-cta text-center py-5">
              <i className="bi bi-trophy" style={{ fontSize: '3rem', color: 'var(--accent-gold)' }}></i>
              <h4 className="mt-3 text-light">No tournaments yet</h4>
              <p className="text-muted mb-4">Be the first to create one and start competing.</p>
              <Button as={Link} to="/create" className="btn-hero-primary">
                Create First Tournament
              </Button>
            </div>
          )}

          {featuredTournaments.length > 0 && (
            <div className="text-center mt-5">
              <Button as={Link} to="/tournaments" className="btn-hero-outline" size="lg">
                View All Tournaments <i className="bi bi-arrow-right ms-2"></i>
              </Button>
            </div>
          )}
        </Container>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="cta-glow"></div>
        <Container className="position-relative">
          <div className="cta-content text-center">
            <h2 className="cta-title">READY TO COMPETE?</h2>
            <p className="cta-subtitle">
              Join the platform built for competitive gaming. Create a tournament,
              register your team, and let the brackets decide.
            </p>
            <div className="cta-actions">
              <Button as={Link} to="/register" className="btn-hero-primary" size="lg">
                <i className="bi bi-person-plus me-2"></i>
                Sign Up Free
              </Button>
              <Button as={Link} to="/login" className="btn-hero-outline" size="lg">
                Log In
              </Button>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
};

export default Home;
