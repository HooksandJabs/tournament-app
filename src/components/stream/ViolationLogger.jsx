// src/components/tournament/ViolationLogger.jsx
import React from 'react';

const ViolationLogger = ({
  violations,
  selectedParticipant,
  participants,
  onDisqualifyPlayer,
  onMarkForReview
}) => {
  const selectedPlayer = participants.find(p => p.id === selectedParticipant);

  return (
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
          onClick={onDisqualifyPlayer}
          disabled={!selectedParticipant}
        >
          ❌ Disqualify Player
          {selectedPlayer && ` (${selectedPlayer.username})`}
        </button>
        <button
          className="btn btn-warning"
          onClick={onMarkForReview}
          disabled={!selectedParticipant}
        >
          📝 Mark for Review
          {selectedPlayer && ` (${selectedPlayer.username})`}
        </button>
      </div>
    </div>
  );
};

export default ViolationLogger;