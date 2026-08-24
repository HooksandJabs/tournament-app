// src/pages/TournamentManagement.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container, Card, Button, Alert, Row, Col, Badge,
  ListGroup, Spinner, Modal, Form, Tab, Nav, ProgressBar
} from 'react-bootstrap';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';

const FORMAT_LABELS = {
  'single-elimination': 'Single Elimination',
  'double-elimination': 'Double Elimination',
  'round-robin': 'Round Robin',
  'swiss': 'Swiss System',
  'freefall': 'Free-For-All'
};
const formatLabel = (f) => FORMAT_LABELS[f] || (f ? f.replace(/-/g, ' ') : '');

const TournamentManagement = () => {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('overview');
  const [actionLoading, setActionLoading] = useState('');
  const [formatChoice, setFormatChoice] = useState(null);

  // Check-in state
  const [checkedIn, setCheckedIn] = useState(new Set());

  // Confirm modals
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmBody, setConfirmBody] = useState('');

  // ─── Real-time listener ───
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const unsub = onSnapshot(
      doc(db, 'tournaments', id),
      (snap) => {
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() };
          setTournament(data);
          // Restore check-ins from tournament data if saved
          if (data.checkedInUsers) {
            setCheckedIn(new Set(data.checkedInUsers));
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
  }, [id]);

  const isOrganizer = tournament && currentUser && tournament.createdBy === currentUser.uid;

  // ─── Actions ───
  const showConfirmDialog = (title, body, action) => {
    setConfirmTitle(title);
    setConfirmBody(body);
    setConfirmAction(() => action);
    setShowConfirm(true);
  };

  const handleStartTournament = async () => {
    setActionLoading('start');
    setError('');
    try {
      await tournamentService.startTournament(id);
      setSuccess('Tournament started! Bracket has been generated.');
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to start tournament');
    } finally {
      setActionLoading('');
      setShowConfirm(false);
    }
  };

  const handleChangeFormat = async (fmt) => {
    setActionLoading('format');
    setError('');
    try {
      if (isUpcoming || !hasBracket) {
        // Not started yet — just store the chosen format; bracket builds on start.
        await tournamentService.updateTournament(id, { format: fmt });
        setSuccess(`Format set to ${formatLabel(fmt)}. Start the tournament to generate the bracket.`);
      } else {
        // Already running — regenerate the bracket in the new format (results are lost).
        await tournamentService.resetBracket(id, true, fmt);
        setSuccess(`Format changed to ${formatLabel(fmt)} and the bracket was regenerated.`);
      }
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to change format');
    } finally {
      setActionLoading('');
      setShowConfirm(false);
    }
  };

  const handleResetBracket = async (reshuffle = true) => {
    setActionLoading('reset');
    setError('');
    try {
      await tournamentService.resetBracket(id, reshuffle);
      setSuccess(`Bracket has been regenerated${reshuffle ? ' with new seeding' : ''}.`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to reset bracket');
    } finally {
      setActionLoading('');
      setShowConfirm(false);
    }
  };

  const handleCancelTournament = async () => {
    setActionLoading('cancel');
    setError('');
    try {
      await tournamentService.updateTournamentStatus(id, 'cancelled');
      setSuccess('Tournament has been cancelled.');
    } catch (err) {
      setError(err.message || 'Failed to cancel tournament');
    } finally {
      setActionLoading('');
      setShowConfirm(false);
    }
  };

  const handleCompleteTournament = async () => {
    setActionLoading('complete');
    setError('');
    try {
      await tournamentService.updateTournamentStatus(id, 'completed');
      setSuccess('Tournament marked as completed.');
    } catch (err) {
      setError(err.message || 'Failed to complete tournament');
    } finally {
      setActionLoading('');
      setShowConfirm(false);
    }
  };

  const toggleCheckIn = (userId) => {
    setCheckedIn(prev => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
    // Persist check-ins to Firestore
    const updated = new Set(checkedIn);
    if (updated.has(userId)) updated.delete(userId);
    else updated.add(userId);
    tournamentService.updateTournament(id, { checkedInUsers: Array.from(updated) }).catch(console.error);
  };

  const handleRemoveParticipant = async (userId) => {
    setError('');
    try {
      await tournamentService.unregisterFromTournament(id, userId);
      setSuccess('Participant removed.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to remove participant');
    }
  };

  const handleMarkNoShow = async (userId, displayName) => {
    setError('');
    try {
      const result = await tournamentService.markNoShow(id, userId);
      if (result.promotedPlayer) {
        setSuccess(`${displayName} marked as no-show. ${result.promotedPlayer.displayName || 'Next waitlisted player'} has been promoted to their spot!`);
      } else {
        setSuccess(`${displayName} marked as no-show. No one on the waitlist to promote.`);
      }
      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      setError(err.message || 'Failed to mark no-show');
    }
  };

  const handlePromoteFromWaitlist = async () => {
    setError('');
    try {
      const result = await tournamentService.promoteFromWaitlist(id);
      if (result.promoted) {
        setSuccess(`${result.promoted.displayName || 'Player'} promoted from waitlist!`);
      } else {
        setSuccess('No one on the waitlist to promote.');
      }
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to promote from waitlist');
    }
  };

  const handleClone = async () => {
    if (!currentUser) return;
    setActionLoading('clone');
    try {
      const result = await tournamentService.cloneTournament(id, currentUser.uid);
      navigate(`/tournament/${result.id}`);
    } catch (err) {
      setError(err.message || 'Failed to clone tournament');
    } finally { setActionLoading(''); }
  };

  const handleRefreshNames = async () => {
    setActionLoading('refresh');
    setError('');
    try {
      const result = await tournamentService.refreshParticipantNames(id);
      setSuccess(`Display names refreshed! ${result.updated} updated.`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to refresh names');
    } finally { setActionLoading(''); }
  };

  // Auto-refresh participant names on first load
  const [namesRefreshed, setNamesRefreshed] = useState(false);
  useEffect(() => {
    if (tournament && !namesRefreshed && tournament.participants?.length > 0) {
      setNamesRefreshed(true);
      tournamentService.refreshParticipantNames(id).catch(() => {});
    }
  }, [tournament, namesRefreshed, id]);

  // ─── Derived data ───
  const participants = tournament?.participants || [];
  const waitlist = tournament?.waitlist || [];
  const noShows = tournament?.noShows || [];
  const registeredCount = participants.length;
  const waitlistCount = waitlist.length;
  const maxParticipants = tournament?.maxParticipants || 0;
  const hasBracket = !!tournament?.bracket;
  const isUpcoming = tournament?.status === 'upcoming';
  const isInProgress = tournament?.status === 'in_progress';
  const isCompleted = tournament?.status === 'completed';
  const isCancelled = tournament?.status === 'cancelled';
  const checkedInCount = checkedIn.size;

  // Match stats
  let totalMatches = 0;
  let completedMatches = 0;
  if (hasBracket) {
    const b = tournament.bracket;
    const rounds = b.rounds || b.winnersBracket?.rounds || [];
    rounds.forEach(r => {
      r.matches?.forEach(m => {
        if (m.player1?.userId || m.player2?.userId) {
          // Skip pure BYE matches
          if (m.player1?.userId && m.player2?.userId) totalMatches++;
          else if (m.status === 'completed') completedMatches++;
        }
        if (m.status === 'completed' && m.player1?.userId && m.player2?.userId) completedMatches++;
      });
    });
    // Losers bracket
    b.losersBracket?.rounds?.forEach(r => {
      r.matches?.forEach(m => {
        if (m.player1?.userId && m.player2?.userId) totalMatches++;
        if (m.status === 'completed') completedMatches++;
      });
    });
    // Free-For-All: count heats instead of two-player matches
    if (b.format === 'freefall') {
      b.rounds?.forEach(r => {
        r.heats?.forEach(h => {
          if (h.players?.length || h.status === 'completed') totalMatches++;
          if (h.status === 'completed') completedMatches++;
        });
      });
    }
  }

  // ─── Loading / Auth ───
  if (loading) {
    return (
      <div style={S.page} className="d-flex justify-content-center align-items-center">
        <Spinner animation="border" variant="info" />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div style={S.page}>
        <Container className="py-5">
          <Alert variant="danger">Tournament not found</Alert>
          <Button variant="outline-light" onClick={() => navigate('/tournaments')}>Back</Button>
        </Container>
      </div>
    );
  }

  if (!isOrganizer) {
    return (
      <div style={S.page}>
        <Container className="py-5">
          <Alert variant="warning">Only the tournament organizer can access this page.</Alert>
          <Button variant="outline-light" onClick={() => navigate(`/tournament/${id}`)}>Back to Tournament</Button>
        </Container>
      </div>
    );
  }

  return (
    <div style={S.page}>
      <Container fluid className="px-4">

        {/* ═══ HEADER ═══ */}
        <div style={S.header}>
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div>
              <div style={S.badge}><span style={S.badgeDot}></span> TOURNAMENT MANAGEMENT</div>
              <h2 style={S.tournamentName}>{tournament.name}</h2>
              <div className="d-flex gap-2 flex-wrap mt-2">
                {tournament.game && <Badge style={S.tag}>{tournament.game}</Badge>}
                <Badge style={S.tag}>{formatLabel(tournament.format).toUpperCase()}</Badge>
                <Badge style={{
                  ...S.tag,
                  ...(isInProgress ? S.tagLive : {}),
                  ...(isCancelled ? S.tagCancel : {}),
                  ...(isCompleted ? S.tagDone : {})
                }}>
                  {isInProgress && <span style={{ ...S.liveDot, marginRight: 6 }}></span>}
                  {tournament.status?.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <Button style={S.btnOutline} onClick={() => navigate(`/tournament/${id}`)}>
                <i className="bi bi-arrow-left me-1"></i>Tournament Page
              </Button>
              {hasBracket && (
                <>
                  <Button style={S.btnPrimary} onClick={() => navigate(`/tournament/${id}/bracket`)}>
                    <i className="bi bi-diagram-3 me-1"></i>View Bracket
                  </Button>
                  <Button style={S.btnTwitch} onClick={() => navigate(`/tournament/${id}/referee`)}>
                    <i className="bi bi-broadcast me-1"></i>Referee
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Stats */}
          <div style={S.stats}>
            <div style={S.stat}>
              <span style={S.statNum}>{registeredCount}</span>
              <span style={S.statLbl}>PLAYERS</span>
            </div>
            <div style={S.stat}>
              <span style={{ ...S.statNum, color: '#34d058' }}>{checkedInCount}</span>
              <span style={S.statLbl}>CHECKED IN</span>
            </div>
            <div style={S.stat}>
              <span style={S.statNum}>{completedMatches}</span>
              <span style={S.statLbl}>MATCHES DONE</span>
            </div>
            <div style={S.stat}>
              <span style={{ ...S.statNum, color: waitlistCount > 0 ? '#ffc940' : undefined }}>{waitlistCount}</span>
              <span style={S.statLbl}>WAITLIST</span>
            </div>
            <div style={S.stat}>
              <span style={S.statNum}>{tournament.bracket?.champion ? '1' : '0'}</span>
              <span style={S.statLbl}>CHAMPION</span>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mt-3">{error}</Alert>}
        {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mt-3">{success}</Alert>}

        {/* ═══ TABS ═══ */}
        <Tab.Container activeKey={activeTab} onSelect={setActiveTab}>
          <Nav style={S.nav} className="mt-4 mb-4">
            <Nav.Item>
              <Nav.Link eventKey="overview" style={S.navLink} className={activeTab === 'overview' ? 'active' : ''}>
                <i className="bi bi-speedometer2 me-2"></i>Overview
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="participants" style={S.navLink} className={activeTab === 'participants' ? 'active' : ''}>
                <i className="bi bi-people me-2"></i>Participants ({registeredCount})
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="actions" style={S.navLink} className={activeTab === 'actions' ? 'active' : ''}>
                <i className="bi bi-gear me-2"></i>Actions
              </Nav.Link>
            </Nav.Item>
          </Nav>

          <Tab.Content>

            {/* ═══ OVERVIEW TAB ═══ */}
            <Tab.Pane eventKey="overview">
              <Row className="g-4">
                <Col md={8}>
                  <Card style={S.card}>
                    <Card.Header style={S.cardHeader}><h5 className="mb-0">Tournament Status</h5></Card.Header>
                    <Card.Body>
                      <Row className="g-3">
                        <Col sm={6}>
                          <div style={S.infoItem}>
                            <span style={S.infoLabel}>Format</span>
                            <span style={S.infoValue}>{formatLabel(tournament.format)}</span>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div style={S.infoItem}>
                            <span style={S.infoLabel}>Game</span>
                            <span style={S.infoValue}>{tournament.game || 'Not set'}</span>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div style={S.infoItem}>
                            <span style={S.infoLabel}>Start Date</span>
                            <span style={S.infoValue}>
                              {tournament.startDate ? new Date(tournament.startDate).toLocaleString() : 'TBD'}
                            </span>
                          </div>
                        </Col>
                        <Col sm={6}>
                          <div style={S.infoItem}>
                            <span style={S.infoLabel}>Registration</span>
                            <span style={S.infoValue}>{registeredCount} / {maxParticipants || '∞'}</span>
                          </div>
                        </Col>
                      </Row>

                      {/* Progress bar */}
                      {hasBracket && totalMatches > 0 && (
                        <div className="mt-4">
                          <div className="d-flex justify-content-between mb-2">
                            <small style={{ color: '#999' }}>Tournament Progress</small>
                            <small style={{ color: '#00d4ff' }}>{completedMatches}/{totalMatches} matches</small>
                          </div>
                          <div style={S.progressBar}>
                            <div style={{
                              ...S.progressFill,
                              width: `${(completedMatches / totalMatches) * 100}%`
                            }}></div>
                          </div>
                        </div>
                      )}

                      {tournament.bracket?.champion && (
                        <div style={S.championBanner}>
                          <i className="bi bi-trophy-fill" style={{ fontSize: '1.5rem', color: '#ffc940' }}></i>
                          <div>
                            <div style={{ fontSize: '0.7rem', color: '#999', letterSpacing: '2px', textTransform: 'uppercase' }}>Champion</div>
                            <div style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: '1.25rem', color: '#ffc940' }}>
                              {participants.find(p => p.userId === tournament.bracket.champion)?.displayName || 'Unknown'}
                            </div>
                          </div>
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={4}>
                  <Card style={S.card}>
                    <Card.Header style={S.cardHeader}><h5 className="mb-0">Quick Actions</h5></Card.Header>
                    <Card.Body>
                      <div className="d-grid gap-2">
                        {isUpcoming && registeredCount >= 2 && (
                          <Button
                            style={S.btnPrimary}
                            onClick={() => showConfirmDialog(
                              'Start Tournament',
                              `This will generate the bracket for ${registeredCount} participants. Continue?`,
                              handleStartTournament
                            )}
                            disabled={!!actionLoading}
                          >
                            {actionLoading === 'start' ? 'Starting...' : '▶ Start Tournament'}
                          </Button>
                        )}

                        {isUpcoming && registeredCount < 2 && (
                          <Alert variant="info" style={{ background: 'rgba(0,212,255,0.06)', border: '1px solid rgba(0,212,255,0.15)', color: '#00d4ff', fontSize: '0.85rem' }}>
                            Need at least 2 participants to start.
                          </Alert>
                        )}

                        {hasBracket && isInProgress && (
                          <>
                            <Button
                              style={S.btnWarn}
                              onClick={() => showConfirmDialog(
                                'Reset Bracket (Reshuffle)',
                                'This will regenerate the bracket with new random seeding. All match results will be lost!',
                                () => handleResetBracket(true)
                              )}
                              disabled={!!actionLoading}
                            >
                              {actionLoading === 'reset' ? 'Resetting...' : '🔄 Reset Bracket (Reshuffle)'}
                            </Button>

                            <Button
                              style={S.btnOutline}
                              onClick={() => showConfirmDialog(
                                'Reset Bracket (Keep Seeding)',
                                'This will regenerate the bracket with the same participant order. All match results will be lost!',
                                () => handleResetBracket(false)
                              )}
                              disabled={!!actionLoading}
                            >
                              🔄 Reset Bracket (Keep Seeds)
                            </Button>
                          </>
                        )}

                        {isInProgress && (
                          <Button
                            style={S.btnOutline}
                            onClick={() => showConfirmDialog(
                              'Complete Tournament',
                              'Mark this tournament as completed?',
                              handleCompleteTournament
                            )}
                            disabled={!!actionLoading}
                          >
                            ✓ Mark Completed
                          </Button>
                        )}

                        {!isCancelled && !isCompleted && (
                          <Button
                            style={S.btnDanger}
                            onClick={() => showConfirmDialog(
                              'Cancel Tournament',
                              'Are you sure you want to cancel this tournament? This cannot be undone.',
                              handleCancelTournament
                            )}
                            disabled={!!actionLoading}
                          >
                            ✕ Cancel Tournament
                          </Button>
                        )}
                      </div>
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </Tab.Pane>

            {/* ═══ PARTICIPANTS TAB ═══ */}
            <Tab.Pane eventKey="participants">
              <Card style={S.card} className="mb-4">
                <Card.Header style={{ ...S.cardHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                  <h5 className="mb-0">Registered ({registeredCount}/{maxParticipants || '∞'})</h5>
                  <div className="d-flex gap-2 align-items-center">
                    <Button
                      style={{ background: 'rgba(255,201,64,0.08)', border: '1px solid rgba(255,201,64,0.2)', color: '#ffc940', fontFamily: "'Rajdhani', sans-serif", fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', padding: '4px 10px' }}
                      size="sm"
                      onClick={handleRefreshNames}
                      disabled={!!actionLoading}
                    >
                      {actionLoading === 'refresh' ? 'Refreshing...' : '↻ Refresh Names'}
                    </Button>
                    <div style={{ fontSize: '0.8rem', color: '#34d058' }}>
                      {checkedInCount}/{registeredCount} checked in
                    </div>
                  </div>
                </Card.Header>
                <Card.Body>
                  {participants.length > 0 ? (
                    <ListGroup variant="flush">
                      {participants.map((p, idx) => {
                        const isIn = checkedIn.has(p.userId);
                        const twitch = p.twitchUsername || p.twitch?.username;
                        return (
                          <ListGroup.Item key={p.userId || idx} style={S.participantItem}>
                            <div className="d-flex align-items-center gap-3">
                              <span style={S.seed}>#{idx + 1}</span>
                              <div>
                                <strong style={{ color: '#f0f0f0' }}>{p.displayName || p.email}</strong>
                                {p.promotedFromWaitlist && (
                                  <Badge style={{ background: 'rgba(255,201,64,0.12)', color: '#ffc940', border: '1px solid rgba(255,201,64,0.2)', fontSize: '0.55rem', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, letterSpacing: '0.5px', padding: '1px 5px', marginLeft: 6 }}>
                                    FROM WAITLIST
                                  </Badge>
                                )}
                                {twitch && (
                                  <div style={{ fontSize: '0.75rem', color: '#b388ff' }}>
                                    <i className="bi bi-twitch me-1"></i>{twitch}
                                  </div>
                                )}
                              </div>
                              {isIn && <Badge style={S.checkedBadge}>CHECKED IN</Badge>}
                            </div>
                            <div className="d-flex gap-2">
                              <Button
                                style={isIn ? S.btnCheckedIn : S.btnCheckIn}
                                size="sm"
                                onClick={() => toggleCheckIn(p.userId)}
                              >
                                {isIn ? '✓ Checked In' : 'Check In'}
                              </Button>
                              {!hasBracket && (
                                <Button style={S.btnDangerSm} size="sm"
                                  onClick={() => showConfirmDialog('Remove Participant', `Remove ${p.displayName}?`, () => handleRemoveParticipant(p.userId))}>
                                  Remove
                                </Button>
                              )}
                              {isInProgress && !isIn && (
                                <Button
                                  style={{ background: 'rgba(255,193,7,0.1)', border: '1px solid rgba(255,193,7,0.25)', color: '#ffc107', fontFamily: "'Rajdhani', sans-serif", fontWeight: 600, fontSize: '0.7rem', borderRadius: '4px', padding: '3px 8px' }}
                                  size="sm"
                                  onClick={() => showConfirmDialog(
                                    'Mark No-Show',
                                    `Mark ${p.displayName} as a no-show? They will be removed and the first person on the waitlist will take their spot.`,
                                    () => handleMarkNoShow(p.userId, p.displayName)
                                  )}>
                                  No-Show
                                </Button>
                              )}
                            </div>
                          </ListGroup.Item>
                        );
                      })}
                    </ListGroup>
                  ) : (
                    <div style={S.emptyState}>
                      <i className="bi bi-people" style={{ fontSize: '2rem', color: '#333' }}></i>
                      <p className="mt-2 mb-0">No participants registered yet.</p>
                    </div>
                  )}
                </Card.Body>
              </Card>

              {/* ── WAITLIST ── */}
              <Card style={{ ...S.card, borderColor: waitlistCount > 0 ? 'rgba(255,201,64,0.2)' : '#2a2a2a' }}>
                <Card.Header style={{ ...S.cardHeader, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h5 className="mb-0" style={{ color: '#ffc940' }}>
                    <i className="bi bi-clock-history me-2"></i>Waitlist ({waitlistCount}/5)
                  </h5>
                  {waitlistCount > 0 && registeredCount < maxParticipants && (
                    <Button
                      style={{ background: 'rgba(52,208,88,0.1)', border: '1px solid rgba(52,208,88,0.25)', color: '#34d058', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: '0.75rem', borderRadius: '4px', padding: '4px 12px' }}
                      size="sm"
                      onClick={() => showConfirmDialog('Promote from Waitlist', 'Promote the first person on the waitlist into a participant slot?', handlePromoteFromWaitlist)}
                    >
                      Promote Next
                    </Button>
                  )}
                </Card.Header>
                <Card.Body>
                  {waitlist.length > 0 ? (
                    <ListGroup variant="flush">
                      {waitlist.map((w, idx) => (
                        <ListGroup.Item key={w.userId || idx} style={S.participantItem}>
                          <div className="d-flex align-items-center gap-3">
                            <span style={{ ...S.seed, color: '#ffc940' }}>W{idx + 1}</span>
                            <div>
                              <strong style={{ color: '#ccc' }}>{w.displayName || w.email}</strong>
                              <div style={{ fontSize: '0.7rem', color: '#666' }}>
                                Joined waitlist: {w.registeredAt ? new Date(w.registeredAt).toLocaleString() : 'Unknown'}
                              </div>
                            </div>
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#ffc940', fontFamily: "'Rajdhani', sans-serif", fontWeight: 600 }}>
                            {idx === 0 ? 'NEXT IN LINE' : `#${idx + 1}`}
                          </div>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  ) : (
                    <div style={{ ...S.emptyState, padding: '1.5rem' }}>
                      <p className="mb-0" style={{ color: '#666', fontSize: '0.9rem' }}>
                        Waitlist is empty. Up to 5 people can join the waitlist when the tournament is full.
                      </p>
                    </div>
                  )}
                </Card.Body>
              </Card>

              {/* ── NO-SHOWS ── */}
              {noShows.length > 0 && (
                <Card style={{ ...S.card, marginTop: '16px', borderColor: 'rgba(255,62,62,0.15)' }}>
                  <Card.Header style={{ ...S.cardHeader }}>
                    <h5 className="mb-0" style={{ color: '#ff3e3e' }}>
                      <i className="bi bi-person-x me-2"></i>No-Shows ({noShows.length})
                    </h5>
                  </Card.Header>
                  <Card.Body>
                    <ListGroup variant="flush">
                      {noShows.map((ns, idx) => (
                        <ListGroup.Item key={ns.userId || idx} style={{ ...S.participantItem, opacity: 0.6 }}>
                          <span style={{ color: '#ff6b6b', textDecoration: 'line-through' }}>{ns.displayName || ns.email}</span>
                          <small style={{ color: '#666' }}>{ns.markedAt ? new Date(ns.markedAt).toLocaleString() : ''}</small>
                        </ListGroup.Item>
                      ))}
                    </ListGroup>
                  </Card.Body>
                </Card>
              )}
            </Tab.Pane>

            {/* ═══ ACTIONS TAB ═══ */}
            <Tab.Pane eventKey="actions">
              <Row className="g-4">
                <Col md={6}>
                  <Card style={S.card}>
                    <Card.Header style={S.cardHeader}><h5 className="mb-0">Navigation</h5></Card.Header>
                    <Card.Body>
                      <div className="d-grid gap-2">
                        <Button style={S.btnOutline} onClick={() => navigate(`/tournament/${id}`)}>
                          <i className="bi bi-info-circle me-2"></i>Tournament Page
                        </Button>
                        <Button style={S.btnOutline} onClick={() => navigate(`/tournament/${id}/edit`)}>
                          <i className="bi bi-pencil me-2"></i>Edit Tournament
                        </Button>
                        <Button style={S.btnOutline} onClick={handleClone} disabled={!!actionLoading}>
                          <i className="bi bi-copy me-2"></i>{actionLoading === 'clone' ? 'Cloning...' : 'Clone Tournament'}
                        </Button>
                        {hasBracket && (
                          <>
                            <Button style={S.btnPrimary} onClick={() => navigate(`/tournament/${id}/bracket`)}>
                              <i className="bi bi-diagram-3 me-2"></i>View Bracket
                            </Button>
                            <Button style={S.btnTwitch} onClick={() => navigate(`/tournament/${id}/referee`)}>
                              <i className="bi bi-broadcast me-2"></i>Referee Dashboard
                            </Button>
                          </>
                        )}
                      </div>
                    </Card.Body>
                  </Card>
                </Col>

                <Col md={6}>
                  <Card style={S.card}>
                    <Card.Header style={S.cardHeader}><h5 className="mb-0">Bracket Controls</h5></Card.Header>
                    <Card.Body>
                      {/* ── Change format ── */}
                      <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #2a2a2a' }}>
                        <span style={S.infoLabel}>Tournament Format</span>
                        <div className="d-flex gap-2 mt-1">
                          <Form.Select
                            value={formatChoice ?? tournament.format ?? 'single-elimination'}
                            onChange={(e) => setFormatChoice(e.target.value)}
                            disabled={!!actionLoading}
                            style={{ background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0', borderRadius: 6 }}
                          >
                            <option value="single-elimination">Single Elimination</option>
                            <option value="double-elimination">Double Elimination</option>
                            <option value="round-robin">Round Robin</option>
                            <option value="swiss">Swiss System</option>
                            <option value="freefall">Free-For-All (Elimination)</option>
                          </Form.Select>
                          <Button
                            style={S.btnPrimary}
                            disabled={!!actionLoading || (formatChoice ?? tournament.format) === tournament.format}
                            onClick={() => {
                              const fmt = formatChoice ?? tournament.format;
                              const running = hasBracket && isInProgress;
                              showConfirmDialog(
                                'Change Format',
                                running
                                  ? `Switch to ${formatLabel(fmt)} and regenerate the bracket? All current match results will be lost.`
                                  : `Set the format to ${formatLabel(fmt)}? The bracket will use it when the tournament starts.`,
                                () => handleChangeFormat(fmt)
                              );
                            }}
                          >
                            {actionLoading === 'format' ? '...' : 'Apply'}
                          </Button>
                        </div>
                        <small style={{ color: '#666' }}>
                          {hasBracket && isInProgress
                            ? 'Switching while live regenerates the bracket and clears results.'
                            : 'Format is locked in when you start the tournament.'}
                        </small>
                      </div>

                      {!hasBracket && isUpcoming && (
                        <div style={S.emptyState}>
                          <p>Start the tournament to generate a bracket.</p>
                          {registeredCount >= 2 && (
                            <Button
                              style={S.btnPrimary}
                              onClick={() => showConfirmDialog(
                                'Start Tournament',
                                `Generate bracket for ${registeredCount} participants?`,
                                handleStartTournament
                              )}
                              disabled={!!actionLoading}
                            >
                              ▶ Start Tournament
                            </Button>
                          )}
                        </div>
                      )}

                      {hasBracket && (
                        <div className="d-grid gap-2">
                          <Button
                            style={S.btnWarn}
                            onClick={() => showConfirmDialog(
                              'Reset Bracket (Reshuffle)',
                              'Regenerate with new random seeding? All results will be lost!',
                              () => handleResetBracket(true)
                            )}
                            disabled={!!actionLoading}
                          >
                            🔄 Reset Bracket (New Seeds)
                          </Button>
                          <Button
                            style={S.btnOutline}
                            onClick={() => showConfirmDialog(
                              'Reset Bracket (Same Order)',
                              'Regenerate keeping current seeding? All results will be lost!',
                              () => handleResetBracket(false)
                            )}
                            disabled={!!actionLoading}
                          >
                            🔄 Reset Bracket (Keep Seeds)
                          </Button>
                          <small style={{ color: '#666', textAlign: 'center', marginTop: 8 }}>
                            Reset is useful if a participant drops out or the bracket got stuck.
                          </small>
                        </div>
                      )}
                    </Card.Body>
                  </Card>
                </Col>
              </Row>
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>

        {/* ═══ CONFIRM MODAL ═══ */}
        <Modal show={showConfirm} onHide={() => setShowConfirm(false)} centered>
          <Modal.Header closeButton style={S.modalHeader}>
            <Modal.Title style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700 }}>{confirmTitle}</Modal.Title>
          </Modal.Header>
          <Modal.Body style={S.modalBody}>{confirmBody}</Modal.Body>
          <Modal.Footer style={S.modalFooter}>
            <Button variant="secondary" onClick={() => setShowConfirm(false)}>Cancel</Button>
            <Button
              style={S.btnPrimary}
              onClick={confirmAction}
              disabled={!!actionLoading}
            >
              {actionLoading ? 'Processing...' : 'Confirm'}
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
};

// ═══════════════════════════════════════
// STYLES
// ═══════════════════════════════════════
const S = {
  page: {
    background: '#0d0d0d',
    minHeight: '100vh',
    color: '#f0f0f0',
    fontFamily: "'Outfit', 'Segoe UI', sans-serif",
    padding: '24px 0'
  },
  header: {
    background: '#151515',
    border: '1px solid #2a2a2a',
    borderRadius: '12px',
    padding: '28px 32px'
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    fontFamily: "'Rajdhani', sans-serif",
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '2px',
    color: '#00d4ff',
    textTransform: 'uppercase',
    marginBottom: 8
  },
  badgeDot: {
    width: 8, height: 8,
    borderRadius: '50%',
    background: '#00d4ff',
    display: 'inline-block',
    animation: 'pulse 2s infinite'
  },
  tournamentName: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    fontSize: '1.75rem',
    color: '#f0f0f0',
    margin: 0
  },
  tag: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.7rem',
    letterSpacing: '1px',
    padding: '4px 10px',
    borderRadius: '4px',
    background: 'rgba(255,255,255,0.05)',
    color: '#999',
    border: '1px solid #2a2a2a'
  },
  tagLive: {
    background: 'rgba(52,208,88,0.1)',
    color: '#34d058',
    borderColor: 'rgba(52,208,88,0.2)'
  },
  tagDone: {
    background: 'rgba(255,255,255,0.03)',
    color: '#666',
    borderColor: '#2a2a2a'
  },
  tagCancel: {
    background: 'rgba(255,62,62,0.08)',
    color: '#ff3e3e',
    borderColor: 'rgba(255,62,62,0.2)'
  },
  liveDot: {
    width: 6, height: 6,
    borderRadius: '50%',
    background: '#34d058',
    display: 'inline-block'
  },
  stats: {
    display: 'flex',
    gap: '2.5rem',
    flexWrap: 'wrap',
    marginTop: '20px'
  },
  stat: { textAlign: 'center' },
  statNum: {
    display: 'block',
    fontFamily: "'Rajdhani', sans-serif",
    fontSize: '2rem',
    fontWeight: 700,
    color: '#00d4ff',
    lineHeight: 1.1
  },
  statLbl: {
    fontSize: '0.65rem',
    color: '#666',
    letterSpacing: '1.5px',
    textTransform: 'uppercase'
  },

  // Nav
  nav: {
    display: 'flex',
    gap: 4,
    borderBottom: '1px solid #2a2a2a'
  },
  navLink: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.9rem',
    color: '#666',
    padding: '10px 18px',
    borderRadius: '6px 6px 0 0',
    border: '1px solid transparent',
    borderBottom: 'none',
    cursor: 'pointer',
    transition: 'all 0.2s',
    letterSpacing: '0.5px'
  },

  // Cards
  card: {
    background: '#151515',
    border: '1px solid #2a2a2a',
    borderRadius: '12px',
    color: '#f0f0f0'
  },
  cardHeader: {
    background: '#1a1a1a',
    borderBottom: '1px solid #2a2a2a',
    color: '#f0f0f0',
    fontFamily: "'Rajdhani', sans-serif",
    padding: '16px 20px'
  },

  // Info items
  infoItem: {
    background: '#1a1a1a',
    border: '1px solid #222',
    borderRadius: '8px',
    padding: '12px 16px'
  },
  infoLabel: {
    display: 'block',
    fontSize: '0.7rem',
    color: '#666',
    letterSpacing: '1px',
    textTransform: 'uppercase',
    marginBottom: 4
  },
  infoValue: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '1rem',
    color: '#ccc',
    textTransform: 'capitalize'
  },

  // Progress
  progressBar: {
    height: 4,
    background: '#2a2a2a',
    borderRadius: 2,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #00d4ff, #ffc940)',
    borderRadius: 2,
    transition: 'width 0.4s ease'
  },

  // Champion banner
  championBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    marginTop: 20,
    padding: '16px 20px',
    background: 'rgba(255,201,64,0.05)',
    border: '1px solid rgba(255,201,64,0.15)',
    borderRadius: 10
  },

  // Participants
  participantItem: {
    background: 'transparent',
    borderBottom: '1px solid #1a1a1a',
    color: '#ccc',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px 16px'
  },
  seed: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    color: '#555',
    fontSize: '0.85rem',
    minWidth: 30
  },
  checkedBadge: {
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    fontSize: '0.6rem',
    letterSpacing: '1px',
    background: 'rgba(52,208,88,0.12)',
    color: '#34d058',
    border: '1px solid rgba(52,208,88,0.2)',
    padding: '2px 8px',
    borderRadius: 3
  },

  // Buttons
  btnPrimary: {
    background: 'linear-gradient(135deg, #00d4ff, #0099cc)',
    border: 'none',
    color: '#000',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    fontSize: '0.85rem',
    letterSpacing: '0.5px',
    borderRadius: 6,
    padding: '10px 18px',
    textTransform: 'uppercase',
    transition: 'all 0.2s'
  },
  btnOutline: {
    background: 'transparent',
    border: '1px solid #3a3a3a',
    color: '#ccc',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.85rem',
    borderRadius: 6,
    padding: '10px 18px',
    transition: 'all 0.2s'
  },
  btnWarn: {
    background: 'rgba(255,193,7,0.12)',
    border: '1px solid rgba(255,193,7,0.25)',
    color: '#ffc107',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    fontSize: '0.85rem',
    borderRadius: 6,
    padding: '10px 18px',
    textTransform: 'uppercase'
  },
  btnDanger: {
    background: 'rgba(255,62,62,0.08)',
    border: '1px solid rgba(255,62,62,0.2)',
    color: '#ff6b6b',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.85rem',
    borderRadius: 6,
    padding: '10px 18px'
  },
  btnDangerSm: {
    background: 'rgba(255,62,62,0.06)',
    border: '1px solid rgba(255,62,62,0.15)',
    color: '#ff6b6b',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.75rem',
    borderRadius: 4,
    padding: '4px 10px'
  },
  btnTwitch: {
    background: 'rgba(145,70,255,0.12)',
    border: '1px solid rgba(145,70,255,0.25)',
    color: '#b388ff',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 700,
    fontSize: '0.85rem',
    borderRadius: 6,
    padding: '10px 18px',
    textTransform: 'uppercase'
  },
  btnCheckIn: {
    background: 'rgba(0,212,255,0.08)',
    border: '1px solid rgba(0,212,255,0.2)',
    color: '#00d4ff',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.75rem',
    borderRadius: 4,
    padding: '4px 12px'
  },
  btnCheckedIn: {
    background: 'rgba(52,208,88,0.12)',
    border: '1px solid rgba(52,208,88,0.25)',
    color: '#34d058',
    fontFamily: "'Rajdhani', sans-serif",
    fontWeight: 600,
    fontSize: '0.75rem',
    borderRadius: 4,
    padding: '4px 12px'
  },

  // Modal
  modalHeader: { background: '#1a1a1a', borderBottom: '1px solid #2a2a2a', color: '#f0f0f0' },
  modalBody: { background: '#151515', color: '#ccc', padding: 24 },
  modalFooter: { background: '#1a1a1a', borderTop: '1px solid #2a2a2a' },

  // Empty
  emptyState: {
    textAlign: 'center',
    color: '#666',
    padding: '2rem'
  }
};

export default TournamentManagement;
