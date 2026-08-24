import axios from 'axios';

class TwitchAPI {
  constructor() {
    this.clientId = import.meta.env.VITE_TWITCH_CLIENT_ID;
    this.redirectUri = import.meta.env.VITE_TWITCH_REDIRECT_URI;
    this.baseURL = 'https://api.twitch.tv/helix';
    this.authURL = 'https://id.twitch.tv/oauth2';
  }

  // Generate OAuth URL for user login
  getAuthURL(scopes = ['user:read:email']) {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: scopes.join(' '),
      state: Math.random().toString(36).substring(7) // CSRF protection
    });

    return `${this.authURL}/authorize?${params}`;
  }

  // Exchange authorization code for access token
  async getAccessToken(code) {
    try {
      const response = await axios.post(`${this.authURL}/token`, {
        client_id: this.clientId,
        client_secret: import.meta.env.VITE_TWITCH_CLIENT_SECRET,
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri
      });

      return response.data;
    } catch (error) {
      console.error('Error getting access token:', error);
      throw error;
    }
  }

  // Get user info
  async getUser(accessToken) {
    try {
      const response = await axios.get(`${this.baseURL}/users`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Client-Id': this.clientId
        }
      });

      return response.data.data[0];
    } catch (error) {
      console.error('Error fetching user:', error);
      throw error;
    }
  }

  // Get channel info
  async getChannel(userId, accessToken) {
    try {
      const response = await axios.get(`${this.baseURL}/channels?broadcaster_id=${userId}`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Client-Id': this.clientId
        }
      });

      return response.data.data[0];
    } catch (error) {
      console.error('Error fetching channel:', error);
      throw error;
    }
  }

  // Get live streams
  async getLiveStreams(userNames = []) {
    try {
      const params = userNames.map(name => `user_login=${name}`).join('&');
      const response = await axios.get(`${this.baseURL}/streams?${params}`, {
        headers: {
          'Client-Id': this.clientId,
          'Authorization': `Bearer ${await this.getAppAccessToken()}`
        }
      });

      return response.data.data;
    } catch (error) {
      console.error('Error fetching streams:', error);
      throw error;
    }
  }

  // Get app access token (for public API calls)
  async getAppAccessToken() {
    try {
      const response = await axios.post(`${this.authURL}/token`, {
        client_id: this.clientId,
        client_secret: import.meta.env.VITE_TWITCH_CLIENT_SECRET,
        grant_type: 'client_credentials'
      });

      return response.data.access_token;
    } catch (error) {
      console.error('Error getting app access token:', error);
      throw error;
    }
  }
}

export default new TwitchAPI();