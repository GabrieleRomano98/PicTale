const API_BASE_URL = process.env.NODE_ENV === 'production' 
  ? '/api'
  : 'http://localhost:3001/api';

export const api = {
  async request(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      credentials: 'include',
      ...options
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  },

  async createGame(name) {
    console.log("creating room");
    return this.request('/game/create', {
      method: 'POST',
      body: JSON.stringify({ name })
    });
  },

  async joinGame(gameCode, name) {
    console.log("checking code " + gameCode);
    return this.request(`/game/join/${gameCode}`, {
      method: 'POST',
      body: JSON.stringify({ name })
    });
  },

  async deletePlayer(playerId) {
    console.log("deleting player " + playerId);
    return this.request(`/game/join/${playerId}`, {
      method: 'DELETE'
    });
  },

  async getRoomInfo() {
    console.log("Getting room info...");
    return this.request('/roomInfo');
  },

  async getTurnInfo() {
    return this.request('/game/turninfo');
  },

  async startGame() {
    return this.request('/game/start');
  },

  async choseCard(selected, caption) {
    return this.request(`/game/selected`, {
      method: 'PUT',
      body: JSON.stringify({ selected, caption })
    });
  },

  async getScores() {
    return this.request(`/game/scores`);
  },

  async restart() {
    return this.request(`/game/selected`, {
      method: 'DELETE'
    });
  },

  setEventSource(callback) {
    const eventSource = new EventSource(`${API_BASE_URL}/game/notifications`, {
      withCredentials: true
    });

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);
      callback(data);
    };
    eventSource.onerror = (error) => {
      console.error('SSE connection error:', error);
    };
    return eventSource;
  }
};

export default api;
