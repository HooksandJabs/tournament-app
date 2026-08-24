// src/pages/StreamSetup.jsx
import React, { useState, useEffect } from 'react';
import './StreamSetup.css';

const StreamSetup = () => {
  const [activeTab, setActiveTab] = useState('streams');
  const [tournamentData, setTournamentData] = useState({
    participants: [],
    violations: [],
    currentWinner: null,
    proofImage: null,
    tournamentStatus: 'setup',
    selectedParticipant: null
  });

  // Sample tournament participants (replace with your API call)
  const sampleParticipants = [
    { id: 1, username: 'ProGamer_Alpha', userId: 'user123', team: 'Team Phoenix', rank: 'Diamond' },
    { id: 2, username: 'StreamMaster99', userId: 'user456', team: 'Solo', rank: 'Master' },
    { id: 3, username: 'TourneyKing', userId: 'user789', team: 'Team Thunder', rank: 'Grandmaster' },
    { id: 4, username: 'ElitePlayer_X', userId: 'user101', team: 'Team Storm', rank: 'Diamond' },
    { id: 5, username: 'GameChamp2024', userId: 'user202', team: 'Solo', rank: 'Master' },
    { id: 6, username: 'SkillMaster', userId: 'user303', team: 'Team Blaze', rank: 'Diamond' }
  ];

  useEffect(() => {
    // Auto-load participants on mount
    loadTournamentParticipants();
  }, []);

  const loadTournamentParticipants = () => {
    const loadedParticipants = sampleParticipants.map(participant => ({
      ...participant,
      isLive: Math.random() > 0.3,
      viewers: Math.floor(Math.random() * 1000) + 10,
      title: `${participant.username}'s Tournament Stream`,
      violations: 0,
      status: 'active'
    }));

    setTournamentData(prev => ({
      ...prev,
      participants: loadedParticipants
    }));
  };

  const updateTournamentData = (updates) => {
    setTournamentData(prev => ({ ...prev, ...updates }));
  };

  const startTournament = () => {
    if (tournamentData.participants.length === 0) {
      alert('Please load tournament participants first');
      return;
    }
    updateTournamentData({ tournamentStatus: 'active' });
  };

  const pauseTournament = () => {
    updateTournamentData({ tournamentStatus: 'paused' });
  };

  return (
    <div className="tournament-hub">
      <div className="tournament-header">
        <div className="nav-tabs">
          <button
            className={`nav-tab ${activeTab === 'streams' ? 'active' : ''}`}
            onClick={() => setActiveTab('streams')}
          >
            Stream Management
          </button>
          <button
            className={`nav-tab ${activeTab === 'referee' ? 'active' : ''}`}
            onClick={() => setActiveTab('referee')}
          >
            Referee Interface
          </button>
          <button
            className={`nav-tab ${activeTab === 'results' ? 'active' : ''}`}
            onClick={() => setActiveTab('results')}
          >
            Results & Proof
          </button>
        </div>
      </div>

      <div className="tournament-content">
        {activeTab === 'streams' && (
          <ParticipantsTab
            tournamentData={tournamentData}
            onLoadParticipants={loadTournamentParticipants}
            onStartTournament={startTournament}
            onPauseTournament={pauseTournament}
          />
        )}

        {activeTab === 'referee' && (
          <RefereeTab
            tournamentData={tournamentData}
            onUpdateData={updateTournamentData}
          />
        )}

        {activeTab === 'results' && (
          <ResultsTab
            tournamentData={tournamentData}
            onUpdateData={updateTournamentData}
          />
        )}
      </div>
    </div>
  );
};

// Participants Tab Component
const ParticipantsTab = ({
  tournamentData,
  onLoadParticipants,
  onStartTournament,
  onPauseTournament
}) => {
  const { participants, tournamentStatus } = tournamentData;
  const liveCount = participants.filter(p => p.isLive).length;

  return (
    <div className="tab-content">
      <div className="tournament-info">
        <div className="info-card">
          <h3>Tournament Status</h3>
          <p>{tournamentStatus === 'active' ? 'Live' : tournamentStatus === 'paused' ? 'Paused' : 'Setup'}</p>
        </div>
        <div className="info-card">
          <h3>Live Streams</h3>
          <p>{liveCount}</p>
        </div>
        <div className="info-card">
          <h3>Total Participants</h3>
          <p>{participants.length}</p>
        </div>
        <div className="info-card">
          <h3>Tournament ID</h3>
          <p>TOURN-2025-001</p>
        </div>
      </div>

      <div className="tournament-setup">
        <h3>🏆 Tournament Participants</h3>
        <p>Load participants from tournament registration:</p>
        <div className="tournament-controls">
          <button className="btn btn-primary" onClick={onLoadParticipants}>
            Load Tournament Data
          </button>
          <button className="btn btn-success" onClick={onStartTournament}>
            Start Tournament
          </button>
          <button className="btn btn-warning" onClick={onPauseTournament}>
            Pause Tournament
          </button>
        </div>
      </div>

      <div className="participants-list">
        <h4>Registered Participants:</h4>
        <div className="participant-cards">
          {participants.map(participant => (
            <div
              key={participant.id}
              className={`participant-card ${participant.isLive ? 'live' : ''} ${participant.violations > 0 ? 'violation' : ''}`}
            >
              <div className="participant-info">
                <div className="participant-avatar">
                  {participant.username.charAt(0)}
                </div>
                <div className="participant-details">
                  <h5>{participant.username}</h5>
                  <p>{participant.team} • {participant.rank}</p>
                </div>
              </div>
              <div className="participant-status">
                <div className={`status-indicator ${participant.isLive ? 'live' : ''}`}></div>
                <span>{participant.isLive ? 'LIVE' : 'OFFLINE'}</span>
                {participant.violations > 0 && (
                  <span style={{color: '#dc3545'}}>⚠️ {participant.violations}</span>
                )}
                <span style={{fontSize: '12px', color: '#b0b0b0'}}>
                  {participant.viewers} viewers
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="streams-grid">
        {participants.filter(p => p.isLive).map(participant => (
          <StreamCard key={participant.id} participant={participant} />
        ))}
      </div>
    </div>
  );
};

// Referee Tab Component
const RefereeTab = ({ tournamentData, onUpdateData }) => {
  const [currentLayout, setCurrentLayout] = useState('grid2x2');
  const [focusedStream, setFocusedStream] = useState(null);

  const { participants, violations, selectedParticipant } = tournamentData;
  const liveParticipants = participants.filter(p => p.isLive && p.status !== 'disqualified');
  const violationsCount = participants.reduce((sum, p) => sum + p.violations, 0);
  const totalViewers = liveParticipants.reduce((sum, p) => sum + p.viewers, 0);

  const flagViolation = (participantId) => {
    const updatedParticipants = participants.map(p =>
      p.id === participantId
        ? { ...p, violations: p.violations + 1 }
        : p
    );

    const participant = participants.find(p => p.id === participantId);
    const newViolation = {
      id: Date.now(),
      text: `Rule violation flagged for ${participant?.username}`,
      type: 'violation',
      timestamp: new Date()
    };

    onUpdateData({
      participants: updatedParticipants,
      violations: [...violations, newViolation],
      selectedParticipant: participantId
    });
  };

  const selectParticipant = (participantId) => {
    onUpdateData({ selectedParticipant: participantId });
  };

  const disqualifyPlayer = () => {
    if (!selectedParticipant) {
      alert('Please select a participant first');
      return;
    }

    const participant = participants.find(p => p.id === selectedParticipant);
    if (participant && window.confirm(`Are you sure you want to disqualify ${participant.username}?`)) {
      const updatedParticipants = participants.map(p =>
        p.id === selectedParticipant
          ? { ...p, status: 'disqualified', isLive: false }
          : p
      );

      const newViolation = {
        id: Date.now(),
        text: `${participant.username} has been disqualified`,
        type: 'disqualified',
        timestamp: new Date()
      };

      onUpdateData({
        participants: updatedParticipants,
        violations: [...violations, newViolation]
      });
    }
  };

  const markForReview = () => {
    if (!selectedParticipant) {
      alert('Please select a participant first');
      return;
    }

    const participant = participants.find(p => p.id === selectedParticipant);
    const newViolation = {
      id: Date.now(),
      text: `${participant?.username} marked for post-tournament review`,
      type: 'review',
      timestamp: new Date()
    };

    onUpdateData({
      violations: [...violations, newViolation]
    });
  };

  const selectedPlayer = participants.find(p => p.id === selectedParticipant);

  return (
    <div className="tab-content">
      <div className="referee-header">
        <div className="referee-controls-main">
          <h3>🎯 Referee Dashboard - Rule Monitoring</h3>
          <div className="view-controls">
            <button
              className={`btn btn-primary ${currentLayout === 'grid2x2' ? 'active' : ''}`}
              onClick={() => setCurrentLayout('grid2x2')}
            >
              2x2 Grid
            </button>
            <button
              className={`btn btn-primary ${currentLayout === 'grid3x3' ? 'active' : ''}`}
              onClick={() => setCurrentLayout('grid3x3')}
            >
              3x3 Grid
            </button>
            <button
              className={`btn btn-primary ${currentLayout === 'list' ? 'active' : ''}`}
              onClick={() => setCurrentLayout('list')}
            >
              List View
            </button>
          </div>
        </div>

        <div className="quick-stats">
          <div className="stat-item">
            <span className="stat-number">{liveParticipants.length}</span>
            <span className="stat-label">Live Streams</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{violationsCount}</span>
            <span className="stat-label">Rule Violations</span>
          </div>
          <div className="stat-item">
            <span className="stat-number">{totalViewers.toLocaleString()}</span>
            <span className="stat-label">Total Viewers</span>
          </div>
        </div>
      </div>

      {/* Multi Stream Viewer */}
      <div className={`multi-stream-container stream-${currentLayout}`}>
        {liveParticipants.length === 0 ? (
          <div className="no-streams">
            <h3>No Live Streams</h3>
            <p>Waiting for participants to go live...</p>
          </div>
        ) : (
          liveParticipants.map((participant) => (
            <div
              key={participant.id}
              className={`referee-stream-item ${participant.violations > 0 ? 'flagged' : ''} ${focusedStream === participant.id ? 'focused' : ''}`}
              onClick={() => setFocusedStream(focusedStream === participant.id ? null : participant.id)}
            >
              <div className="referee-stream-header">
                <div className="stream-title">{participant.username} ({participant.team})</div>
                <div className="stream-status-badge">
                  <div className="status-indicator live"></div>
                  <span>{participant.viewers} viewers</span>
                  {participant.violations > 0 && (
                    <span style={{color: '#ff6b6b'}}>⚠️{participant.violations}</span>
                  )}
                </div>
              </div>

              {focusedStream === participant.id && <div className="focus-indicator">👁</div>}

              <div className="referee-stream-video">
                <div className={`placeholder-video ${participant.violations > 0 ? 'flagged-video' : ''}`}>
                  <div className="placeholder-content">
                    <div className="fake-video-player">
                      <div className="fake-video-screen">
                        <div className="fake-game-ui">
                          <div className="fake-health-bar"></div>
                          <div className="fake-minimap"></div>
                          <div className="fake-crosshair">+</div>
                          <div className="fake-score">Score: {Math.floor(Math.random() * 5000)}</div>
                        </div>
                      </div>
                      <div className="fake-controls">
                        <span>🔴 LIVE</span>
                        <span>{participant.viewers} viewers</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="referee-stream-controls">
                <button
                  className="btn btn-warning"
                  onClick={(e) => { e.stopPropagation(); flagViolation(participant.id); }}
                >
                  ⚠️
                </button>
                <button
                  className="btn btn-primary"
                  onClick={(e) => { e.stopPropagation(); setFocusedStream(focusedStream === participant.id ? null : participant.id); }}
                >
                  👁
                </button>
                <button
                  className="btn btn-danger"
                  onClick={(e) => { e.stopPropagation(); selectParticipant(participant.id); }}
                >
                  📋
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Violation Logger */}
      <div className="rule-monitoring-panel">
        <h3>📋 Rule Violations Log</h3>
        <div className="violations-area">
          {violations.map((violation) => (
            <div key={violation.id} className={`violation-entry ${violation.type}`}>
              <strong>
                {violation.type === 'violation' ? '⚠️ Violation' :
                 violation.type === 'review' ? '📝 Review' :
                 violation.type === 'disqualified' ? '❌ Disqualified' :
                 'ℹ️ System'}:
              </strong> {violation.text}
              <small style={{float: 'right', color: '#b0b0b0'}}>
                {violation.timestamp.toLocaleTimeString()}
              </small>
            </div>
          ))}
        </div>
        <div className="rule-actions">
          <button
            className="btn btn-danger"
            onClick={disqualifyPlayer}
            disabled={!selectedParticipant}
          >
            ❌ Disqualify Player
            {selectedPlayer && ` (${selectedPlayer.username})`}
          </button>
          <button
            className="btn btn-warning"
            onClick={markForReview}
            disabled={!selectedParticipant}
          >
            📝 Mark for Review
            {selectedPlayer && ` (${selectedPlayer.username})`}
          </button>
        </div>
      </div>
    </div>
  );
};

// Stream Card Component
const StreamCard = ({ participant }) => {
  return (
    <div className="stream-card">
      <div className="stream-header">
        <h4>{participant.username}</h4>
        <div className="stream-status">
          <div className={`status-indicator ${participant.isLive ? 'live' : ''}`}></div>
          <span>{participant.isLive ? 'LIVE' : 'OFFLINE'}</span>
        </div>
      </div>
      <div className={`stream-embed ${participant.isLive ? 'live' : ''}`}>
        {participant.isLive ? (
          <div className="placeholder-video">
            <div className="placeholder-content">
              <div className="fake-video-player">
                <div className="fake-video-screen">
                  <div className="fake-game-ui">
                    <div className="fake-health-bar"></div>
                    <div className="fake-minimap"></div>
                    <div className="fake-crosshair">+</div>
                    <div className="fake-score">Score: {Math.floor(Math.random() * 5000)}</div>
                  </div>
                </div>
                <div className="fake-controls">
                  <span>🔴 LIVE</span>
                  <span>{participant.viewers} viewers</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="placeholder-video offline">
            <div className="placeholder-content">📺 Stream Offline</div>
          </div>
        )}
      </div>
      <div className="stream-info">
        <p><strong>Title:</strong> {participant.title || 'No title'}</p>
        <p><strong>Viewers:</strong> {participant.isLive ? participant.viewers : 0}</p>
      </div>
    </div>
  );
};

// Results Tab Component
const ResultsTab = ({ tournamentData, onUpdateData }) => {
  const { currentWinner, proofImage } = tournamentData;

  const handleProofUpload = (event) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = function(e) {
        onUpdateData({ proofImage: e.target.result });
      };
      reader.readAsDataURL(file);
    }
  };

  const declareWinner = () => {
    const liveParticipants = tournamentData.participants.filter(p => p.isLive);
    if (liveParticipants.length === 0) {
      alert('No live participants to declare as winner');
      return;
    }

    const winner = liveParticipants[0].username; // Or show selection modal
    onUpdateData({ currentWinner: winner });
  };

  const resetTournament = () => {
    if (window.confirm('Are you sure you want to reset the tournament? This will clear all data.')) {
      onUpdateData({
        participants: [],
        violations: [],
        currentWinner: null,
        proofImage: null,
        tournamentStatus: 'setup',
        selectedParticipant: null
      });
    }
  };

  return (
    <div className="tab-content">
      <div className="results-panel">
        <h3>🏆 Tournament Results</h3>

        {currentWinner && (
          <div className="winner-card">
            <div className="winner-avatar">👑</div>
            <h2>🏆 {currentWinner}</h2>
            <p>Winner of Tournament - {new Date().toLocaleDateString()}</p>
          </div>
        )}

        <div className="proof-upload" onClick={() => document.getElementById('proof-file').click()}>
          <h4>📸 Upload Proof of Victory</h4>
          <p>Click to upload screenshot or photo of winning moment</p>
          <input
            type="file"
            id="proof-file"
            accept="image/*"
            style={{display: 'none'}}
            onChange={handleProofUpload}
          />
          {proofImage && (
            <img src={proofImage} className="proof-image" alt="Proof of victory" />
          )}
        </div>

        <div style={{marginTop: '20px'}}>
          <button className="btn btn-success" onClick={declareWinner}>
            Declare Winner
          </button>
          <button className="btn btn-warning" onClick={resetTournament} style={{marginLeft: '10px'}}>
            Reset Tournament
          </button>
        </div>
      </div>
    </div>
  );
};

export default StreamSetup;