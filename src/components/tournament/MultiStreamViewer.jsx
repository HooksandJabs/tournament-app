// src/components/tournament/MultiStreamViewer.jsx
import React from 'react';

const MultiStreamViewer = ({
  participants,
  layout,
  focusedStream,
  onFocusStream,
  onFlagViolation,
  onSelectParticipant
}) => {
  if (participants.length === 0) {
    return (
      <div className="multi-stream-container">
        <div className="no-streams">
          <h3>No Live Streams</h3>
          <p>Waiting for participants to go live...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`multi-stream-container stream-${layout}`}>
      {participants.map((participant) => (
        <div
          key={participant.id}
          className={`referee-stream-item ${participant.violations > 0 ? 'flagged' : ''} ${focusedStream === participant.id ? 'focused' : ''}`}
          onClick={() => onFocusStream(focusedStream === participant.id ? null : participant.id)}
        >
          <div className="referee-stream-header">
            <div className="stream-title">{participant.username} ({participant.team})</div>
            <div className="stream-status-badge">
              <div className="status-indicator live"></div>
              <span>{participant.viewers} viewers</span>
              {participant.violations > 0 && (
                <span style={{color: '#ff6b6b'}}>âš ï¸{participant.violations}</span>
              )}
            </div>
          </div>

          {focusedStream === participant.id && <div className="focus-indicator">ðŸ‘</div>}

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
                    <span>ðŸ”´ LIVE</span>
                    <span>{participant.viewers} viewers</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="referee-stream-controls">
            <button
              className="btn btn-warning"
              onClick={(e) => { e.stopPropagation(); onFlagViolation(participant.id); }}
            >
              âš ï¸
            </button>
            <button
              className="btn btn-primary"
              onClick={(e) => { e.stopPropagation(); onFocusStream(focusedStream === participant.id ? null : participant.id); }}
            >
              ðŸ‘
            </button>
            <button
              className="btn btn-danger"
              onClick={(e) => { e.stopPropagation(); onSelectParticipant(participant.id); }}
            >
              ðŸ“‹
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default MultiStreamViewer;
