// src/pages/Tournaments.jsx
import React, { useState, useEffect } from 'react';
import {
  Container,
  Card,
  Row,
  Col,
  Button,
  Badge,
  Form,
  InputGroup,
  Spinner,
  Alert,
  Nav
} from 'react-bootstrap';
import { useNavigate, Link } from 'react-router-dom';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';

const Tournaments = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [tournaments, setTournaments] = useState([]);
  const [myTournaments, setMyTournaments] = useState([]);
  const [registeredTournaments, setRegisteredTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGame, setFilterGame] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [activeTab, setActiveTab] = useState('all');

  useEffect(() => {
    loadTournaments();
  }, [currentUser]);

  const loadTournaments = async () => {
    try {
      setLoading(true);
      setError('');

      // Try to load public tournaments first; fall back to all tournaments
      let publicTournaments = [];
      try {
        publicTournaments = await tournamentService.getPublicTournaments(50);
      } catch (publicErr) {
        console.warn('Public tournaments query failed (index may be missing), falling back:', publicErr);
      }

      // If public query returned nothing, try a simpler query without the isPublic filter
      if (publicTournaments.length === 0) {
        try {
          const fallbackQuery = query(
            collection(db, 'tournaments'),
            limit(50)
          );
          const snapshot = await getDocs(fallbackQuery);
          snapshot.forEach((doc) => {
            publicTournaments.push({ id: doc.id, ...doc.data() });
          });
          // Sort client-side
          publicTournaments.sort((a, b) => {
            const aTime = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
            const bTime = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
            return bTime - aTime;
          });
        } catch (fallbackErr) {
          console.warn('Fallback tournaments query also failed:', fallbackErr);
        }
      }

      setTournaments(publicTournaments);

      // Only load user-specific data if logged in
      if (currentUser) {
        // Run independently — one failing shouldn't block the other
        try {
          const created = await tournamentService.getUserTournaments(currentUser.uid);
          setMyTournaments(created);
        } catch (e) { console.warn('getUserTournaments failed:', e); }

        try {
          const registered = await tournamentService.getUserRegistrations(currentUser.uid);
          setRegisteredTournaments(registered);
        } catch (e) { console.warn('getUserRegistrations failed:', e); }
      }
    } catch (err) {
      console.error('Error loading tournaments:', err);
      // Only set error if we have zero tournaments
      if (tournaments.length === 0) {
        setError('Unable to load tournaments right now.');
      }
    } finally {
      setLoading(false);
    }
  };

  const getFilteredTournaments = () => {
    let filtered = [];
    switch (activeTab) {
      case 'my': filtered = myTournaments; break;
      case 'registered': filtered = registeredTournaments; break;
      default: filtered = tournaments;
    }

    // Guest filter: only show upcoming/open/live tournaments within 3 weeks
    if (!currentUser && activeTab === 'all') {
      const now = new Date();
      const threeWeeksOut = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(t => {
        // Always show live tournaments
        if (t.status === 'in_progress') return true;
        // Hide completed and cancelled
        if (t.status === 'completed' || t.status === 'cancelled') return false;
        // Check start date within 3 weeks (or no date set = show it)
        if (!t.startDate) return true;
        const start = new Date(t.startDate);
        return start <= threeWeeksOut && start >= new Date(now.getTime() - 24 * 60 * 60 * 1000); // also hide if started more than 1 day ago
      });
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(t =>
        (t.name || '').toLowerCase().includes(term) ||
        (t.game || '').toLowerCase().includes(term)
      );
    }
    if (filterGame !== 'all') filtered = filtered.filter(t => t.game === filterGame);
    if (filterStatus !== 'all') filtered = filtered.filter(t => t.status === filterStatus);

    return filtered;
  };

  const getUniqueGames = () => {
    const games = new Set();
    tournaments.forEach(t => { if (t.game) games.add(t.game); });
    return Array.from(games).sort();
  };

  const getStatusConfig = (status) => {
    const map = {
      upcoming: { cls: 'tu-badge-upcoming', label: 'UPCOMING' },
      registration_open: { cls: 'tu-badge-open', label: 'OPEN' },
      in_progress: { cls: 'tu-badge-live', label: 'LIVE' },
      completed: { cls: 'tu-badge-done', label: 'COMPLETED' },
      cancelled: { cls: 'tu-badge-cancel', label: 'CANCELLED' }
    };
    return map[status] || map.upcoming;
  };

  // ─── Tournament Card ───
  const TournamentCard = ({ tournament }) => {
    const participantCount = tournament.registeredUsers?.length || tournament.participants?.length || 0;
    const maxParticipants = tournament.maxParticipants || '∞';
    const statusCfg = getStatusConfig(tournament.status);

    return (
      <Card
        className="tu-card h-100"
        onClick={() => navigate(`/tournament/${tournament.id}`)}
      >
        <Card.Body className="d-flex flex-column">
          <div className="d-flex justify-content-between align-items-start mb-2">
            <h5 className="tu-card-title mb-1">{tournament.name}</h5>
            <Badge className={`tu-badge ${statusCfg.cls}`}>
              {tournament.status === 'in_progress' && <span className="tu-live-dot me-1"></span>}
              {statusCfg.label}
            </Badge>
          </div>

          <div className="mb-2 d-flex gap-2 flex-wrap">
            {tournament.game && <Badge className="tu-tag">{tournament.game}</Badge>}
            {tournament.format && (
              <Badge className="tu-tag-dim">{tournament.format.replace('-', ' ').toUpperCase()}</Badge>
            )}
          </div>

          {tournament.description && (
            <p className="tu-desc">
              {tournament.description.length > 100
                ? tournament.description.substring(0, 100) + '...'
                : tournament.description}
            </p>
          )}

          <div className="mt-auto">
            <div className="d-flex justify-content-between mb-2">
              <small className="tu-meta">
                <i className="bi bi-calendar3 me-1"></i>
                {tournament.startDate
                  ? new Date(tournament.startDate).toLocaleDateString()
                  : 'TBD'}
              </small>
              <small className="tu-meta">
                <i className="bi bi-people-fill me-1"></i>
                {participantCount}/{maxParticipants}
              </small>
            </div>

            {tournament.prizePool && (
              <div className="mb-2">
                <small className="tu-meta">
                  <i className="bi bi-trophy me-1" style={{ color: '#ffc940' }}></i>
                  {tournament.prizePool}
                </small>
              </div>
            )}

            <div className="tu-bar">
              <div
                className="tu-bar-fill"
                style={{
                  width: `${Math.min(
                    (participantCount / (typeof maxParticipants === 'number' ? maxParticipants : 1)) * 100,
                    100
                  )}%`
                }}
              ></div>
            </div>
          </div>
        </Card.Body>
      </Card>
    );
  };

  // ─── Loading ───
  if (loading) {
    return (
      <div className="tu-page d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <Spinner animation="border" variant="info" />
      </div>
    );
  }

  const filteredTournaments = getFilteredTournaments();

  return (
    <div className="tu-page">
      <Container className="py-4">

        {/* Header */}
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
          <h1 className="tu-page-title mb-0">TOURNAMENTS</h1>
          {currentUser && (
            <Button className="tu-btn-primary" onClick={() => navigate('/create')}>
              <i className="bi bi-plus-circle me-2"></i>Create Tournament
            </Button>
          )}
        </div>

        {/* Error — only show if truly broken, not for guests */}
        {error && tournaments.length === 0 && (
          <Alert variant="warning" dismissible onClose={() => setError('')} className="tu-alert">
            {error}
          </Alert>
        )}

        {/* Tabs */}
        <div className="tu-tabs-wrap mb-4">
          <Nav className="tu-tabs">
            <Nav.Item>
              <Nav.Link
                className={`tu-tab ${activeTab === 'all' ? 'tu-tab-active' : ''}`}
                onClick={() => setActiveTab('all')}
              >
                All ({tournaments.length})
              </Nav.Link>
            </Nav.Item>
            {currentUser && (
              <>
                <Nav.Item>
                  <Nav.Link
                    className={`tu-tab ${activeTab === 'registered' ? 'tu-tab-active' : ''}`}
                    onClick={() => setActiveTab('registered')}
                  >
                    Registered ({registeredTournaments.length})
                  </Nav.Link>
                </Nav.Item>
                <Nav.Item>
                  <Nav.Link
                    className={`tu-tab ${activeTab === 'my' ? 'tu-tab-active' : ''}`}
                    onClick={() => setActiveTab('my')}
                  >
                    My Tournaments ({myTournaments.length})
                  </Nav.Link>
                </Nav.Item>
              </>
            )}
          </Nav>
        </div>

        {/* Filters */}
        <Row className="mb-4 g-3">
          <Col md={4}>
            <InputGroup className="tu-input-group">
              <InputGroup.Text className="tu-input-icon">
                <i className="bi bi-search"></i>
              </InputGroup.Text>
              <Form.Control
                type="text"
                placeholder="Search tournaments..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="tu-input"
              />
            </InputGroup>
          </Col>
          <Col md={4}>
            <Form.Select
              value={filterGame}
              onChange={(e) => setFilterGame(e.target.value)}
              className="tu-select"
            >
              <option value="all">All Games</option>
              {getUniqueGames().map(game => (
                <option key={game} value={game}>{game}</option>
              ))}
            </Form.Select>
          </Col>
          <Col md={4}>
            <Form.Select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="tu-select"
            >
              <option value="all">All Status</option>
              <option value="upcoming">Upcoming</option>
              <option value="registration_open">Registration Open</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </Form.Select>
          </Col>
        </Row>

        {/* Guest notice */}
        {!currentUser && (
          <div className="tu-guest-notice mb-4">
            <i className="bi bi-eye me-2"></i>
            Showing upcoming tournaments within the next 3 weeks.
            <Link to="/login" style={{ color: '#00d4ff', marginLeft: '6px' }}>Log in</Link> to see everything.
          </div>
        )}

        {/* Grid */}
        {filteredTournaments.length > 0 ? (
          <Row className="g-4">
            {filteredTournaments.map(tournament => (
              <Col key={tournament.id} lg={4} md={6}>
                <TournamentCard tournament={tournament} />
              </Col>
            ))}
          </Row>
        ) : (
          <div className="tu-empty">
            <i className="bi bi-trophy" style={{ fontSize: '2.5rem', color: '#333' }}></i>
            <h5 className="mt-3">
              {searchTerm || filterGame !== 'all' || filterStatus !== 'all'
                ? 'No tournaments match your filters.'
                : activeTab === 'registered'
                  ? 'You haven\'t registered for any tournaments yet.'
                  : activeTab === 'my'
                    ? 'You haven\'t created any tournaments yet.'
                    : 'No tournaments available yet.'}
            </h5>
            {activeTab === 'all' && !searchTerm && currentUser && (
              <Button className="tu-btn-primary mt-3" onClick={() => navigate('/create')}>
                Create the First Tournament
              </Button>
            )}
            {!currentUser && activeTab === 'all' && !searchTerm && (
              <p className="tu-meta mt-2">
                Showing upcoming tournaments within the next 3 weeks.{' '}
                <Link to="/login" style={{ color: '#00d4ff' }}>Log in</Link> to see all tournaments and create your own.
              </p>
            )}
          </div>
        )}
      </Container>

      {/* Scoped styles */}
      <style>{`
        .tu-page {
          background: #0d0d0d;
          min-height: 100vh;
          color: #f0f0f0;
          font-family: 'Outfit', 'Segoe UI', sans-serif;
        }
        .tu-page-title {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700;
          font-size: 2rem;
          letter-spacing: 2px;
          color: #f0f0f0;
        }
        .tu-btn-primary {
          background: linear-gradient(135deg, #00d4ff, #0099cc) !important;
          border: none !important;
          color: #000 !important;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700;
          font-size: 0.9rem;
          letter-spacing: 0.5px;
          padding: 10px 22px;
          border-radius: 6px;
          text-transform: uppercase;
          transition: all 0.2s ease;
        }
        .tu-btn-primary:hover {
          box-shadow: 0 0 20px rgba(0,212,255,0.25);
          transform: translateY(-1px);
        }
        .tu-alert {
          background: rgba(255,193,7,0.08);
          border: 1px solid rgba(255,193,7,0.2);
          color: #ffc940;
          border-radius: 8px;
        }

        /* Tabs */
        .tu-tabs-wrap {
          border-bottom: 1px solid #2a2a2a;
        }
        .tu-tabs { gap: 4px; }
        .tu-tab {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600;
          font-size: 0.9rem;
          letter-spacing: 0.5px;
          color: #666 !important;
          padding: 10px 18px;
          border-radius: 6px 6px 0 0;
          border: 1px solid transparent;
          border-bottom: none;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        .tu-tab:hover { color: #ccc !important; background: rgba(255,255,255,0.02); }
        .tu-tab-active {
          color: #00d4ff !important;
          background: #151515 !important;
          border-color: #2a2a2a !important;
        }

        /* Filters */
        .tu-input-group .tu-input-icon {
          background: #1a1a1a;
          border: 1px solid #2a2a2a;
          border-right: none;
          color: #666;
        }
        .tu-input, .tu-select {
          background: #1a1a1a !important;
          border: 1px solid #2a2a2a !important;
          color: #f0f0f0 !important;
          border-radius: 6px;
          font-size: 0.9rem;
        }
        .tu-input:focus, .tu-select:focus {
          border-color: #00d4ff !important;
          box-shadow: 0 0 0 2px rgba(0,212,255,0.1) !important;
        }

        /* Cards */
        .tu-card {
          background: #151515 !important;
          border: 1px solid #2a2a2a !important;
          border-radius: 10px !important;
          cursor: pointer;
          transition: all 0.25s ease;
          color: #f0f0f0 !important;
        }
        .tu-card:hover {
          border-color: #3a3a3a !important;
          transform: translateY(-3px);
          box-shadow: 0 8px 25px rgba(0,0,0,0.3);
        }
        .tu-card-title {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700;
          font-size: 1.1rem;
          color: #f0f0f0;
        }
        .tu-badge {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700;
          font-size: 0.65rem;
          letter-spacing: 1px;
          padding: 3px 8px;
          border-radius: 4px;
        }
        .tu-badge-upcoming {
          background: rgba(0,212,255,0.12) !important;
          color: #00d4ff !important;
          border: 1px solid rgba(0,212,255,0.2);
        }
        .tu-badge-open {
          background: rgba(52,208,88,0.12) !important;
          color: #34d058 !important;
          border: 1px solid rgba(52,208,88,0.2);
        }
        .tu-badge-live {
          background: rgba(52,208,88,0.12) !important;
          color: #34d058 !important;
          border: 1px solid rgba(52,208,88,0.2);
        }
        .tu-badge-done {
          background: rgba(255,255,255,0.04) !important;
          color: #666 !important;
          border: 1px solid #2a2a2a;
        }
        .tu-badge-cancel {
          background: rgba(255,62,62,0.1) !important;
          color: #ff3e3e !important;
          border: 1px solid rgba(255,62,62,0.2);
        }
        .tu-live-dot {
          display: inline-block;
          width: 5px; height: 5px;
          border-radius: 50%;
          background: #34d058;
          animation: tuPulse 1.5s infinite;
        }
        @keyframes tuPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        .tu-tag {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600;
          font-size: 0.7rem;
          letter-spacing: 0.5px;
          background: rgba(0,212,255,0.1) !important;
          color: #00d4ff !important;
          border: 1px solid rgba(0,212,255,0.15);
          padding: 2px 8px;
          border-radius: 4px;
        }
        .tu-tag-dim {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600;
          font-size: 0.65rem;
          letter-spacing: 0.5px;
          background: rgba(255,255,255,0.03) !important;
          color: #666 !important;
          border: 1px solid #2a2a2a;
          padding: 2px 8px;
          border-radius: 4px;
        }
        .tu-desc {
          font-size: 0.85rem;
          color: #777;
          line-height: 1.5;
          margin-bottom: 0.75rem;
        }
        .tu-meta {
          color: #666;
          font-size: 0.8rem;
        }
        .tu-bar {
          height: 3px;
          background: #2a2a2a;
          border-radius: 2px;
          overflow: hidden;
        }
        .tu-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, #00d4ff, #ffc940);
          border-radius: 2px;
          transition: width 0.4s ease;
        }
        .tu-empty {
          text-align: center;
          padding: 4rem 2rem;
          background: #151515;
          border: 1px dashed #2a2a2a;
          border-radius: 12px;
          color: #999;
        }
        .tu-empty h5 {
          font-family: 'Rajdhani', sans-serif;
          font-weight: 600;
          color: #999;
        }
        .tu-guest-notice {
          font-size: 0.85rem;
          color: #888;
          padding: 10px 16px;
          background: rgba(0,212,255,0.04);
          border: 1px solid rgba(0,212,255,0.1);
          border-radius: 8px;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 500;
          letter-spacing: 0.3px;
        }
      `}</style>
    </div>
  );
};

export default Tournaments;
