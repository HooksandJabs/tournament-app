import React from 'react';
import { useTwitch } from '../context/TwitchContext';

const TwitchLogin = () => {
  const { user, login, logout, loading, isAuthenticated } = useTwitch();

  if (loading) {
    return <div className="twitch-loading">Loading...</div>;
  }

  if (isAuthenticated) {
    return (
      <div className="twitch-user-info">
        <img
          src={user.profile_image_url}
          alt={user.display_name}
          className="twitch-avatar"
        />
        <span>Welcome, {user.display_name}!</span>
        <button onClick={logout} className="twitch-logout-btn">
          Logout
        </button>
      </div>
    );
  }

  const EnvTest = () => {
    console.log('Client ID:', import.meta.env.VITE_TWITCH_CLIENT_ID);
    return (
        <div>
        <p>Client ID: {import.meta.env.VITE_TWITCH_CLIENT_ID || 'NOT FOUND'}</p>
        </div>
    );
};

  return (
    <button onClick={login} className="twitch-login-btn">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
        <path d="M2.149 0L.537 4.119v16.836h5.731V24h3.224l3.045-3.045h4.657l6.269-6.269V0H2.149zm19.164 13.612l-3.582 3.582h-5.731l-3.045 3.045v-3.045H4.299V2.149h17.014v11.463z"/>
        <path d="M18.731 5.731v5.731h-2.149V5.731h2.149zm-5.731 0v5.731H11.851V5.731H13z"/>
      </svg>
      Login with Twitch
    </button>
  );
};

export default TwitchLogin;