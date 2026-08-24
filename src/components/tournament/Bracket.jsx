// src/components/tournament/Bracket.jsx
// start.gg-style double elimination bracket
import React, { useState, useEffect, useCallback } from 'react';
import { Badge, Button, Modal, Form, Alert, Table } from 'react-bootstrap';

/* ═══════════════════════════════════════════════════
   SEEDING — standard tournament seeding (1v16, 8v9…)
   ═══════════════════════════════════════════════════ */
const generateSeedOrder = (bracketSize) => {
  let seeds = [1, 2];
  while (seeds.length < bracketSize) {
    const out = [];
    const n = seeds.length * 2 + 1;
    for (const s of seeds) {
      out.push(s, n - s);
    }
    seeds = out;
  }
  return seeds;
};

/* ═══════════════════════════════════════════════════
   CONSTANTS
   ═══════════════════════════════════════════════════ */
const MATCH_W = 210;
const MATCH_H = 56;
const CONNECTOR_W = 28;

/* ═══════════════════════════════════════════════════
   MATCH CARD
   ═══════════════════════════════════════════════════ */
const MatchCard = ({ match, onClick }) => {
  if (!match) return null;

  const { player1: p1, player2: p2, winner, status, label } = match;
  const done = status === 'completed';
  const p1Win = done && winner === 'p1';
  const p2Win = done && winner === 'p2';
  const bye = p1?.bye || p2?.bye;
  const ready = p1 && p2 && !p1.tbd && !p2.tbd && !bye && !done;

  return (
    <div
      onClick={ready ? () => onClick(match) : undefined}
      style={{
        width: MATCH_W,
        borderRadius: 4,
        overflow: 'hidden',
        border: `1px solid ${done ? '#334155' : ready ? '#4A9EFF' : '#1e293b'}`,
        background: '#1e293b',
        cursor: ready ? 'pointer' : 'default',
        transition: 'border-color .15s, box-shadow .15s',
        flexShrink: 0,
      }}
      onMouseEnter={e => { if (ready) e.currentTarget.style.boxShadow = '0 0 12px rgba(74,158,255,.3)'; }}
      onMouseLeave={e => { e.currentTarget.style.boxShadow = 'none'; }}
    >
      {/* label bar */}
      <div style={{ fontSize: 9, color: '#475569', fontWeight: 700, letterSpacing: 1, padding: '2px 6px', background: '#0f172a', textTransform: 'uppercase' }}>
        {label}
      </div>

      {/* player rows */}
      {[
        { p: p1, isWin: p1Win, isLoss: done && !p1Win },
        { p: p2, isWin: p2Win, isLoss: done && !p2Win },
      ].map(({ p, isWin, isLoss }, i) => (
        <div
          key={i}
          style={{
            display: 'flex', alignItems: 'center',
            padding: '3px 6px', minHeight: 22,
            borderTop: i === 1 ? '1px solid #0f172a' : 'none',
            background: isWin ? 'rgba(74,222,128,.12)' : 'transparent',
            opacity: isLoss ? 0.45 : 1,
          }}
        >
          <span style={{ width: 22, fontSize: 10, color: '#64748b', fontWeight: 600, textAlign: 'center', flexShrink: 0 }}>
            {p?.seed ?? ''}
          </span>
          <span style={{
            flex: 1, fontSize: 12, fontWeight: isWin ? 700 : 500,
            color: p?.tbd || p?.bye ? '#4a5568' : isWin ? '#fff' : '#cbd5e1',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {p?.bye ? 'BYE' : p?.tbd ? 'TBD' : p?.name ?? 'TBD'}
          </span>
          <span style={{ width: 24, fontSize: 13, fontWeight: isWin ? 700 : 500, textAlign: 'center', color: isWin ? '#4ade80' : '#64748b', flexShrink: 0 }}>
            {done && !p?.bye && !p?.tbd ? (p?.score ?? '') : ''}
          </span>
        </div>
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════════════
   SVG CONNECTORS between two adjacent rounds
   ═══════════════════════════════════════════════════ */
const Connectors = ({ positions, nextPositions }) => {
  if (!positions.length || !nextPositions.length) return null;

  const maxY = Math.max(
    ...positions.map(p => p.y),
    ...nextPositions.map(p => p.y),
  ) + MATCH_H + 20;

  const paths = [];
  for (let i = 0; i < nextPositions.length; i++) {
    const top = positions[i * 2];
    const bot = positions[i * 2 + 1];
    const out = nextPositions[i];
    if (!top || !out) continue;

    const y1 = top.y + MATCH_H / 2;
    const y2 = bot ? bot.y + MATCH_H / 2 : y1;
    const yMid = out.y + MATCH_H / 2;
    const mx = CONNECTOR_W / 2;

    paths.push(
      <g key={i} opacity={0.35}>
        <line x1={0} y1={y1} x2={mx} y2={y1} stroke="#4A9EFF" strokeWidth={1.5} />
        {bot && <line x1={0} y1={y2} x2={mx} y2={y2} stroke="#4A9EFF" strokeWidth={1.5} />}
        {bot && <line x1={mx} y1={y1} x2={mx} y2={y2} stroke="#4A9EFF" strokeWidth={1.5} />}
        <line x1={mx} y1={yMid} x2={CONNECTOR_W} y2={yMid} stroke="#4A9EFF" strokeWidth={1.5} />
      </g>
    );
  }

  return <svg width={CONNECTOR_W} height={maxY} style={{ flexShrink: 0, display: 'block' }}>{paths}</svg>;
};

/* ═══════════════════════════════════════════════════
   BRACKET TREE — renders one side with connectors
   ═══════════════════════════════════════════════════ */
const BracketTree = ({ rounds, onMatchClick, roundLabels }) => {
  if (!rounds.length || !rounds[0].length) {
    return <div style={{ color: '#475569', padding: '60px 20px', textAlign: 'center' }}>No matches yet.</div>;
  }

  const baseGap = 8;

  // Compute y-positions per round
  const allPos = [];
  allPos.push(rounds[0].map((_, i) => ({ y: i * (MATCH_H + baseGap) })));

  for (let r = 1; r < rounds.length; r++) {
    const prev = allPos[r - 1];
    const curr = [];
    for (let m = 0; m < rounds[r].length; m++) {
      const top = prev[m * 2];
      const bot = prev[m * 2 + 1];
      if (top && bot) curr.push({ y: (top.y + bot.y) / 2 });
      else if (top) curr.push({ y: top.y });
      else curr.push({ y: m * (MATCH_H + baseGap) });
    }
    allPos.push(curr);
  }

  const totalH = Math.max(...allPos.flat().map(p => p.y)) + MATCH_H + 20;

  return (
    <div style={{ display: 'flex', alignItems: 'flex-start' }}>
      {rounds.map((round, rIdx) => (
        <React.Fragment key={rIdx}>
          <div style={{ flexShrink: 0 }}>
            {/* Round header */}
            <div style={{
              textAlign: 'center', padding: '6px 0', marginBottom: 4,
              color: '#64748b', fontWeight: 700, fontSize: 11,
              textTransform: 'uppercase', letterSpacing: 1.5, width: MATCH_W,
            }}>
              {roundLabels?.[rIdx] ?? `Round ${rIdx + 1}`}
            </div>
            {/* Matches */}
            <div style={{ position: 'relative', height: totalH }}>
              {round.map((match, mIdx) => (
                <div key={match.id} style={{ position: 'absolute', top: allPos[rIdx][mIdx]?.y ?? 0, left: 0 }}>
                  <MatchCard match={match} onClick={onMatchClick} />
                </div>
              ))}
            </div>
          </div>
          {/* Connectors */}
          {rIdx < rounds.length - 1 && (
            <div style={{ flexShrink: 0, paddingTop: 26 }}>
              <div style={{ height: totalH }}>
                <Connectors positions={allPos[rIdx]} nextPositions={allPos[rIdx + 1]} />
              </div>
            </div>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};

/* ═══════════════════════════════════════════════════
   SCORE REPORT MODAL
   ═══════════════════════════════════════════════════ */
const ReportModal = ({ show, match, onClose, onSubmit }) => {
  const [s1, setS1] = useState(0);
  const [s2, setS2] = useState(0);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (match) { setS1(0); setS2(0); setErr(''); }
  }, [match]);

  if (!match) return null;

  const submit = () => {
    const a = parseInt(s1) || 0;
    const b = parseInt(s2) || 0;
    if (a === b) { setErr('Scores cannot be tied.'); return; }
    onSubmit(match.id, a, b);
    onClose();
  };

  return (
    <Modal show={show} onHide={onClose} centered size="sm">
      <Modal.Header closeButton style={{ background: '#1a1a2e', color: '#fff', borderBottom: '1px solid #2d3748' }}>
        <Modal.Title style={{ fontSize: '1rem' }}>Report — {match.label}</Modal.Title>
      </Modal.Header>
      <Modal.Body style={{ background: '#1a1a2e', color: '#e2e8f0' }}>
        {err && <Alert variant="danger" className="py-1 mb-2" style={{ fontSize: 13 }}>{err}</Alert>}
        {[{ p: match.player1, val: s1, set: setS1 }, { p: match.player2, val: s2, set: setS2 }].map(({ p, val, set }, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>
              {p?.seed ? `[${p.seed}] ` : ''}{p?.name}
            </span>
            <Form.Control
              type="number" min={0} value={val}
              onChange={e => set(e.target.value)}
              style={{ width: 60, background: '#0f172a', color: '#fff', border: '1px solid #334155', textAlign: 'center' }}
            />
          </div>
        ))}
      </Modal.Body>
      <Modal.Footer style={{ background: '#1a1a2e', borderTop: '1px solid #2d3748' }}>
        <Button size="sm" variant="outline-secondary" onClick={onClose}>Cancel</Button>
        <Button size="sm" onClick={submit} style={{ background: '#4A9EFF', border: 'none' }}>Submit</Button>
      </Modal.Footer>
    </Modal>
  );
};

/* ═══════════════════════════════════════════════════
   STANDINGS TABLE
   ═══════════════════════════════════════════════════ */
const Standings = ({ stats }) => {
  const rows = Object.entries(stats)
    .map(([name, s]) => ({ name, ...s }))
    .sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.losses - b.losses;
    });
  if (!rows.length) return null;

  return (
    <div style={{ marginTop: 24 }}>
      <div style={{ color: '#64748b', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 8 }}>Standings</div>
      <Table size="sm" hover style={{ color: '#cbd5e1', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #1e293b' }}>
            <th style={{ color: '#475569' }}>#</th>
            <th style={{ color: '#475569' }}>Player</th>
            <th style={{ color: '#475569', textAlign: 'center' }}>W</th>
            <th style={{ color: '#475569', textAlign: 'center' }}>L</th>
            <th style={{ color: '#475569' }}>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name} style={{ borderColor: '#1e293b' }}>
              <td style={{ color: '#64748b' }}>{i + 1}</td>
              <td style={{ fontWeight: 600 }}>{r.name}</td>
              <td style={{ textAlign: 'center', color: '#4ade80' }}>{r.wins}</td>
              <td style={{ textAlign: 'center', color: '#f87171' }}>{r.losses}</td>
              <td>
                {r.eliminated
                  ? <Badge bg="danger" style={{ fontSize: 10 }}>Eliminated</Badge>
                  : r.losses > 0
                    ? <Badge bg="warning" text="dark" style={{ fontSize: 10 }}>Losers</Badge>
                    : <Badge bg="success" style={{ fontSize: 10 }}>Winners</Badge>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </div>
  );
};

/* ═══════════════════════════════════════════════════
   MAIN BRACKET COMPONENT
   ═══════════════════════════════════════════════════ */
const Bracket = ({ participants }) => {
  const [wRounds, setWRounds] = useState([]);
  const [lRounds, setLRounds] = useState([]);
  const [gf, setGf] = useState(null);
  const [gfReset, setGfReset] = useState(null);
  const [stats, setStats] = useState({});
  const [champion, setChampion] = useState(null);
  const [reporting, setReporting] = useState(null);
  const [tab, setTab] = useState('winners');

  const mkPlayer = (name, seed) => ({ name, seed, score: 0 });
  const mkTBD = () => ({ name: 'TBD', seed: null, score: 0, tbd: true });
  const mkBYE = () => ({ name: 'BYE', seed: null, score: 0, bye: true });

  /* ── Initialize bracket ── */
  useEffect(() => {
    if (!participants || participants.length < 2) return;
    build(participants);
  }, [participants]);

  const build = (players) => {
    const n = players.length;
    const size = Math.pow(2, Math.ceil(Math.log2(n)));
    const numR = Math.ceil(Math.log2(size));
    const seedOrder = generateSeedOrder(size);

    const st = {};
    players.forEach(p => { st[p] = { wins: 0, losses: 0, eliminated: false }; });

    // Winners Round 1
    const r1 = [];
    for (let i = 0; i < size / 2; i++) {
      const s1 = seedOrder[i * 2];
      const s2 = seedOrder[i * 2 + 1];
      const p1 = s1 <= n ? mkPlayer(players[s1 - 1], s1) : mkBYE();
      const p2 = s2 <= n ? mkPlayer(players[s2 - 1], s2) : mkBYE();
      const m = { id: `w-0-${i}`, label: `W${i + 1}`, player1: p1, player2: p2, winner: null, status: 'pending' };
      if (p1.bye) { m.winner = 'p2'; m.status = 'completed'; }
      else if (p2.bye) { m.winner = 'p1'; m.status = 'completed'; }
      r1.push(m);
    }

    // Remaining empty rounds
    const wR = [r1];
    let matchCounter = r1.length;
    for (let r = 1; r < numR; r++) {
      const cnt = Math.pow(2, numR - r - 1);
      const round = [];
      for (let m = 0; m < cnt; m++) {
        matchCounter++;
        let lbl;
        if (r === numR - 1) lbl = 'Winners Final';
        else if (r === numR - 2 && cnt <= 2) lbl = `WS${m + 1}`;
        else lbl = `W${matchCounter}`;
        round.push({ id: `w-${r}-${m}`, label: lbl, player1: mkTBD(), player2: mkTBD(), winner: null, status: 'pending' });
      }
      wR.push(round);
    }

    // Advance BYEs
    wR[0].forEach((m, idx) => {
      if (m.status === 'completed') {
        const w = m.winner === 'p1' ? { ...m.player1, score: 0 } : { ...m.player2, score: 0 };
        const nm = Math.floor(idx / 2);
        const slot = idx % 2 === 0 ? 'player1' : 'player2';
        if (wR[1]?.[nm]) wR[1][nm][slot] = w;
      }
    });

    // If both players in a R2 match are filled from BYE advancements, it's ready.
    // No further auto-advance needed — user reports scores from here.

    // Losers bracket — built dynamically
    const lR = [];

    setWRounds(wR);
    setLRounds(lR);
    setGf(null);
    setGfReset(null);
    setStats(st);
    setChampion(null);
  };

  /* ── Stats ── */
  const bumpStats = useCallback((name, win) => {
    if (!name || name === 'TBD' || name === 'BYE') return;
    setStats(prev => {
      const c = prev[name] || { wins: 0, losses: 0, eliminated: false };
      if (win) return { ...prev, [name]: { ...c, wins: c.wins + 1 } };
      const nl = c.losses + 1;
      return { ...prev, [name]: { ...c, losses: nl, eliminated: nl >= 2 } };
    });
  }, []);

  /* ── Drop to losers ── */
  const dropToLosers = useCallback((player, fromWinnersRound) => {
    setLRounds(prev => {
      const lb = JSON.parse(JSON.stringify(prev));
      const targetR = fromWinnersRound * 2;
      while (lb.length <= targetR) lb.push([]);

      for (const m of lb[targetR]) {
        if (m.player1?.tbd) { m.player1 = { ...player, score: 0, tbd: false }; return lb; }
        if (m.player2?.tbd) { m.player2 = { ...player, score: 0, tbd: false }; return lb; }
      }
      lb[targetR].push({
        id: `l-${targetR}-${lb[targetR].length}`,
        label: `L${lb.flat().length + 1}`,
        player1: { ...player, score: 0 },
        player2: mkTBD(),
        winner: null, status: 'pending',
      });
      return lb;
    });
  }, []);

  /* ── REPORT SCORE ── */
  const handleReport = useCallback((matchId, s1, s2) => {
    const winKey = s1 > s2 ? 'p1' : 'p2';

    // Grand Finals Reset
    if (matchId === 'gf-reset') {
      setGfReset(prev => {
        const m = JSON.parse(JSON.stringify(prev));
        m.player1.score = s1; m.player2.score = s2;
        m.winner = winKey; m.status = 'completed';
        const w = winKey === 'p1' ? m.player1 : m.player2;
        const l = winKey === 'p1' ? m.player2 : m.player1;
        bumpStats(w.name, true); bumpStats(l.name, false);
        setChampion(w.name);
        return m;
      });
      return;
    }

    // Grand Finals
    if (matchId === 'gf') {
      setGf(prev => {
        const m = JSON.parse(JSON.stringify(prev));
        m.player1.score = s1; m.player2.score = s2;
        m.winner = winKey; m.status = 'completed';
        const w = winKey === 'p1' ? m.player1 : m.player2;
        const l = winKey === 'p1' ? m.player2 : m.player1;
        bumpStats(w.name, true); bumpStats(l.name, false);
        if (winKey === 'p1') {
          setChampion(w.name);
        } else {
          setGfReset({
            id: 'gf-reset', label: 'Grand Finals Reset',
            player1: { ...m.player1, score: 0 },
            player2: { ...m.player2, score: 0 },
            winner: null, status: 'pending',
          });
        }
        return m;
      });
      return;
    }

    // Winners bracket
    for (let r = 0; r < wRounds.length; r++) {
      const mi = wRounds[r].findIndex(m => m.id === matchId);
      if (mi === -1) continue;

      setWRounds(prev => {
        const wr = JSON.parse(JSON.stringify(prev));
        const m = wr[r][mi];
        m.player1.score = s1; m.player2.score = s2;
        m.winner = winKey; m.status = 'completed';
        const w = winKey === 'p1' ? m.player1 : m.player2;
        const l = winKey === 'p1' ? m.player2 : m.player1;
        bumpStats(w.name, true); bumpStats(l.name, false);

        // advance winner
        const nr = r + 1;
        if (nr < wr.length) {
          const nm = Math.floor(mi / 2);
          const slot = mi % 2 === 0 ? 'player1' : 'player2';
          if (wr[nr][nm]) wr[nr][nm][slot] = { ...w, score: 0, tbd: false };
        } else {
          setGf(gfp => ({
            id: 'gf', label: 'Grand Finals',
            player1: { ...w, score: 0 },
            player2: gfp?.player2?.tbd === false ? gfp.player2 : mkTBD(),
            winner: null, status: 'pending',
          }));
        }

        // drop loser to losers
        if (!l.bye && !l.tbd) dropToLosers(l, r);

        return wr;
      });
      return;
    }

    // Losers bracket
    for (let r = 0; r < lRounds.length; r++) {
      const mi = lRounds[r].findIndex(m => m.id === matchId);
      if (mi === -1) continue;

      setLRounds(prev => {
        const lr = JSON.parse(JSON.stringify(prev));
        const m = lr[r][mi];
        m.player1.score = s1; m.player2.score = s2;
        m.winner = winKey; m.status = 'completed';
        const w = winKey === 'p1' ? m.player1 : m.player2;
        const l = winKey === 'p1' ? m.player2 : m.player1;
        bumpStats(w.name, true); bumpStats(l.name, false);

        // Check if this is the last match in the last active round
        const activeRounds = lr.map((rd, idx) => ({ rd, idx })).filter(x => x.rd.length > 0);
        const lastActiveRoundIdx = activeRounds.length ? activeRounds[activeRounds.length - 1].idx : -1;
        const isLast = r === lastActiveRoundIdx && lr[r].filter(x => x.status !== 'completed').length === 1; // this is the last uncompleted

        if (isLast && lr[r].length === 1) {
          // Losers champion → GF
          setGf(gfp => ({
            id: 'gf', label: 'Grand Finals',
            player1: gfp?.player1?.tbd === false ? gfp.player1 : mkTBD(),
            player2: { ...w, score: 0 },
            winner: null, status: 'pending',
          }));
        } else {
          // Advance in losers
          const nr = r + 1;
          while (lr.length <= nr) lr.push([]);
          let placed = false;
          for (const nm of lr[nr]) {
            if (nm.player1?.tbd) { nm.player1 = { ...w, score: 0, tbd: false }; placed = true; break; }
            if (nm.player2?.tbd) { nm.player2 = { ...w, score: 0, tbd: false }; placed = true; break; }
          }
          if (!placed) {
            lr[nr].push({
              id: `l-${nr}-${lr[nr].length}`,
              label: `L${lr.flat().length + 1}`,
              player1: { ...w, score: 0 },
              player2: mkTBD(),
              winner: null, status: 'pending',
            });
          }
        }
        return lr;
      });
      return;
    }
  }, [wRounds, lRounds, bumpStats, dropToLosers]);

  /* ── Labels ── */
  const wLabels = wRounds.map((_, i) => {
    if (i === wRounds.length - 1) return 'Winners Final';
    if (i === wRounds.length - 2 && wRounds.length > 2) return 'Winners Semis';
    return `Winners R${i + 1}`;
  });

  const activeLosers = lRounds.filter(r => r.length > 0);
  const lLabels = activeLosers.map((_, i) => {
    if (i === activeLosers.length - 1 && activeLosers.length > 1) return 'Losers Final';
    return `Losers R${i + 1}`;
  });

  /* ═══ RENDER ═══ */
  return (
    <div style={{
      background: '#0f172a', borderRadius: 10, padding: 20,
      color: '#e2e8f0',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    }}>
      {/* Champion */}
      {champion && (
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14,
          background: 'linear-gradient(135deg, #f59e0b, #d97706)',
          borderRadius: 10, padding: '16px 24px', marginBottom: 20,
        }}>
          <span style={{ fontSize: '2rem' }}>🏆</span>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 3, color: 'rgba(0,0,0,.5)', textTransform: 'uppercase' }}>Tournament Champion</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#000' }}>{champion}</div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 3, marginBottom: 20, background: '#1e293b', borderRadius: 6, padding: 3 }}>
        {['winners', 'losers', 'finals'].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: '8px 12px', border: 'none', borderRadius: 4, fontWeight: 600, fontSize: 13,
            cursor: 'pointer', transition: 'all .15s',
            background: tab === t ? '#4A9EFF' : 'transparent',
            color: tab === t ? '#fff' : '#94a3b8',
          }}>
            {t === 'winners' ? 'Winners' : t === 'losers' ? 'Losers' : 'Grand Finals'}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ overflowX: 'auto', paddingBottom: 12 }}>
        {tab === 'winners' && (
          <BracketTree rounds={wRounds} onMatchClick={setReporting} roundLabels={wLabels} />
        )}
        {tab === 'losers' && (
          activeLosers.length === 0
            ? <div style={{ color: '#475569', padding: '60px 20px', textAlign: 'center' }}>
                Losers bracket populates as winners bracket matches complete.
              </div>
            : <BracketTree rounds={activeLosers} onMatchClick={setReporting} roundLabels={lLabels} />
        )}
        {tab === 'finals' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28, padding: '40px 0' }}>
            {gf ? (
              <>
                <div>
                  <div style={{ textAlign: 'center', color: '#64748b', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>
                    Grand Finals
                  </div>
                  <MatchCard match={gf} onClick={setReporting} />
                  {gf.status === 'completed' && gf.winner === 'p2' && (
                    <div style={{ textAlign: 'center', marginTop: 6 }}>
                      <Badge bg="warning" text="dark" style={{ fontSize: 11 }}>Bracket Reset!</Badge>
                    </div>
                  )}
                </div>
                {gfReset && (
                  <div>
                    <div style={{ textAlign: 'center', color: '#f59e0b', fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>
                      Grand Finals Reset
                    </div>
                    <MatchCard match={gfReset} onClick={setReporting} />
                  </div>
                )}
              </>
            ) : (
              <div style={{ color: '#475569', padding: '60px 20px', textAlign: 'center' }}>
                Grand Finals appear once both brackets determine their champions.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Standings */}
      <Standings stats={stats} />

      {/* Modal */}
      <ReportModal show={!!reporting} match={reporting} onClose={() => setReporting(null)} onSubmit={handleReport} />
    </div>
  );
};

export default Bracket;
