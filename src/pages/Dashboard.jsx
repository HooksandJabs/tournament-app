// src/pages/Dashboard.jsx
import React, { useState, useEffect } from 'react';
import { Container, Card, Row, Col, Button, Badge, Spinner } from 'react-bootstrap';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';

const Dashboard = () => {
  const { currentUser, userProfile, getDisplayName } = useAuth();
  const navigate = useNavigate();
  const [myTournaments, setMyTournaments] = useState([]);
  const [registeredTournaments, setRegisteredTournaments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser) loadData();
  }, [currentUser]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [created, registered] = await Promise.allSettled([
        tournamentService.getUserTournaments(currentUser.uid),
        tournamentService.getUserRegistrations(currentUser.uid)
      ]);
      if (created.status === 'fulfilled') setMyTournaments(created.value);
      if (registered.status === 'fulfilled') setRegisteredTournaments(registered.value);
    } catch (e) { console.warn('Dashboard load error:', e); }
    finally { setLoading(false); }
  };

  const statusColor = (s) => {
    const m = { upcoming: '#00d4ff', in_progress: '#34d058', completed: '#666', cancelled: '#ff3e3e' };
    return m[s] || '#666';
  };

  return (
    <div className="db-page">
      <Container className="py-4">
        {/* Header */}
        <div className="db-header mb-4">
          <div className="d-flex align-items-center gap-3">
            <div className="db-avatar">{getDisplayName().charAt(0).toUpperCase()}</div>
            <div>
              <h2 className="db-title">Welcome, {getDisplayName()}</h2>
              <p className="db-subtitle">{currentUser?.email}</p>
            </div>
          </div>
          <div className="d-flex gap-2 flex-wrap mt-3 mt-md-0">
            <Button className="db-btn-primary" onClick={() => navigate('/create')}>
              <i className="bi bi-plus-circle me-2"></i>Create Tournament
            </Button>
            <Button className="db-btn-outline" onClick={() => navigate('/ProfileSettings')}>
              <i className="bi bi-gear me-2"></i>Settings
            </Button>
          </div>
        </div>

        {/* Stats */}
        <Row className="g-3 mb-4">
          <Col sm={6} md={3}>
            <div className="db-stat-card">
              <span className="db-stat-num" style={{ color: '#00d4ff' }}>{myTournaments.length}</span>
              <span className="db-stat-lbl">Created</span>
            </div>
          </Col>
          <Col sm={6} md={3}>
            <div className="db-stat-card">
              <span className="db-stat-num" style={{ color: '#34d058' }}>{registeredTournaments.length}</span>
              <span className="db-stat-lbl">Registered</span>
            </div>
          </Col>
          <Col sm={6} md={3}>
            <div className="db-stat-card">
              <span className="db-stat-num" style={{ color: '#ffc940' }}>
                {myTournaments.filter(t => t.status === 'in_progress').length}
              </span>
              <span className="db-stat-lbl">Live Now</span>
            </div>
          </Col>
          <Col sm={6} md={3}>
            <div className="db-stat-card">
              <span className="db-stat-num">{userProfile?.twitchUsername ? '✓' : '—'}</span>
              <span className="db-stat-lbl">Twitch Linked</span>
            </div>
          </Col>
        </Row>

        {loading ? (
          <div className="text-center py-5"><Spinner animation="border" variant="info" /></div>
        ) : (
          <Row className="g-4">
            {/* My Tournaments */}
            <Col lg={6}>
              <Card className="db-card">
                <Card.Header className="db-card-header">
                  <h5 className="mb-0">My Tournaments</h5>
                </Card.Header>
                <Card.Body>
                  {myTournaments.length > 0 ? (
                    <div className="d-flex flex-column gap-2">
                      {myTournaments.slice(0, 5).map(t => (
                        <div key={t.id} className="db-tournament-row" onClick={() => navigate(`/tournament/${t.id}`)}>
                          <div>
                            <div className="db-t-name">{t.name}</div>
                            <small className="db-t-meta">{t.game} • {t.participants?.length || 0} players</small>
                          </div>
                          <Badge style={{ background: statusColor(t.status) + '20', color: statusColor(t.status), border: `1px solid ${statusColor(t.status)}40`, fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: '0.65rem', letterSpacing: '0.5px', padding: '3px 8px' }}>
                            {t.status?.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="db-empty">
                      <p>You haven't created any tournaments yet.</p>
                      <Button className="db-btn-primary btn-sm" onClick={() => navigate('/create')}>Create One</Button>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>

            {/* Registered Tournaments */}
            <Col lg={6}>
              <Card className="db-card">
                <Card.Header className="db-card-header">
                  <h5 className="mb-0">Registered In</h5>
                </Card.Header>
                <Card.Body>
                  {registeredTournaments.length > 0 ? (
                    <div className="d-flex flex-column gap-2">
                      {registeredTournaments.slice(0, 5).map(t => (
                        <div key={t.id} className="db-tournament-row" onClick={() => navigate(`/tournament/${t.id}`)}>
                          <div>
                            <div className="db-t-name">{t.name}</div>
                            <small className="db-t-meta">{t.game} • {t.startDate ? new Date(t.startDate).toLocaleDateString() : 'TBD'}</small>
                          </div>
                          <Badge style={{ background: statusColor(t.status) + '20', color: statusColor(t.status), border: `1px solid ${statusColor(t.status)}40`, fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: '0.65rem', letterSpacing: '0.5px', padding: '3px 8px' }}>
                            {t.status?.replace('_', ' ').toUpperCase()}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="db-empty">
                      <p>You haven't registered for any tournaments.</p>
                      <Button className="db-btn-outline btn-sm" onClick={() => navigate('/tournaments')}>Browse</Button>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Col>

            {/* Quick Actions */}
            <Col lg={12}>
              <Card className="db-card">
                <Card.Header className="db-card-header"><h5 className="mb-0">Quick Actions</h5></Card.Header>
                <Card.Body>
                  <div className="d-flex gap-2 flex-wrap">
                    <Button className="db-btn-outline" onClick={() => navigate('/tournaments')}>
                      <i className="bi bi-trophy me-2"></i>Browse Tournaments
                    </Button>
                    <Button className="db-btn-outline" onClick={() => navigate('/structure')}>
                      <i className="bi bi-diagram-3 me-2"></i>Tournament Structure
                    </Button>
                    <Button className="db-btn-outline" onClick={() => navigate('/streamsetup')}>
                      <i className="bi bi-broadcast me-2"></i>Stream Setup
                    </Button>
                    <Button className="db-btn-outline" onClick={() => navigate('/ProfileSettings')}>
                      <i className="bi bi-person-gear me-2"></i>Edit Profile
                    </Button>
                  </div>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        )}
      </Container>

      <style>{`
        .db-page { background: #0a0a0a; min-height: 100vh; color: #f0f0f0; font-family: 'Outfit', sans-serif; }
        .db-header { background: #111; border: 1px solid #1e1e1e; border-radius: 12px; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; }
        .db-avatar { width: 52px; height: 52px; border-radius: 50%; background: linear-gradient(135deg, #00d4ff, #0099cc); display: flex; align-items: center; justify-content: center; color: #000; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.3rem; }
        .db-title { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.5rem; color: #f0f0f0; margin: 0; }
        .db-subtitle { color: #666; font-size: 0.85rem; margin: 2px 0 0; }
        .db-stat-card { background: #111; border: 1px solid #1e1e1e; border-radius: 10px; padding: 20px; text-align: center; }
        .db-stat-num { display: block; font-family: 'Rajdhani', sans-serif; font-size: 2rem; font-weight: 700; line-height: 1; }
        .db-stat-lbl { font-size: 0.7rem; color: #666; letter-spacing: 1.5px; text-transform: uppercase; }
        .db-card { background: #111 !important; border: 1px solid #1e1e1e !important; border-radius: 12px !important; }
        .db-card-header { background: #0e0e0e !important; border-bottom: 1px solid #1e1e1e !important; color: #f0f0f0 !important; font-family: 'Rajdhani', sans-serif; padding: 14px 20px !important; }
        .db-tournament-row { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px; background: #0d0d0d; border: 1px solid #1a1a1a; border-radius: 8px; cursor: pointer; transition: all 0.15s; }
        .db-tournament-row:hover { border-color: #333; background: #151515; }
        .db-t-name { font-weight: 600; color: #e0e0e0; font-size: 0.95rem; }
        .db-t-meta { color: #666; font-size: 0.8rem; }
        .db-empty { text-align: center; color: #555; padding: 1.5rem 0; }
        .db-btn-primary { background: linear-gradient(135deg, #00d4ff, #0099cc) !important; border: none !important; color: #000 !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; letter-spacing: 0.5px; border-radius: 6px; padding: 8px 18px; text-transform: uppercase; }
        .db-btn-outline { background: transparent !important; border: 1px solid #2a2a2a !important; color: #ccc !important; font-family: 'Rajdhani', sans-serif; font-weight: 600; font-size: 0.85rem; border-radius: 6px; padding: 8px 18px; transition: all 0.2s; }
        .db-btn-outline:hover { border-color: #00d4ff !important; color: #00d4ff !important; }
      `}</style>
    </div>
  );
};

export default Dashboard;
