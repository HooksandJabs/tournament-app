// src/pages/TournamentBracket.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Container, Card, Button, Alert, Badge, Spinner, Modal, Form, Row, Col } from 'react-bootstrap';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';

// ═══════════════════════════════════════
// ELIMINATION TRACKER
// ═══════════════════════════════════════
function buildEliminationData(bracket) {
  if (!bracket) return { losses: {}, eliminated: new Set() };
  const losses = {};
  const recordLoss = (match) => {
    if (!match || match.status !== 'completed' || !match.winner) return;
    const loserId = match.player1?.userId === match.winner ? match.player2?.userId : match.player1?.userId;
    if (loserId) losses[loserId] = (losses[loserId] || 0) + 1;
  };
  if (bracket.format === 'double-elimination') {
    bracket.winnersBracket?.rounds?.forEach(r => r.matches?.forEach(recordLoss));
    bracket.losersBracket?.rounds?.forEach(r => r.matches?.forEach(recordLoss));
    if (bracket.grandFinal) recordLoss(bracket.grandFinal);
    if (bracket.grandFinalReset) recordLoss(bracket.grandFinalReset);
  } else if (bracket.format === 'single-elimination') {
    bracket.rounds?.forEach(r => r.matches?.forEach(recordLoss));
  }
  const eliminated = new Set();
  const threshold = bracket.format === 'double-elimination' ? 2 : 1;
  Object.entries(losses).forEach(([uid, count]) => { if (count >= threshold) eliminated.add(uid); });
  return { losses, eliminated };
}

// ═══════════════════════════════════════
// STYLES
// ═══════════════════════════════════════
const S = {
  page: { background: '#0d0d0d', minHeight: '100vh', color: '#f0f0f0', fontFamily: "'Outfit', 'Segoe UI', sans-serif", padding: '24px 0' },
  headerCard: { background: '#151515', border: '1px solid #2a2a2a', borderRadius: '12px', marginBottom: '24px' },
  title: { fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, fontSize: '1.5rem', color: '#f0f0f0', margin: 0 },
  tag: { fontFamily: "'Rajdhani', sans-serif", fontWeight: 600, fontSize: '0.7rem', letterSpacing: '1px', padding: '3px 8px', borderRadius: '4px', background: 'rgba(255,255,255,0.05)', color: '#999', border: '1px solid #2a2a2a' },
  bracketWrap: { background: '#151515', border: '1px solid #2a2a2a', borderRadius: '12px', padding: '24px', overflowX: 'auto' },
  roundsRow: { display: 'flex', gap: '28px', minWidth: 'max-content', paddingBottom: '12px' },
  roundCol: { minWidth: '230px', display: 'flex', flexDirection: 'column' },
  roundLabel: { fontFamily: "'Rajdhani', sans-serif", fontSize: '0.85rem', fontWeight: 700, letterSpacing: '1px', color: '#666', textTransform: 'uppercase', textAlign: 'center', paddingBottom: '10px', marginBottom: '14px', borderBottom: '1px solid #2a2a2a' },
  matchCard: (status, isActive) => ({
    background: '#1a1a1a', border: `1px solid ${isActive ? 'rgba(52,208,88,0.4)' : status === 'completed' ? '#222' : '#2a2a2a'}`,
    borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', transition: 'all 0.2s',
    opacity: status === 'completed' ? 0.85 : 1, position: 'relative',
    boxShadow: isActive ? '0 0 12px rgba(52,208,88,0.08)' : 'none'
  }),
  playerRow: (isWinner, isEliminated) => ({
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '4px 8px', borderRadius: '4px', marginBottom: '2px', fontSize: '0.85rem',
    color: isEliminated ? '#ff4444' : isWinner ? '#34d058' : '#ccc',
    background: isEliminated ? 'rgba(255,68,68,0.06)' : isWinner ? 'rgba(52,208,88,0.1)' : 'transparent',
    fontWeight: isWinner ? 600 : 400, textDecoration: isEliminated ? 'line-through' : 'none'
  }),
  score: { fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, color: '#00d4ff', fontSize: '0.9rem' },
  matchHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', fontSize: '0.75rem', color: '#555' },
  liveTag: { position: 'absolute', top: '-8px', right: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: "'Rajdhani', sans-serif", fontSize: '0.6rem', fontWeight: 700, letterSpacing: '1px', background: '#0d0d0d', color: '#34d058', padding: '2px 8px', borderRadius: '3px', border: '1px solid rgba(52,208,88,0.3)' },
  upNextTag: { position: 'absolute', top: '-8px', right: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: "'Rajdhani', sans-serif", fontSize: '0.6rem', fontWeight: 700, letterSpacing: '1px', background: '#0d0d0d', color: '#ffc940', padding: '2px 8px', borderRadius: '3px', border: '1px solid rgba(255,201,64,0.3)' },
  sectionTitle: { fontFamily: "'Rajdhani', sans-serif", fontSize: '1.1rem', fontWeight: 700, letterSpacing: '2px', color: '#999', textTransform: 'uppercase', marginBottom: '16px', marginTop: '8px' },
  champion: { background: 'linear-gradient(135deg, rgba(255,201,64,0.1), rgba(255,201,64,0.02))', border: '1px solid rgba(255,201,64,0.3)', borderRadius: '12px', padding: '24px', textAlign: 'center' },
  championName: { fontFamily: "'Rajdhani', sans-serif", fontSize: '1.5rem', fontWeight: 700, color: '#ffc940', marginTop: '8px' },
  byeText: { fontStyle: 'italic', color: '#444', fontSize: '0.8rem' },
  elimBadge: { fontSize: '0.55rem', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, letterSpacing: '1px', background: 'rgba(255,68,68,0.12)', color: '#ff4444', border: '1px solid rgba(255,68,68,0.2)', padding: '1px 5px', borderRadius: '3px', marginLeft: '6px' },
  lossBadge: (count) => ({ fontSize: '0.6rem', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, background: count >= 2 ? 'rgba(255,68,68,0.12)' : 'rgba(255,193,7,0.12)', color: count >= 2 ? '#ff4444' : '#ffc940', border: `1px solid ${count >= 2 ? 'rgba(255,68,68,0.2)' : 'rgba(255,193,7,0.2)'}`, padding: '0px 4px', borderRadius: '3px', marginLeft: '4px' }),
  gfNote: { fontSize: '0.75rem', color: '#ffc940', fontFamily: "'Rajdhani', sans-serif", fontWeight: 600, padding: '8px 12px', background: 'rgba(255,201,64,0.06)', border: '1px solid rgba(255,201,64,0.15)', borderRadius: '6px', marginBottom: '12px', textAlign: 'center' },
  resetNote: { fontSize: '0.8rem', color: '#00d4ff', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, padding: '10px 14px', background: 'rgba(0,212,255,0.06)', border: '1px solid rgba(0,212,255,0.15)', borderRadius: '6px', marginBottom: '12px', textAlign: 'center', letterSpacing: '1px' },
  modal: {
    content: { background: '#151515', border: '1px solid #2a2a2a', color: '#f0f0f0' },
    header: { background: '#1a1a1a', borderBottom: '1px solid #2a2a2a', color: '#f0f0f0' },
    footer: { background: '#1a1a1a', borderTop: '1px solid #2a2a2a' },
    input: { background: '#1a1a1a', border: '1px solid #2a2a2a', color: '#f0f0f0', fontFamily: "'Rajdhani', sans-serif", fontSize: '1.3rem', fontWeight: 700, textAlign: 'center', borderRadius: '8px', padding: '10px' },
    btn: { background: 'linear-gradient(135deg, #00d4ff, #0099cc)', border: 'none', color: '#000', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase' }
  }
};

const TournamentBracket = () => {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);
  const [p1Score, setP1Score] = useState(0);
  const [p2Score, setP2Score] = useState(0);
  const [updating, setUpdating] = useState(false);
  // Free-For-All heat entry
  const [selectedHeat, setSelectedHeat] = useState(null);
  const [heatScores, setHeatScores] = useState({});
  const [showHeatModal, setShowHeatModal] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    const unsub = onSnapshot(doc(db, 'tournaments', id), (snap) => {
      if (snap.exists()) setTournament({ id: snap.id, ...snap.data() });
      else setError('Tournament not found');
      setLoading(false);
    }, (err) => { console.error(err); setError('Failed to load'); setLoading(false); });
    return () => unsub();
  }, [id]);

  const elimData = useMemo(() => buildEliminationData(tournament?.bracket), [tournament?.bracket]);
  const isOrganizer = () => currentUser && tournament && tournament.createdBy === currentUser.uid;
  const isDE = tournament?.bracket?.format === 'double-elimination';
  const isFreefall = tournament?.bracket?.format === 'freefall';

  const getMatchStatus = (match) => {
    if (match.status === 'completed') return 'completed';
    if (match.player1?.userId && match.player2?.userId) return 'active';
    if (match.player1?.userId || match.player2?.userId) return 'upnext';
    return 'pending';
  };

  const handleMatchClick = (match, roundNumber, bracketType) => {
    if (!isOrganizer()) return;
    if (match.status === 'completed') return;
    if (!match.player1?.userId || !match.player2?.userId) return;
    setSelectedMatch({ ...match, roundNumber, bracketType });
    setP1Score(match.score?.player1 || 0);
    setP2Score(match.score?.player2 || 0);
    setShowResultModal(true);
  };

  const handleUpdateResult = async () => {
    if (!selectedMatch) return;
    const s1 = parseInt(p1Score) || 0;
    const s2 = parseInt(p2Score) || 0;
    if (s1 === s2) { setError('Scores cannot be equal.'); return; }
    setUpdating(true); setError('');
    try {
      const winnerId = s1 > s2 ? selectedMatch.player1?.userId : selectedMatch.player2?.userId;
      await tournamentService.updateMatchResult(id, selectedMatch.roundNumber, selectedMatch.matchNumber, winnerId, { player1: s1, player2: s2 }, selectedMatch.bracketType);
      setShowResultModal(false);
    } catch (err) { setError(err.message); } finally { setUpdating(false); }
  };

  // ── Free-For-All heat entry ──
  const handleHeatClick = (round, heat) => {
    if (!isOrganizer()) return;
    if (heat.status === 'completed') return;
    if (!heat.players || heat.players.length === 0) return;
    const init = {};
    heat.players.forEach(p => { init[p.userId] = 0; });
    setHeatScores(init);
    setSelectedHeat({
      roundNumber: round.roundNumber,
      heatNumber: heat.heatNumber,
      players: heat.players,
      advancing: heat.advancing,
      roundName: round.roundName || `Round ${round.roundNumber}`
    });
    setShowHeatModal(true);
  };

  const handleSubmitHeat = async () => {
    if (!selectedHeat) return;
    setUpdating(true); setError('');
    try {
      await tournamentService.submitHeatResults(id, selectedHeat.roundNumber, selectedHeat.heatNumber, heatScores);
      setShowHeatModal(false);
    } catch (err) { setError(err.message); } finally { setUpdating(false); }
  };

  const renderHeatCard = (round, heat) => {
    const completed = heat.status === 'completed';
    const ready = !completed && heat.players && heat.players.length > 0;
    const clickable = isOrganizer() && ready;
    const rows = completed ? (heat.results || []) : (heat.players || []);

    return (
      <div key={`${round.roundNumber}-${heat.heatNumber}`}
        style={{ ...S.matchCard(heat.status, ready), cursor: clickable ? 'pointer' : 'default' }}
        onClick={() => clickable && handleHeatClick(round, heat)}>
        {ready && <div style={S.liveTag}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#34d058', display: 'inline-block' }}></span> READY</div>}
        <div style={S.matchHeader}>
          <small>{round.heats.length > 1 ? `Heat #${heat.heatNumber}` : 'Lobby'} · top {heat.advancing} advance</small>
          {completed && <Badge bg="secondary" style={{ fontSize: '0.6rem' }}>Done</Badge>}
        </div>
        {rows.length === 0 ? (
          <div style={{ ...S.byeText, padding: '6px 8px' }}>Awaiting previous round…</div>
        ) : completed ? (
          rows.map((r) => (
            <div key={r.userId} style={S.playerRow(r.advanced, !r.advanced)}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ color: '#666', fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, minWidth: 16 }}>{r.placement}.</span>
                {r.displayName}
                {r.advanced ? ' ✅' : <span style={S.elimBadge}>OUT</span>}
              </span>
              <span style={S.score}>{r.score}</span>
            </div>
          ))
        ) : (
          rows.map((p, i) => (
            <div key={p.userId || i} style={S.playerRow(false, false)}>
              <span>{p.displayName || 'TBD'}</span>
              <span style={{ color: '#444' }}>—</span>
            </div>
          ))
        )}
        {clickable && <div style={{ textAlign: 'center', marginTop: 6 }}><small style={{ color: '#00d4ff', fontSize: '0.7rem' }}>Click to enter results</small></div>}
      </div>
    );
  };

  const renderFreefall = (bracket) => {
    const rounds = bracket.rounds || [];
    return (
      <div style={S.bracketWrap}>
        <div style={S.roundsRow}>
          {rounds.map((round) => (
            <div key={round.roundNumber} style={{ ...S.roundCol, minWidth: '260px' }}>
              <div style={S.roundLabel}>
                {round.roundName || `Round ${round.roundNumber}`}
                <div style={{ fontSize: '0.65rem', color: '#00d4ff', fontWeight: 600, marginTop: 2 }}>
                  {round.type === 'final' ? 'WINNER TAKES ALL' : `TOP ${round.advanceCount} ADVANCE`}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {round.heats?.map((heat) => renderHeatCard(round, heat))}
              </div>
            </div>
          ))}
        </div>
        {bracket.champion && renderChampion(bracket.champion)}
      </div>
    );
  };

  const renderPlayer = (match, playerKey) => {
    const player = match[playerKey];
    const isWinner = match.winner && match.winner === player?.userId;
    const isCompleted = match.status === 'completed';
    const isLoser = isCompleted && match.winner && player?.userId && match.winner !== player.userId;
    const isEliminated = player?.userId && elimData.eliminated.has(player.userId);
    const lossCount = player?.userId ? (elimData.losses[player.userId] || 0) : 0;

    return (
      <div style={S.playerRow(isWinner, isLoser && isEliminated)}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
          {player?.displayName || (player === null ? <span style={S.byeText}>BYE</span> : 'TBD')}
          {isWinner && ' 🏆'}
          {isDE && player?.userId && lossCount > 0 && !isEliminated && (
            <span style={S.lossBadge(lossCount)}>{lossCount}L</span>
          )}
          {isEliminated && isLoser && <span style={S.elimBadge}>ELIMINATED</span>}
        </span>
        <span>{match.score && <span style={S.score}>{match.score[playerKey]}</span>}</span>
      </div>
    );
  };

  const renderMatchCard = (match, roundNumber, bracketType, label) => {
    const mStatus = getMatchStatus(match);
    const isActive = mStatus === 'active';
    const isUpNext = mStatus === 'upnext';
    const isBye = !match.player1?.userId && !match.player2?.userId;
    if (isBye && match.status !== 'completed') return null;
    const clickable = isOrganizer() && isActive;

    return (
      <div key={`${bracketType}-${roundNumber}-${match.matchNumber}`}
        style={{ ...S.matchCard(match.status, isActive), cursor: clickable ? 'pointer' : 'default' }}
        onClick={() => clickable && handleMatchClick(match, roundNumber, bracketType)}>
        {isActive && <div style={S.liveTag}><span style={{ width: 5, height: 5, borderRadius: '50%', background: '#34d058', display: 'inline-block' }}></span> NOW PLAYING</div>}
        {isUpNext && <div style={S.upNextTag}>UP NEXT</div>}
        <div style={S.matchHeader}>
          <small>{label || `Match #${match.matchNumber}`}</small>
          {match.status === 'completed' && <Badge bg="secondary" style={{ fontSize: '0.6rem' }}>Done</Badge>}
        </div>
        {renderPlayer(match, 'player1')}
        {renderPlayer(match, 'player2')}
        {clickable && <div style={{ textAlign: 'center', marginTop: 6 }}><small style={{ color: '#00d4ff', fontSize: '0.7rem' }}>Click to enter result</small></div>}
      </div>
    );
  };

  const renderRounds = (rounds, bracketType) => (
    <div style={S.roundsRow}>
      {rounds?.map((round, ri) => (
        <div key={ri} style={S.roundCol}>
          <div style={S.roundLabel}>{ri === rounds.length - 1 && bracketType === 'winners' && !isDE ? 'FINALS' : `Round ${round.roundNumber}`}</div>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-around', flex: 1 }}>
            {round.matches?.map(match => renderMatchCard(match, round.roundNumber, bracketType))}
          </div>
        </div>
      ))}
    </div>
  );

  const renderBracket = () => {
    const bracket = tournament.bracket;
    if (!bracket) return <Alert variant="warning">Bracket has not been generated yet.</Alert>;

    if (bracket.format === 'single-elimination' || !bracket.format) {
      return (<div style={S.bracketWrap}>{renderRounds(bracket.rounds, 'winners')}{bracket.champion && renderChampion(bracket.champion)}</div>);
    }

    if (bracket.format === 'double-elimination') {
      const wb = bracket.winnersBracket || bracket;
      const gf = bracket.grandFinal;
      const gfr = bracket.grandFinalReset;

      return (
        <div style={S.bracketWrap}>
          <div style={S.sectionTitle}><i className="bi bi-trophy me-2" style={{ color: '#34d058' }}></i>WINNERS BRACKET</div>
          {renderRounds(wb.rounds, 'winners')}

          {bracket.losersBracket?.rounds?.length > 0 && (
            <>
              <div style={{ ...S.sectionTitle, marginTop: '24px' }}>
                <i className="bi bi-arrow-down-circle me-2" style={{ color: '#ffc940' }}></i>LOSERS BRACKET
                <span style={{ fontSize: '0.7rem', color: '#666', marginLeft: '8px', fontWeight: 400 }}>(lose here = eliminated)</span>
              </div>
              {renderRounds(bracket.losersBracket.rounds, 'losers')}
            </>
          )}

          {gf && (
            <>
              <div style={{ ...S.sectionTitle, marginTop: '24px' }}><i className="bi bi-star me-2" style={{ color: '#00d4ff' }}></i>GRAND FINALS</div>
              {gf.player1?.userId && gf.player2?.userId && gf.status !== 'completed' && (
                <div style={S.gfNote}>⚡ {gf.player1.displayName} (WB) is undefeated — {gf.player2.displayName} (LB) must win TWICE to take the title</div>
              )}
              {renderMatchCard({ ...gf, matchNumber: 1 }, 0, 'grandFinal', gfr ? 'Grand Finals — Match 1' : 'Grand Finals')}
              {gf.status === 'completed' && gf.winner === gf.player2?.userId && !bracket.champion && (
                <div style={S.resetNote}>🔄 BRACKET RESET — {gf.player2?.displayName} forces a reset! Both players have 1 loss. One more match decides it all.</div>
              )}
            </>
          )}

          {gfr && (
            <>
              <div style={{ ...S.sectionTitle, marginTop: '16px' }}><i className="bi bi-lightning me-2" style={{ color: '#ff3e3e' }}></i>GRAND FINALS — TRUE FINAL</div>
              {renderMatchCard({ ...gfr, matchNumber: 1 }, 0, 'grandFinalReset', 'Grand Finals — Match 2 (True Final)')}
            </>
          )}

          {bracket.champion && renderChampion(bracket.champion)}
        </div>
      );
    }

    if (bracket.format === 'freefall') {
      return renderFreefall(bracket);
    }

    if (bracket.format === 'round-robin') {
      return (<div style={S.bracketWrap}><Row className="g-3">{bracket.matches?.map((m, i) => <Col md={4} key={i}>{renderMatchCard({ ...m, matchNumber: i + 1 }, 1, 'round-robin')}</Col>)}</Row></div>);
    }
    return <Alert variant="info">Format not supported.</Alert>;
  };

  const renderChampion = (championId) => {
    const champ = tournament.participants?.find(p => p.userId === championId);
    if (!champ) return null;
    return (
      <div style={{ ...S.champion, marginTop: '24px' }}>
        <i className="bi bi-trophy-fill" style={{ fontSize: '2rem', color: '#ffc940' }}></i>
        <div style={S.championName}>{champ.displayName}</div>
        <div style={{ color: '#666', fontSize: '0.8rem', letterSpacing: '2px', textTransform: 'uppercase' }}>Tournament Champion</div>
      </div>
    );
  };

  if (loading) return <div style={{ ...S.page, display: 'flex', justifyContent: 'center', alignItems: 'center' }}><Spinner animation="border" variant="info" /></div>;
  if (!tournament) return <div style={S.page}><Container className="py-5"><Alert variant="danger">Tournament not found</Alert></Container></div>;

  return (
    <div style={S.page}>
      <Container fluid className="px-4">
        {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
        <Card style={S.headerCard}><Card.Body>
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div>
              <h2 style={S.title}>{tournament.name} — Bracket</h2>
              <div className="d-flex gap-2 mt-2 flex-wrap">
                {tournament.game && <Badge style={S.tag}>{tournament.game}</Badge>}
                <Badge style={S.tag}>{tournament.format?.replace('-', ' ').toUpperCase()}</Badge>
                <Badge style={S.tag}>{tournament.participants?.length || 0} Players</Badge>
                {tournament.status === 'in_progress' && <Badge style={{ ...S.tag, background: 'rgba(52,208,88,0.1)', color: '#34d058', borderColor: 'rgba(52,208,88,0.2)' }}>LIVE</Badge>}
              </div>
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <Button style={S.modal.btn} onClick={() => navigate(`/tournament/${id}`)}>Tournament Details</Button>
              {isOrganizer() && <Button variant="outline-light" size="sm" onClick={() => navigate(`/tournament/${id}/referee`)} style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 600 }}><i className="bi bi-broadcast me-1"></i>Referee View</Button>}
            </div>
          </div>
        </Card.Body></Card>
        {renderBracket()}
        <Modal show={showResultModal} onHide={() => setShowResultModal(false)} centered>
          <Modal.Header closeButton style={S.modal.header}>
            <Modal.Title style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700 }}>
              {selectedMatch?.bracketType === 'grandFinalReset' ? 'Grand Finals — True Final' : selectedMatch?.bracketType === 'grandFinal' ? 'Grand Finals' : 'Update Match Result'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body style={S.modal.content}>
            {selectedMatch && (<>
              {selectedMatch.bracketType === 'grandFinal' && <div style={{ ...S.gfNote, marginBottom: 16 }}>If {selectedMatch.player2?.displayName} (LB) wins, a bracket reset match will follow</div>}
              <div className="mb-3">
                <div className="d-flex justify-content-between mb-2">
                  <strong style={{ color: '#f0f0f0' }}>{selectedMatch.player1?.displayName}
                    {isDE && <span style={{ color: '#666', fontSize: '0.75rem', marginLeft: 6 }}>({elimData.losses[selectedMatch.player1?.userId] || 0} losses)</span>}
                  </strong>
                </div>
                <Form.Control type="number" min="0" value={p1Score} onChange={(e) => setP1Score(e.target.value === '' ? '' : parseInt(e.target.value) || 0)} onBlur={(e) => { if (e.target.value === '') setP1Score(0); }} style={S.modal.input} />
              </div>
              <div className="text-center my-2"><span style={{ fontFamily: "'Rajdhani', sans-serif", color: '#666', letterSpacing: '3px', fontWeight: 700 }}>VS</span></div>
              <div className="mb-3">
                <div className="d-flex justify-content-between mb-2">
                  <strong style={{ color: '#f0f0f0' }}>{selectedMatch.player2?.displayName}
                    {isDE && <span style={{ color: '#666', fontSize: '0.75rem', marginLeft: 6 }}>({elimData.losses[selectedMatch.player2?.userId] || 0} losses)</span>}
                  </strong>
                </div>
                <Form.Control type="number" min="0" value={p2Score} onChange={(e) => setP2Score(e.target.value === '' ? '' : parseInt(e.target.value) || 0)} onBlur={(e) => { if (e.target.value === '') setP2Score(0); }} style={S.modal.input} />
              </div>
              {parseInt(p1Score) !== parseInt(p2Score) && p1Score !== '' && p2Score !== '' && (
                <div style={{ textAlign: 'center', padding: '10px', background: 'rgba(52,208,88,0.08)', border: '1px solid rgba(52,208,88,0.2)', borderRadius: '8px', color: '#34d058', fontFamily: "'Rajdhani', sans-serif" }}>
                  Winner: <strong>{parseInt(p1Score) > parseInt(p2Score) ? selectedMatch.player1?.displayName : selectedMatch.player2?.displayName}</strong>
                </div>
              )}
            </>)}
          </Modal.Body>
          <Modal.Footer style={S.modal.footer}>
            <Button variant="secondary" onClick={() => setShowResultModal(false)}>Cancel</Button>
            <Button style={S.modal.btn} onClick={handleUpdateResult} disabled={updating || p1Score === '' || p2Score === '' || parseInt(p1Score) === parseInt(p2Score)}>
              {updating ? 'Updating...' : 'Confirm & Advance'}
            </Button>
          </Modal.Footer>
        </Modal>

        {/* ═══ FREE-FOR-ALL HEAT RESULTS MODAL ═══ */}
        <Modal show={showHeatModal} onHide={() => setShowHeatModal(false)} centered>
          <Modal.Header closeButton style={S.modal.header}>
            <Modal.Title style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700 }}>
              {selectedHeat?.roundName} — Heat {selectedHeat?.heatNumber}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body style={S.modal.content}>
            {selectedHeat && (<>
              <div style={{ ...S.gfNote, marginBottom: 16 }}>
                Enter each player's score. Top {selectedHeat.advancing} {selectedHeat.advancing === 1 ? 'advances (winner)' : 'advance'}. Highest score wins; ties break on kills then fewest deaths.
              </div>
              {selectedHeat.players.map((p) => (
                <div key={p.userId} className="d-flex align-items-center justify-content-between mb-2" style={{ gap: 12 }}>
                  <strong style={{ color: '#f0f0f0' }}>{p.displayName}</strong>
                  <Form.Control type="number" min="0"
                    style={{ ...S.modal.input, maxWidth: 110, fontSize: '1.1rem', padding: '6px' }}
                    value={heatScores[p.userId] ?? 0}
                    onChange={(e) => setHeatScores(prev => ({ ...prev, [p.userId]: e.target.value === '' ? '' : parseInt(e.target.value) || 0 }))}
                    onBlur={(e) => { if (e.target.value === '') setHeatScores(prev => ({ ...prev, [p.userId]: 0 })); }} />
                </div>
              ))}
            </>)}
          </Modal.Body>
          <Modal.Footer style={S.modal.footer}>
            <Button variant="secondary" onClick={() => setShowHeatModal(false)}>Cancel</Button>
            <Button style={S.modal.btn} onClick={handleSubmitHeat} disabled={updating}>
              {updating ? 'Submitting...' : 'Submit Results'}
            </Button>
          </Modal.Footer>
        </Modal>
      </Container>
    </div>
  );
};

export default TournamentBracket;
