// src/pages/TournamentDetail.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container, Card, Button, Alert, Row, Col, Badge,
  ListGroup, ProgressBar, Spinner, Modal, Tab, Nav
} from 'react-bootstrap';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';

const TournamentDetail = () => {
  const { id } = useParams();
  const { currentUser, userProfile, getDisplayName } = useAuth();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [actionType, setActionType] = useState('');

  // Real-time listener
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const unsub = onSnapshot(
      doc(db, 'tournaments', id),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() };
          setTournament(data);
          if (currentUser && data.registeredUsers) {
            setIsRegistered(data.registeredUsers.includes(currentUser.uid));
          }
        } else {
          setError('Tournament not found');
        }
        setLoading(false);
      },
      (err) => {
        console.error('Firestore error:', err);
        setError('Failed to load tournament');
        setLoading(false);
      }
    );
    return () => unsub();
  }, [id, currentUser]);

  // Auto-refresh participant display names from user profiles (once on load)
  const [namesRefreshed, setNamesRefreshed] = useState(false);
  useEffect(() => {
    if (tournament && !namesRefreshed && tournament.participants?.length > 0) {
      setNamesRefreshed(true);
      tournamentService.refreshParticipantNames(id).catch(() => {});
    }
  }, [tournament, namesRefreshed, id]);

  const handleRegister = async () => {
    if (!currentUser) { navigate('/login'); return; }
    setRegistering(true); setError(''); setSuccess('');
    try {
      const userInfo = {
        displayName: getDisplayName(),
        email: currentUser.email,
        photoURL: currentUser.photoURL || null,
        twitchUsername: userProfile?.twitchUsername || null
      };
      const result = await tournamentService.registerForTournament(id, currentUser.uid, userInfo);
      if (result.waitlisted) {
        setSuccess('Added to the waitlist!');
      } else {
        setSuccess('Successfully registered!');
        setIsRegistered(true);
      }
    } catch (err) {
      setError(err.message || 'Failed to register');
    } finally {
      setRegistering(false);
      setShowConfirmModal(false);
    }
  };

  const handleUnregister = async () => {
    setRegistering(true); setError(''); setSuccess('');
    try {
      await tournamentService.unregisterFromTournament(id, currentUser.uid);
      setSuccess('Unregistered successfully.');
      setIsRegistered(false);
    } catch (err) {
      setError(err.message || 'Failed to unregister');
    } finally {
      setRegistering(false);
      setShowConfirmModal(false);
    }
  };

  const handleStartTournament = async () => {
    if (tournament.createdBy !== currentUser?.uid) return;
    try {
      await tournamentService.startTournament(id);
      navigate(`/tournament/${id}/bracket`);
    } catch (err) {
      setError(err.message || 'Failed to start tournament');
    }
  };

  const handleClone = async () => {
    if (!currentUser) return;
    try {
      const result = await tournamentService.cloneTournament(id, currentUser.uid);
      navigate(`/tournament/${result.id}`);
    } catch (err) {
      setError(err.message || 'Failed to clone tournament');
    }
  };

  const getStatusConfig = (status) => {
    const map = {
      upcoming: { cls: 'td-badge-cyan', label: 'UPCOMING' },
      registration_open: { cls: 'td-badge-green', label: 'OPEN' },
      in_progress: { cls: 'td-badge-green', label: 'LIVE' },
      completed: { cls: 'td-badge-dim', label: 'COMPLETED' },
      cancelled: { cls: 'td-badge-red', label: 'CANCELLED' }
    };
    return map[status] || map.upcoming;
  };

  const getRegistrationProgress = () => {
    const registered = tournament?.registeredUsers?.length || tournament?.participants?.length || 0;
    const max = tournament?.maxParticipants || 0;
    return { registered, max, percentage: max > 0 ? (registered / max) * 100 : 0, isFull: max > 0 && registered >= max };
  };

  const canRegister = () => {
    if (!tournament) return false;
    if (tournament.registrationDeadline) {
      const deadline = new Date(tournament.registrationDeadline);
      if (deadline < new Date()) return false;
    }
    return tournament.status !== 'in_progress' && tournament.status !== 'completed' && tournament.status !== 'cancelled';
  };

  if (loading) {
    return (
      <div className="td-page d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <Spinner animation="border" variant="info" />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="td-page">
        <Container className="py-5">
          <Alert variant="danger">Tournament not found</Alert>
        </Container>
      </div>
    );
  }

  const progress = getRegistrationProgress();
  const isCreator = currentUser && tournament.createdBy === currentUser.uid;
  const statusCfg = getStatusConfig(tournament.status);
  const participants = tournament.participants || [];

  return (
    <div className="td-page">
      <Container className="py-4">
        {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
        {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}

        <Row>
          <Col lg={8}>
            <Card className="td-card mb-4">
              <Card.Body>
                <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
                  <div>
                    <h1 className="td-title">{tournament.name}</h1>
                    <div className="d-flex gap-2 flex-wrap mt-2">
                      <Badge className={`td-badge ${statusCfg.cls}`}>
                        {tournament.status === 'in_progress' && <span className="td-live-dot me-1"></span>}
                        {statusCfg.label}
                      </Badge>
                      {tournament.format && (
                        <Badge className="td-badge td-badge-dim">
                          {tournament.format.replace('-', ' ').toUpperCase()}
                        </Badge>
                      )}
                      {tournament.game && <Badge className="td-badge td-badge-cyan">{tournament.game}</Badge>}
                    </div>
                  </div>
                  {isCreator && (
                    <Button className="td-btn-outline" onClick={() => navigate(`/tournament/${id}/edit`)}>
                      <i className="bi bi-pencil me-1"></i>Edit
                    </Button>
                  )}
                </div>

                <Tab.Container defaultActiveKey="details">
                  <Nav className="td-tabs mb-3">
                    <Nav.Item>
                      <Nav.Link eventKey="details" className="td-tab">Details</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                      <Nav.Link eventKey="rules" className="td-tab">Rules</Nav.Link>
                    </Nav.Item>
                    <Nav.Item>
                      <Nav.Link eventKey="participants" className="td-tab">
                        Participants ({progress.registered})
                      </Nav.Link>
                    </Nav.Item>
                    {tournament.bracket && (
                      <Nav.Item>
                        <Nav.Link eventKey="bracket" className="td-tab">Bracket</Nav.Link>
                      </Nav.Item>
                    )}
                  </Nav>

                  <Tab.Content>
                    <Tab.Pane eventKey="details">
                      <Row className="g-3 mb-3">
                        <Col sm={6}>
                          <div className="td-info-item">
                            <span className="td-info-label">Start Date</span>
                            <span className="td-info-value">
                              {tournament.startDate ? new Date(tournament.startDate).toLocaleString() : 'TBD'}
                            </span>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div className="td-info-item">
                            <span className="td-info-label">Registration Deadline</span>
                            <span className="td-info-value">
                              {tournament.registrationDeadline ? new Date(tournament.registrationDeadline).toLocaleString() : 'TBD'}
                            </span>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div className="td-info-item">
                            <span className="td-info-label">Entry Fee</span>
                            <span className="td-info-value">
                              {tournament.entryFee > 0 ? `$${tournament.entryFee}` : 'Free'}
                            </span>
                          </div>
                        </Col>
                        {tournament.prizePool && (
                          <Col sm={6}>
                            <div className="td-info-item">
                              <span className="td-info-label">Prize Pool</span>
                              <span className="td-info-value" style={{ color: '#ffc940' }}>{tournament.prizePool}</span>
                            </div>
                          </Col>
                        )}
                      </Row>
                      {tournament.description && (
                        <>
                          <h6 className="td-section-label">Description</h6>
                          <p style={{ color: '#999', lineHeight: 1.7, fontSize: '0.95rem' }}>{tournament.description}</p>
                        </>
                      )}
                    </Tab.Pane>

                    <Tab.Pane eventKey="rules">
                      <h6 className="td-section-label">Tournament Rules</h6>
                      <p style={{ color: '#999', whiteSpace: 'pre-wrap', lineHeight: 1.7 }}>
                        {tournament.rules || 'No specific rules have been set.'}
                      </p>
                    </Tab.Pane>

                    <Tab.Pane eventKey="participants">
                      <h6 className="td-section-label">Registered Participants</h6>
                      {participants.length > 0 ? (
                        <ListGroup variant="flush">
                          {participants.map((p, idx) => (
                            <ListGroup.Item key={p.userId} className="td-participant">
                              <div>
                                <strong style={{ color: '#f0f0f0' }}>#{idx + 1}</strong>{' '}
                                <span style={{ color: '#ccc' }}>{p.displayName}</span>
                              </div>
                              <small style={{ color: '#555' }}>
                                {p.registeredAt ? new Date(p.registeredAt).toLocaleDateString() : ''}
                              </small>
                            </ListGroup.Item>
                          ))}
                        </ListGroup>
                      ) : (
                        <p style={{ color: '#666' }}>No participants registered yet.</p>
                      )}
                    </Tab.Pane>

                    {tournament.bracket && (
                      <Tab.Pane eventKey="bracket">
                        <div className="d-flex gap-2 flex-wrap">
                          <Button className="td-btn-primary" onClick={() => navigate(`/tournament/${id}/bracket`)}>
                            <i className="bi bi-diagram-3 me-2"></i>View Full Bracket
                          </Button>
                          {isCreator && (
                            <Button className="td-btn-twitch" onClick={() => navigate(`/tournament/${id}/referee`)}>
                              <i className="bi bi-broadcast me-2"></i>Referee Dashboard
                            </Button>
                          )}
                        </div>
                      </Tab.Pane>
                    )}
                  </Tab.Content>
                </Tab.Container>
              </Card.Body>
            </Card>
          </Col>

          <Col lg={4}>
            {/* Registration Card */}
            <Card className="td-card mb-4">
              <Card.Body>
                <h5 className="td-card-title">Registration</h5>
                <div className="d-flex justify-content-between mb-2">
                  <small style={{ color: '#999' }}>Participants</small>
                  <small style={{ color: '#00d4ff' }}>{progress.registered} / {progress.max || '∞'}</small>
                </div>
                <div className="td-progress-bar mb-3">
                  <div className="td-progress-fill" style={{ width: `${progress.percentage}%` }}></div>
                </div>

                {/* Waitlist info */}
                {progress.isFull && (tournament.waitlist?.length || 0) > 0 && (
                  <div style={{ fontSize: '0.8rem', color: '#ffc940', marginBottom: '12px', padding: '8px 12px', background: 'rgba(255,201,64,0.06)', border: '1px solid rgba(255,201,64,0.15)', borderRadius: '6px' }}>
                    <i className="bi bi-clock-history me-1"></i>
                    Waitlist: {tournament.waitlist.length}/5 spots taken
                  </div>
                )}

                {currentUser ? (
                  isRegistered ? (
                    <div>
                      <div className="td-registered-badge mb-3">
                        <i className="bi bi-check-circle me-2"></i>You're registered
                      </div>
                      {canRegister() && (
                        <Button className="td-btn-danger w-100" onClick={() => { setActionType('unregister'); setShowConfirmModal(true); }} disabled={registering}>
                          {registering ? 'Processing...' : 'Unregister'}
                        </Button>
                      )}
                    </div>
                  ) : tournament.waitlist?.some(w => w.userId === currentUser.uid) ? (
                    <div>
                      <div style={{ background: 'rgba(255,201,64,0.08)', border: '1px solid rgba(255,201,64,0.2)', color: '#ffc940', padding: '10px 16px', borderRadius: '8px', fontFamily: "'Rajdhani', sans-serif", fontWeight: 600, textAlign: 'center', marginBottom: '12px' }}>
                        <i className="bi bi-clock-history me-2"></i>
                        You're on the waitlist (#{tournament.waitlist.findIndex(w => w.userId === currentUser.uid) + 1})
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#888', textAlign: 'center' }}>
                        You'll be promoted automatically if a spot opens up (first come, first served).
                      </p>
                      <Button className="td-btn-danger w-100" onClick={() => { setActionType('unregister'); setShowConfirmModal(true); }} disabled={registering}>
                        {registering ? 'Processing...' : 'Leave Waitlist'}
                      </Button>
                    </div>
                  ) : canRegister() ? (
                    <Button className="td-btn-primary w-100" onClick={() => { setActionType('register'); setShowConfirmModal(true); }}
                      disabled={registering || (progress.isFull && (tournament.waitlist?.length || 0) >= 5)}>
                      {registering ? 'Processing...'
                        : progress.isFull
                          ? (tournament.waitlist?.length || 0) >= 5
                            ? 'Tournament & Waitlist Full'
                            : 'Join Waitlist'
                          : 'Register Now'}
                    </Button>
                  ) : (
                    <div className="td-closed-badge">Registration is closed</div>
                  )
                ) : (
                  <Button className="td-btn-primary w-100" onClick={() => navigate('/login')}>
                    Sign in to Register
                  </Button>
                )}

                {isCreator && tournament.status === 'upcoming' && progress.registered >= 2 && (
                  <Button className="td-btn-warn w-100 mt-3" onClick={handleStartTournament}>
                    ▶ Start Tournament
                  </Button>
                )}
              </Card.Body>
            </Card>

            {/* Organizer Actions */}
            {isCreator && (
              <Card className="td-card mb-3">
                <Card.Body>
                  <h5 className="td-card-title">Organizer</h5>
                  <div className="d-grid gap-2">
                    <Button className="td-btn-primary" onClick={() => navigate(`/tournament/${id}/manage`)}>
                      <i className="bi bi-speedometer2 me-2"></i>Manage Tournament
                    </Button>
                    {tournament.bracket && (
                      <>
                        <Button className="td-btn-outline" onClick={() => navigate(`/tournament/${id}/bracket`)}>
                          <i className="bi bi-diagram-3 me-2"></i>View Bracket
                        </Button>
                        <Button className="td-btn-twitch" onClick={() => navigate(`/tournament/${id}/referee`)}>
                          <i className="bi bi-broadcast me-2"></i>Referee Dashboard
                        </Button>
                      </>
                    )}
                  </div>
                </Card.Body>
              </Card>
            )}

            {/* Clone — available to any logged-in user */}
            {currentUser && (
              <Card className="td-card">
                <Card.Body>
                  <Button className="td-btn-outline w-100" onClick={handleClone}>
                    <i className="bi bi-copy me-2"></i>Clone Tournament
                  </Button>
                  <small style={{ display: 'block', textAlign: 'center', color: '#666', marginTop: '8px', fontSize: '0.75rem' }}>
                    Creates a fresh copy with the same settings
                  </small>
                </Card.Body>
              </Card>
            )}
          </Col>
        </Row>

        {/* Confirm Modal */}
        <Modal show={showConfirmModal} onHide={() => setShowConfirmModal(false)} centered>
          <Modal.Header closeButton style={{ background: '#1a1a1a', borderBottom: '1px solid #2a2a2a', color: '#f0f0f0' }}>
            <Modal.Title style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700 }}>
              {actionType === 'register' ? 'Confirm Registration' : 'Confirm Unregistration'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body style={{ background: '#151515', color: '#ccc' }}>
            {actionType === 'register' ? (
              <>
                <p>Register for <strong>{tournament.name}</strong>?</p>
                {tournament.entryFee > 0 && (
                  <div style={{ background: 'rgba(255,193,7,0.08)', border: '1px solid rgba(255,193,7,0.2)', padding: 12, borderRadius: 8, color: '#ffc940' }}>
                    Entry Fee: ${tournament.entryFee}
                  </div>
                )}
              </>
            ) : (
              <p>Unregister from <strong>{tournament.name}</strong>? Your spot will go to the next person on the waitlist.</p>
            )}
          </Modal.Body>
          <Modal.Footer style={{ background: '#1a1a1a', borderTop: '1px solid #2a2a2a' }}>
            <Button variant="secondary" onClick={() => setShowConfirmModal(false)}>Cancel</Button>
            <Button
              className={actionType === 'register' ? 'td-btn-primary' : 'td-btn-danger'}
              onClick={actionType === 'register' ? handleRegister : handleUnregister}
              disabled={registering}
            >
              {registering ? 'Processing...' : 'Confirm'}
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>

      <style>{`
        .td-page { background: #0d0d0d; min-height: 100vh; color: #f0f0f0; font-family: 'Outfit', 'Segoe UI', sans-serif; }
        .td-card { background: #151515 !important; border: 1px solid #2a2a2a !important; border-radius: 12px !important; color: #f0f0f0; }
        .td-title { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.75rem; color: #f0f0f0; margin: 0; }
        .td-card-title { font-family: 'Rajdhani', sans-serif; font-weight: 700; color: #f0f0f0; margin-bottom: 16px; }
        .td-badge { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.65rem; letter-spacing: 1px; padding: 3px 10px; border-radius: 4px; }
        .td-badge-cyan { background: rgba(0,212,255,0.1) !important; color: #00d4ff !important; border: 1px solid rgba(0,212,255,0.2); }
        .td-badge-green { background: rgba(52,208,88,0.1) !important; color: #34d058 !important; border: 1px solid rgba(52,208,88,0.2); }
        .td-badge-dim { background: rgba(255,255,255,0.03) !important; color: #666 !important; border: 1px solid #2a2a2a; }
        .td-badge-red { background: rgba(255,62,62,0.08) !important; color: #ff3e3e !important; border: 1px solid rgba(255,62,62,0.15); }
        .td-live-dot { display: inline-block; width: 5px; height: 5px; border-radius: 50%; background: #34d058; animation: tdPulse 1.5s infinite; }
        @keyframes tdPulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        .td-tabs { border-bottom: 1px solid #2a2a2a; gap: 2px; }
        .td-tab { font-family: 'Rajdhani', sans-serif; font-weight: 600; color: #666 !important; padding: 8px 16px; border-radius: 6px 6px 0 0; border: 1px solid transparent; border-bottom: none; font-size: 0.9rem; }
        .td-tab:hover { color: #ccc !important; }
        .td-tab.active, .nav-link.active.td-tab { color: #00d4ff !important; background: #1a1a1a !important; border-color: #2a2a2a !important; border-bottom-color: transparent !important; }
        .td-info-item { background: #1a1a1a; border: 1px solid #222; border-radius: 8px; padding: 12px 16px; }
        .td-info-label { display: block; font-size: 0.7rem; color: #555; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 4px; }
        .td-info-value { font-family: 'Rajdhani', sans-serif; font-weight: 600; font-size: 0.95rem; color: #ccc; }
        .td-section-label { font-family: 'Rajdhani', sans-serif; font-weight: 700; color: #999; font-size: 0.95rem; letter-spacing: 0.5px; margin-bottom: 12px; }
        .td-participant { background: transparent !important; border-bottom: 1px solid #1a1a1a !important; color: #ccc !important; display: flex !important; justify-content: space-between !important; align-items: center !important; padding: 10px 0 !important; }
        .td-progress-bar { height: 4px; background: #2a2a2a; border-radius: 2px; overflow: hidden; }
        .td-progress-fill { height: 100%; background: linear-gradient(90deg, #00d4ff, #ffc940); border-radius: 2px; transition: width 0.4s; }
        .td-registered-badge { background: rgba(52,208,88,0.08); border: 1px solid rgba(52,208,88,0.2); color: #34d058; padding: 10px 16px; border-radius: 8px; font-family: 'Rajdhani', sans-serif; font-weight: 600; text-align: center; }
        .td-closed-badge { background: rgba(255,255,255,0.03); border: 1px solid #2a2a2a; color: #666; padding: 10px 16px; border-radius: 8px; text-align: center; font-size: 0.9rem; }
        .td-btn-primary { background: linear-gradient(135deg, #00d4ff, #0099cc) !important; border: none !important; color: #000 !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; letter-spacing: 0.5px; border-radius: 6px; padding: 10px 18px; text-transform: uppercase; transition: all 0.2s; }
        .td-btn-primary:hover { box-shadow: 0 0 15px rgba(0,212,255,0.25); }
        .td-btn-outline { background: transparent !important; border: 1px solid #3a3a3a !important; color: #ccc !important; font-family: 'Rajdhani', sans-serif; font-weight: 600; font-size: 0.85rem; border-radius: 6px; padding: 10px 18px; transition: all 0.2s; }
        .td-btn-outline:hover { border-color: #00d4ff !important; color: #00d4ff !important; }
        .td-btn-warn { background: rgba(255,193,7,0.1) !important; border: 1px solid rgba(255,193,7,0.25) !important; color: #ffc107 !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; border-radius: 6px; padding: 10px 18px; text-transform: uppercase; }
        .td-btn-danger { background: rgba(255,62,62,0.08) !important; border: 1px solid rgba(255,62,62,0.2) !important; color: #ff6b6b !important; font-family: 'Rajdhani', sans-serif; font-weight: 600; font-size: 0.85rem; border-radius: 6px; padding: 10px 18px; }
        .td-btn-twitch { background: rgba(145,70,255,0.1) !important; border: 1px solid rgba(145,70,255,0.25) !important; color: #b388ff !important; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.85rem; border-radius: 6px; padding: 10px 18px; text-transform: uppercase; }
        .modal-content { background: #151515 !important; border: 1px solid #2a2a2a !important; color: #f0f0f0 !important; }
      `}</style>
    </div>
  );
};

export default TournamentDetail;
