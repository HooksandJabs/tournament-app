// src/pages/RefereeInterface.jsx
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Card,
  Button,
  Alert,
  Row,
  Col,
  Badge,
  ListGroup,
  Spinner,
  Modal,
  Form,
  Tab,
  Nav,
  Table
} from 'react-bootstrap';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';
import './RefereeInterface.css';

// ─── Twitch Embed Component (iframe-based, no SDK required) ───
const TwitchStreamEmbed = ({ channel, width = '100%', height = '300' }) => {
  if (!channel) return null;
  const parent = window.location.hostname || 'localhost';
  return (
    <div className="twitch-embed-wrap">
      <iframe
        src={`https://player.twitch.tv/?channel=${channel}&parent=${parent}&muted=true`}
        height={height}
        width={width}
        allowFullScreen
        title={`${channel}'s stream`}
        style={{ border: 'none', borderRadius: '8px' }}
      />
      <div className="twitch-channel-label">
        <span className="live-indicator"></span>
        <span>{channel}</span>
      </div>
    </div>
  );
};

// ─── Helper: extract all matches from any bracket format ───
const extractAllMatches = (bracket) => {
  if (!bracket) return [];
  const matches = [];

  if (bracket.format === 'single-elimination' || !bracket.format) {
    bracket.rounds?.forEach((round) => {
      round.matches?.forEach((match) => {
        matches.push({
          ...match,
          roundNumber: round.roundNumber,
          bracketType: 'winners',
          roundLabel: round.roundNumber === bracket.rounds.length ? 'Finals' : `Round ${round.roundNumber}`
        });
      });
    });
  } else if (bracket.format === 'double-elimination') {
    // Winners bracket
    const wb = bracket.winnersBracket || bracket;
    wb.rounds?.forEach((round) => {
      round.matches?.forEach((match) => {
        matches.push({
          ...match,
          roundNumber: round.roundNumber,
          bracketType: 'winners',
          roundLabel: `Winners R${round.roundNumber}`
        });
      });
    });
    // Losers bracket
    bracket.losersBracket?.rounds?.forEach((round, idx) => {
      round.matches?.forEach((match) => {
        matches.push({
          ...match,
          roundNumber: idx + 1,
          bracketType: 'losers',
          roundLabel: `Losers R${idx + 1}`
        });
      });
    });
    // Grand final
    if (bracket.grandFinal) {
      matches.push({
        ...bracket.grandFinal,
        roundNumber: 0,
        bracketType: 'grandFinal',
        roundLabel: 'Grand Finals',
        matchNumber: 1
      });
    }
  } else if (bracket.format === 'round-robin') {
    bracket.matches?.forEach((match, idx) => {
      matches.push({
        ...match,
        roundNumber: 1,
        bracketType: 'round-robin',
        roundLabel: 'Round Robin',
        matchNumber: idx + 1
      });
    });
  }

  return matches;
};

// ─── Helper: get Twitch username from a player object ───
const getTwitchUsername = (player) => {
  if (!player) return null;
  return player.twitchUsername || player.twitch?.username || null;
};

// ═══════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════
const RefereeInterface = () => {
  const { id } = useParams();
  const { currentUser: user } = useAuth();
  const navigate = useNavigate();

  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('streams');

  // Match update
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [player1Score, setPlayer1Score] = useState(0);
  const [player2Score, setPlayer2Score] = useState(0);
  const [updating, setUpdating] = useState(false);

  // Violations
  const [violations, setViolations] = useState([]);
  const [showViolationModal, setShowViolationModal] = useState(false);
  const [selectedParticipant, setSelectedParticipant] = useState(null);
  const [violationType, setViolationType] = useState('warning');
  const [violationNote, setViolationNote] = useState('');

  // ─── Real-time listener ───
  useEffect(() => {
    if (!id) return;

    setLoading(true);
    const unsub = onSnapshot(
      doc(db, 'tournaments', id),
      (snap) => {
        if (snap.exists()) {
          setTournament({ id: snap.id, ...snap.data() });
        } else {
          setError('Tournament not found');
        }
        setLoading(false);
      },
      (err) => {
        console.error('Firestore listener error:', err);
        setError('Failed to load tournament');
        setLoading(false);
      }
    );

    return () => unsub();
  }, [id]);

  // ─── Derived match data ───
  const allMatches = tournament ? extractAllMatches(tournament.bracket) : [];

  // Current active matches: both players present, not completed, not BYE
  const activeMatches = allMatches.filter(
    (m) =>
      m.player1 && m.player2 &&
      m.player1.userId && m.player2.userId &&
      m.status !== 'completed'
  );

  // Up next: matches that have at least one TBD player
  const upNextMatches = allMatches.filter(
    (m) =>
      m.status !== 'completed' &&
      ((!m.player1 || !m.player1.userId) || (!m.player2 || !m.player2.userId)) &&
      (m.player1?.userId || m.player2?.userId) // at least one player known
  );

  // Completed matches
  const completedMatches = allMatches.filter((m) => m.status === 'completed');

  // ─── Handlers ───
  const handleSelectMatch = (match) => {
    setSelectedMatch(match);
    setPlayer1Score(match.score?.player1 || 0);
    setPlayer2Score(match.score?.player2 || 0);
    setShowMatchModal(true);
  };

  const handleSubmitResult = async () => {
    if (!selectedMatch) return;
    const p1 = parseInt(player1Score) || 0;
    const p2 = parseInt(player2Score) || 0;
    if (p1 === p2) {
      setError('Scores cannot be equal — there must be a winner.');
      return;
    }

    setUpdating(true);
    setError('');

    try {
      const winnerId = p1 > p2
        ? selectedMatch.player1?.userId
        : selectedMatch.player2?.userId;

      await tournamentService.updateMatchResult(
        id,
        selectedMatch.roundNumber,
        selectedMatch.matchNumber,
        winnerId,
        { player1: p1, player2: p2 },
        selectedMatch.bracketType
      );

      setSuccess('Match result updated!');
      setShowMatchModal(false);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update match result');
    } finally {
      setUpdating(false);
    }
  };

  const handleAddViolation = () => {
    if (!selectedParticipant) return;
    const newViolation = {
      id: Date.now(),
      participantId: selectedParticipant.userId,
      participantName: selectedParticipant.displayName,
      type: violationType,
      note: violationNote,
      timestamp: new Date(),
      addedBy: user?.displayName || user?.email
    };
    setViolations([...violations, newViolation]);
    setShowViolationModal(false);
    setViolationNote('');
    setSelectedParticipant(null);
    setSuccess(`${violationType} recorded for ${newViolation.participantName}`);
    setTimeout(() => setSuccess(''), 3000);
  };

  // ─── Loading / Error states ───
  if (loading) {
    return (
      <div className="referee-page d-flex justify-content-center align-items-center">
        <Spinner animation="border" variant="info" />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="referee-page">
        <Container className="py-5">
          <Alert variant="danger">Tournament not found</Alert>
          <Button variant="outline-light" onClick={() => navigate('/tournaments')}>
            Back to Tournaments
          </Button>
        </Container>
      </div>
    );
  }

  // ─── Render ───
  return (
    <div className="referee-page">
      <Container fluid className="px-4">

        {/* ═══ HEADER ═══ */}
        <div className="ref-header">
          <div className="d-flex justify-content-between align-items-start flex-wrap gap-3">
            <div>
              <div className="ref-badge mb-2">
                <span className="ref-badge-dot"></span> REFEREE DASHBOARD
              </div>
              <h2 className="ref-tournament-name">{tournament.name}</h2>
              <div className="d-flex gap-2 flex-wrap mt-2">
                {tournament.game && <Badge className="ref-tag">{tournament.game}</Badge>}
                <Badge className="ref-tag">{tournament.format?.replace('-', ' ').toUpperCase()}</Badge>
                <Badge className={`ref-tag ${tournament.status === 'in_progress' ? 'ref-tag-live' : ''}`}>
                  {tournament.status === 'in_progress' && <span className="live-indicator me-1"></span>}
                  {tournament.status?.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>
            </div>
            <Button className="btn-ref-outline" onClick={() => navigate(`/tournament/${id}`)}>
              <i className="bi bi-arrow-left me-2"></i>Back to Tournament
            </Button>
          </div>

          {/* Quick Stats */}
          <div className="ref-stats mt-4">
            <div className="ref-stat">
              <span className="ref-stat-num">{tournament.participants?.length || 0}</span>
              <span className="ref-stat-lbl">PLAYERS</span>
            </div>
            <div className="ref-stat">
              <span className="ref-stat-num ref-stat-active">{activeMatches.length}</span>
              <span className="ref-stat-lbl">ACTIVE</span>
            </div>
            <div className="ref-stat">
              <span className="ref-stat-num">{completedMatches.length}</span>
              <span className="ref-stat-lbl">COMPLETED</span>
            </div>
            <div className="ref-stat">
              <span className="ref-stat-num" style={{ color: violations.length > 0 ? '#ff3e3e' : undefined }}>
                {violations.length}
              </span>
              <span className="ref-stat-lbl">VIOLATIONS</span>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mt-3">{error}</Alert>}
        {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mt-3">{success}</Alert>}

        {/* ═══ TABS ═══ */}
        <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
          <Nav className="ref-nav mt-4 mb-4">
            <Nav.Item>
              <Nav.Link eventKey="streams" className="ref-nav-link">
                <i className="bi bi-broadcast me-2"></i>
                Live Streams
                {activeMatches.length > 0 && (
                  <Badge className="ref-nav-badge ms-2">{activeMatches.length}</Badge>
                )}
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="bracket" className="ref-nav-link">
                <i className="bi bi-diagram-3 me-2"></i>Bracket
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="participants" className="ref-nav-link">
                <i className="bi bi-people me-2"></i>Participants
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="violations" className="ref-nav-link">
                <i className="bi bi-exclamation-triangle me-2"></i>Violations
                {violations.length > 0 && (
                  <Badge bg="danger" className="ms-2">{violations.length}</Badge>
                )}
              </Nav.Link>
            </Nav.Item>
          </Nav>

          <Tab.Content>

            {/* ═══ STREAMS TAB ═══ */}
            <Tab.Pane eventKey="streams">
              {activeMatches.length === 0 ? (
                <div className="ref-empty-state">
                  <i className="bi bi-broadcast" style={{ fontSize: '3rem', color: 'var(--text-muted)' }}></i>
                  <h4 className="mt-3">No Active Matches</h4>
                  <p className="text-muted">Matches will appear here once both players are set and the match is in progress.</p>
                </div>
              ) : (
                activeMatches.map((match, idx) => {
                  const p1Twitch = getTwitchUsername(match.player1);
                  const p2Twitch = getTwitchUsername(match.player2);
                  const hasStreams = p1Twitch || p2Twitch;

                  return (
                    <Card className="ref-stream-card mb-4" key={`active-${idx}`}>
                      <Card.Header className="ref-stream-header">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                          <div className="d-flex align-items-center gap-2">
                            <Badge className="ref-tag-match">
                              {match.roundLabel} — Match #{match.matchNumber}
                            </Badge>
                            <Badge className="ref-tag-live">
                              <span className="live-indicator me-1"></span> NOW PLAYING
                            </Badge>
                          </div>
                          <Button
                            className="btn-ref-primary btn-sm"
                            onClick={() => handleSelectMatch(match)}
                          >
                            <i className="bi bi-pencil-square me-1"></i> Enter Result
                          </Button>
                        </div>
                      </Card.Header>
                      <Card.Body>
                        {/* Player names + VS */}
                        <div className="ref-matchup mb-3">
                          <div className="ref-matchup-player">
                            <span className="ref-player-name">{match.player1?.displayName}</span>
                            {p1Twitch && <span className="ref-twitch-tag"><i className="bi bi-twitch"></i> {p1Twitch}</span>}
                          </div>
                          <div className="ref-vs">VS</div>
                          <div className="ref-matchup-player">
                            <span className="ref-player-name">{match.player2?.displayName}</span>
                            {p2Twitch && <span className="ref-twitch-tag"><i className="bi bi-twitch"></i> {p2Twitch}</span>}
                          </div>
                        </div>

                        {/* Twitch Embeds side by side */}
                        {hasStreams ? (
                          <Row className="g-3">
                            <Col md={p1Twitch && p2Twitch ? 6 : 12}>
                              {p1Twitch ? (
                                <TwitchStreamEmbed channel={p1Twitch} height="320" />
                              ) : (
                                <div className="ref-no-stream">
                                  <i className="bi bi-camera-video-off"></i>
                                  <span>{match.player1?.displayName} — No Twitch linked</span>
                                </div>
                              )}
                            </Col>
                            {p2Twitch && (
                              <Col md={p1Twitch ? 6 : 12}>
                                <TwitchStreamEmbed channel={p2Twitch} height="320" />
                              </Col>
                            )}
                            {!p2Twitch && p1Twitch && (
                              <Col md={6}>
                                <div className="ref-no-stream">
                                  <i className="bi bi-camera-video-off"></i>
                                  <span>{match.player2?.displayName} — No Twitch linked</span>
                                </div>
                              </Col>
                            )}
                          </Row>
                        ) : (
                          <div className="ref-no-stream">
                            <i className="bi bi-camera-video-off"></i>
                            <span>Neither player has a Twitch channel linked</span>
                          </div>
                        )}
                      </Card.Body>
                    </Card>
                  );
                })
              )}

              {/* Up Next Section */}
              {upNextMatches.length > 0 && (
                <div className="mt-4">
                  <h5 className="ref-section-title">
                    <i className="bi bi-clock me-2"></i>UP NEXT
                  </h5>
                  <Row className="g-3">
                    {upNextMatches.slice(0, 6).map((match, idx) => (
                      <Col md={4} key={`next-${idx}`}>
                        <Card className="ref-next-card">
                          <Card.Body>
                            <Badge className="ref-tag-match mb-2">{match.roundLabel}</Badge>
                            <div className="ref-next-players">
                              <span className={match.player1?.userId ? '' : 'text-muted'}>
                                {match.player1?.displayName || 'TBD'}
                              </span>
                              <span className="ref-next-vs">vs</span>
                              <span className={match.player2?.userId ? '' : 'text-muted'}>
                                {match.player2?.displayName || 'TBD'}
                              </span>
                            </div>
                          </Card.Body>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                </div>
              )}
            </Tab.Pane>

            {/* ═══ BRACKET TAB ═══ */}
            <Tab.Pane eventKey="bracket">
              {renderBracketView(tournament, activeMatches, handleSelectMatch)}
            </Tab.Pane>

            {/* ═══ PARTICIPANTS TAB ═══ */}
            <Tab.Pane eventKey="participants">
              <Card className="ref-card">
                <Card.Header className="ref-card-header">
                  <h5 className="mb-0">Tournament Participants</h5>
                </Card.Header>
                <Card.Body>
                  <ListGroup variant="flush">
                    {tournament.participants?.map((p, idx) => {
                      const twitchUser = getTwitchUsername(p);
                      const vCount = violations.filter(v => v.participantId === p.userId).length;
                      return (
                        <ListGroup.Item key={p.userId || idx} className="ref-participant-item">
                          <div className="d-flex align-items-center gap-3">
                            <span className="ref-seed">#{idx + 1}</span>
                            <div>
                              <strong>{p.displayName || 'Unknown'}</strong>
                              {vCount > 0 && <Badge bg="danger" className="ms-2">{vCount}</Badge>}
                            </div>
                          </div>
                          <div className="d-flex gap-2 align-items-center">
                            {twitchUser ? (
                              <a
                                href={`https://twitch.tv/${twitchUser}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn-ref-twitch"
                              >
                                <i className="bi bi-twitch me-1"></i>{twitchUser}
                              </a>
                            ) : (
                              <span className="text-muted" style={{ fontSize: '0.8rem' }}>No Twitch</span>
                            )}
                            <Button
                              className="btn-ref-warn btn-sm"
                              onClick={() => {
                                setSelectedParticipant(p);
                                setShowViolationModal(true);
                              }}
                            >
                              <i className="bi bi-exclamation-triangle"></i>
                            </Button>
                          </div>
                        </ListGroup.Item>
                      );
                    })}
                    {(!tournament.participants || tournament.participants.length === 0) && (
                      <div className="ref-empty-state py-4">No participants registered</div>
                    )}
                  </ListGroup>
                </Card.Body>
              </Card>
            </Tab.Pane>

            {/* ═══ VIOLATIONS TAB ═══ */}
            <Tab.Pane eventKey="violations">
              <Card className="ref-card">
                <Card.Header className="ref-card-header d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Violation Log</h5>
                  <Button className="btn-ref-warn btn-sm" onClick={() => setShowViolationModal(true)}>
                    <i className="bi bi-plus me-1"></i>Add Violation
                  </Button>
                </Card.Header>
                <Card.Body>
                  {violations.length > 0 ? (
                    <div className="table-responsive">
                      <Table className="ref-table">
                        <thead>
                          <tr>
                            <th>Time</th>
                            <th>Player</th>
                            <th>Type</th>
                            <th>Note</th>
                            <th>By</th>
                          </tr>
                        </thead>
                        <tbody>
                          {violations.map((v) => (
                            <tr key={v.id}>
                              <td>{v.timestamp.toLocaleTimeString()}</td>
                              <td>{v.participantName}</td>
                              <td>
                                <Badge className={
                                  v.type === 'warning' ? 'ref-tag-warn' :
                                  v.type === 'disqualification' ? 'ref-tag-dq' : 'ref-tag-note'
                                }>
                                  {v.type}
                                </Badge>
                              </td>
                              <td>{v.note}</td>
                              <td>{v.addedBy}</td>
                            </tr>
                          ))}
                        </tbody>
                      </Table>
                    </div>
                  ) : (
                    <div className="ref-empty-state py-4">
                      <i className="bi bi-shield-check" style={{ fontSize: '2rem', color: 'var(--accent-green)' }}></i>
                      <p className="mt-2 mb-0">No violations recorded</p>
                    </div>
                  )}
                </Card.Body>
              </Card>
            </Tab.Pane>

          </Tab.Content>
        </Tab.Container>

        {/* ═══ MATCH RESULT MODAL ═══ */}
        <Modal show={showMatchModal} onHide={() => setShowMatchModal(false)} centered className="ref-modal">
          <Modal.Header closeButton className="ref-modal-header">
            <Modal.Title>Enter Match Result</Modal.Title>
          </Modal.Header>
          <Modal.Body className="ref-modal-body">
            {selectedMatch && (
              <>
                <div className="text-center mb-3">
                  <Badge className="ref-tag-match">
                    {selectedMatch.roundLabel} — Match #{selectedMatch.matchNumber}
                  </Badge>
                </div>

                <div className="ref-modal-player mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong>{selectedMatch.player1?.displayName || 'TBD'}</strong>
                    {getTwitchUsername(selectedMatch.player1) && (
                      <a
                        href={`https://twitch.tv/${getTwitchUsername(selectedMatch.player1)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ref-twitch btn-sm"
                      >
                        <i className="bi bi-twitch me-1"></i>Watch
                      </a>
                    )}
                  </div>
                  <Form.Control
                    type="number"
                    min="0"
                    value={player1Score}
                    onChange={(e) => setPlayer1Score(e.target.value === '' ? '' : parseInt(e.target.value) || 0)}
                    onBlur={(e) => { if (e.target.value === '') setPlayer1Score(0); }}
                    className="ref-score-input"
                  />
                </div>

                <div className="text-center my-2">
                  <span className="ref-vs-small">VS</span>
                </div>

                <div className="ref-modal-player mb-3">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <strong>{selectedMatch.player2?.displayName || 'TBD'}</strong>
                    {getTwitchUsername(selectedMatch.player2) && (
                      <a
                        href={`https://twitch.tv/${getTwitchUsername(selectedMatch.player2)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ref-twitch btn-sm"
                      >
                        <i className="bi bi-twitch me-1"></i>Watch
                      </a>
                    )}
                  </div>
                  <Form.Control
                    type="number"
                    min="0"
                    value={player2Score}
                    onChange={(e) => setPlayer2Score(e.target.value === '' ? '' : parseInt(e.target.value) || 0)}
                    onBlur={(e) => { if (e.target.value === '') setPlayer2Score(0); }}
                    className="ref-score-input"
                  />
                </div>

                {parseInt(player1Score) !== parseInt(player2Score) && player1Score !== '' && player2Score !== '' && (
                  <div className="ref-winner-preview">
                    Winner: <strong>
                      {parseInt(player1Score) > parseInt(player2Score)
                        ? selectedMatch.player1?.displayName
                        : selectedMatch.player2?.displayName}
                    </strong>
                  </div>
                )}
              </>
            )}
          </Modal.Body>
          <Modal.Footer className="ref-modal-footer">
            <Button variant="secondary" onClick={() => setShowMatchModal(false)}>Cancel</Button>
            <Button
              className="btn-ref-primary"
              onClick={handleSubmitResult}
              disabled={updating || player1Score === '' || player2Score === '' || parseInt(player1Score) === parseInt(player2Score)}
            >
              {updating ? 'Updating...' : 'Confirm Result & Advance'}
            </Button>
          </Modal.Footer>
        </Modal>

        {/* ═══ VIOLATION MODAL ═══ */}
        <Modal show={showViolationModal} onHide={() => setShowViolationModal(false)} centered className="ref-modal">
          <Modal.Header closeButton className="ref-modal-header">
            <Modal.Title>Log Violation</Modal.Title>
          </Modal.Header>
          <Modal.Body className="ref-modal-body">
            <Form.Group className="mb-3">
              <Form.Label>Participant</Form.Label>
              <Form.Select
                value={selectedParticipant?.userId || ''}
                onChange={(e) => {
                  const p = tournament.participants?.find(p => p.userId === e.target.value);
                  setSelectedParticipant(p || null);
                }}
                className="ref-form-control"
              >
                <option value="">Select participant...</option>
                {tournament.participants?.map((p) => (
                  <option key={p.userId} value={p.userId}>{p.displayName}</option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Type</Form.Label>
              <Form.Select
                value={violationType}
                onChange={(e) => setViolationType(e.target.value)}
                className="ref-form-control"
              >
                <option value="warning">Warning</option>
                <option value="note">Note</option>
                <option value="disqualification">Disqualification</option>
              </Form.Select>
            </Form.Group>

            <Form.Group className="mb-3">
              <Form.Label>Note</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                value={violationNote}
                onChange={(e) => setViolationNote(e.target.value)}
                placeholder="Describe the violation..."
                className="ref-form-control"
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="ref-modal-footer">
            <Button variant="secondary" onClick={() => setShowViolationModal(false)}>Cancel</Button>
            <Button className="btn-ref-warn" onClick={handleAddViolation} disabled={!selectedParticipant}>
              Log Violation
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// BRACKET VIEW (rendered inside the Bracket tab)
// ═══════════════════════════════════════════════════════════════
function renderBracketView(tournament, activeMatches, onSelectMatch) {
  const bracket = tournament?.bracket;
  if (!bracket) {
    return <div className="ref-empty-state py-5">Bracket has not been generated yet.</div>;
  }

  const activeMatchKeys = new Set(
    activeMatches.map(m => `${m.bracketType}-${m.roundNumber}-${m.matchNumber}`)
  );

  const isActive = (match, rn, bt) =>
    activeMatchKeys.has(`${bt}-${rn}-${match.matchNumber}`);

  const renderMatchCard = (match, roundNumber, bracketType) => {
    const active = isActive(match, roundNumber, bracketType);
    const completed = match.status === 'completed';
    const isBye = (!match.player1 || !match.player1.userId) && (!match.player2 || !match.player2.userId);

    if (isBye) return null;

    return (
      <div
        className={`ref-bracket-match ${completed ? 'ref-bm-done' : active ? 'ref-bm-active' : 'ref-bm-pending'}`}
        key={`${bracketType}-${roundNumber}-${match.matchNumber}`}
      >
        {active && <div className="ref-bm-live-tag"><span className="live-indicator"></span> LIVE</div>}
        <div className="ref-bm-header">
          <small>Match #{match.matchNumber}</small>
          {completed && <Badge bg="secondary" style={{ fontSize: '0.65rem' }}>Done</Badge>}
        </div>
        <div className={`ref-bm-player ${match.winner === match.player1?.userId ? 'ref-bm-winner' : ''}`}>
          <span>{match.player1?.displayName || 'TBD'}</span>
          {match.score && <span className="ref-bm-score">{match.score.player1}</span>}
        </div>
        <div className={`ref-bm-player ${match.winner === match.player2?.userId ? 'ref-bm-winner' : ''}`}>
          <span>{match.player2?.displayName || 'TBD'}</span>
          {match.score && <span className="ref-bm-score">{match.score.player2}</span>}
        </div>
        {active && (
          <Button className="btn-ref-primary btn-sm w-100 mt-2" onClick={() => onSelectMatch({
            ...match, roundNumber, bracketType,
            roundLabel: bracketType === 'losers' ? `Losers R${roundNumber}` : `Round ${roundNumber}`
          })}>
            Enter Result
          </Button>
        )}
      </div>
    );
  };

  const renderRounds = (rounds, bracketType, label) => (
    <div className="mb-4">
      <h5 className="ref-section-title">{label}</h5>
      <div className="ref-bracket-scroll">
        {rounds?.map((round, ri) => (
          <div key={ri} className="ref-bracket-round">
            <div className="ref-round-label">
              {ri === rounds.length - 1 && bracketType === 'winners' && bracket.format !== 'double-elimination'
                ? 'Finals'
                : `Round ${round.roundNumber}`}
            </div>
            <div className="d-flex flex-column gap-3">
              {round.matches?.map((match) =>
                renderMatchCard(match, round.roundNumber, bracketType)
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (bracket.format === 'single-elimination' || !bracket.format) {
    return renderRounds(bracket.rounds, 'winners', 'BRACKET');
  }

  if (bracket.format === 'double-elimination') {
    const wb = bracket.winnersBracket || bracket;
    return (
      <>
        {renderRounds(wb.rounds, 'winners', 'WINNERS BRACKET')}
        {bracket.losersBracket?.rounds?.length > 0 &&
          renderRounds(bracket.losersBracket.rounds, 'losers', 'LOSERS BRACKET')}
        {bracket.grandFinal && (
          <div className="mb-4">
            <h5 className="ref-section-title">GRAND FINALS</h5>
            {renderMatchCard(bracket.grandFinal, 0, 'grandFinal')}
          </div>
        )}
      </>
    );
  }

  if (bracket.format === 'round-robin') {
    return (
      <div>
        <h5 className="ref-section-title">ROUND ROBIN</h5>
        <Row className="g-3">
          {bracket.matches?.map((match, idx) => (
            <Col md={4} key={idx}>
              {renderMatchCard({ ...match, matchNumber: idx + 1 }, 1, 'round-robin')}
            </Col>
          ))}
        </Row>
      </div>
    );
  }

  return <div className="ref-empty-state">Unsupported bracket format: {bracket.format}</div>;
}

export default RefereeInterface;
