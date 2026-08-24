// src/components/tournament/StreamCard.jsx
import React from 'react';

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

export default StreamCard;