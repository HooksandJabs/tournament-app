import React, { useState, useEffect } from 'react';
import TwitchAPI from '../services/twitchAPI';

const LiveStreams = ({ streamers = [] }) => {
  const [streams, setStreams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLiveStreams();
    // Refresh every 5 minutes
    const interval = setInterval(fetchLiveStreams, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [streamers]);

  const fetchLiveStreams = async () => {
    try {
      const liveStreams = await TwitchAPI.getLiveStreams(streamers);
      setStreams(liveStreams);
    } catch (error) {
      console.error('Failed to fetch live streams:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div>Loading live streams...</div>;
  }

  return (
    <div className="live-streams">
      <h2>Live Streams</h2>
      {streams.length === 0 ? (
        <p>No streams are currently live.</p>
      ) : (
        <div className="streams-grid">
          {streams.map(stream => (
            <div key={stream.id} className="stream-card">
              <img
                src={stream.thumbnail_url.replace('{width}', '320').replace('{height}', '180')}
                alt={stream.title}
                className="stream-thumbnail"
              />
              <div className="stream-info">
                <h3>{stream.user_name}</h3>
                <p>{stream.title}</p>
                <div className="stream-meta">
                  <span className="game">{stream.game_name}</span>
                  <span className="viewers">{stream.viewer_count} viewers</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default LiveStreams;