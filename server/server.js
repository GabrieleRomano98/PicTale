const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;
const isProduction = process.env.NODE_ENV === 'production';

if (!isProduction) {
  app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3002'],
    credentials: true
  }));
}

app.use(express.json());

if (isProduction) {
  app.use(express.static(path.join(__dirname, '../build')));
}

app.use(session({
  secret: process.env.SESSION_SECRET || 'your_secret_key_change_in_production',
  resave: false,
  saveUninitialized: true,
  cookie: {
    secure: false,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: 'lax'
  }
}));

const games = new Map();

function generateGameCode() {
  return Math.random().toString(36).substr(2, 5).toUpperCase();
}

function initCards() {
  return Array.from({ length: 63 }, (_, i) => i + 1).sort(() => 0.5 - Math.random());
}

function getGame(gameCode) {
  const game = games.get(gameCode); 
  if (!game) {
    throw {status_: 404, message_: 'Game not found'};
  }
  return game;
}

function alreadyJoined(sessionId) {
  games.forEach((game) => {
    if (game.players.some(p => p.sessionId === sessionId)) {
      throw {status_: 403, message_: 'You have already joined a game'};
    }
  });
}

function verifyHost(req, game) {
  if (game.host !== req.session.id) {
    throw {status_: 403, message_: 'Only the host can perform this action'};
  }
}

function getPlayer(sessionId, game) {
  const player = game.players.find(p => p.sessionId === sessionId);
  if (!player) {
    throw {status_: 403, message_: 'You are not a player in this game'};
  }
  return player;
}

function verifyTurn(game, player) {
  if (game.turn !== player.name) {
    throw { status_: 403, message_: 'It\'s not your turn' };
  }
}

function drawCards(availableCards,player) {
  player.cards = player.cards || [];
  while (player.cards.length < 5) {
    if(availableCards.length === 0) {
      availableCards = initCards();
    };
    const card = availableCards.pop();
    player.cards.push(card);
  }
}

function endTurn(game, player) {
  if (game.state !== 'results') {
    throw { status_: 400, message_: 'Cannot end turn before results' };
  }
  game.players.forEach(p => {
    p.cards = p.cards.filter(c => c !== p.selected);
    drawCards(game.availableCards, p);
    p.selected = null;
    p.guessed = null;
    p.pickedCard = null;
  });
  game.turn = game.players[(game.players.indexOf(player) + 1) % game.players.length].name;
  game.state = 'choosing';
  game.solution = null;
  game.caption = null;
}

function notify(gameCode, eventType = 'update', data = null) {
  if (!gameCode) return;
  
  const game = games.get(gameCode);
  if (!game || !game.connections || game.connections.size === 0) return;

  const payload = {
    type: eventType,
    timestamp: new Date().toISOString(),
    game: {
      state: game.state,
      turn: game.turn,
      players: game.players.map(p => ({
        name: p.name,
        score: p.score,
        hasSelected: !!p.selected,
        hasGuessed: !!p.guessed
      }))
    },
    data: data
  };

  game.connections.forEach((res, sessionId) => {
    try {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } catch (error) {
      console.error('Error sending SSE notification:', error);
      game.connections.delete(sessionId);
    }
  });

  console.log(`Notification sent to ${game.connections.size} clients in game ${gameCode}:`, eventType);
}

const handleRequest = (req, res, callback) => {
  try {
    const result = callback(req);
    const resultField = typeof(result) === "string" ? "message" : "data";
    res.json({
      success: true,
      [resultField]: result
    });
  } catch (error) {
    console.error('Error handling request:', error);
    res.status(error.status_ || 500).json({
      success: false,
      message: error.message_ || 'Internal server error'
    });
  }
};

app.post('/api/game/create', (req, res) => handleRequest(req, res, (req) => {
  if (games.get(req.session.id)) {
    return 'You have already created a game';
  }
  const gameCode = generateGameCode();
  const player = {
    sessionId: req.session.id,
    name: req.body.name,
    score: 0,
    cards: [],
    joinedAt: new Date()
  };
  const availableCards = initCards();
  drawCards(availableCards, player);
  const gameData = {
    code: gameCode,
    host: req.session.id,
    players: [player],
    state: 'choosing',
    turn: req.body.name,
    started: false,
    availableCards: availableCards,
    connections: new Map(),
    createdAt: new Date()
  };

  console.log('CREATE GAME - Session ID:', req.session.id);
  console.log('CREATE GAME - Game Code:', gameCode);

  games.forEach((game, code) => {
    if(game.host !== req.session.id && game.createdAt > Date.now() - 24 * 60 * 60 * 1000) {
      games.delete(code);
    }
  });
  games.set(gameCode, gameData);
  req.session.gameCode = gameCode;
  req.session.isHost = true;
  
  console.log('CREATE GAME - Session after setting:', req.session);
  
  return 'Game created successfully';
}));

app.post('/api/game/join/:code', (req, res) => handleRequest(req, res, (req) => {
  const gameCode = req.params.code.toUpperCase();
  const game = getGame(gameCode);

  if (game.players.length >= 6 || game.started) {
    throw {status_: 400, message_: 'Game is not available to join'};
  }

  if(game.players.some(p => p.name === req.body.name)) {
    throw {status_: 400, message_: 'Name already taken in this game'};
  }

  if (game.players.some(p => p.sessionId === req.session.id)) {
    return 'Joined game successfully';
  }

  const newPlayer = {
    sessionId: req.session.id,
    name: req.body.name,
    score: 0,
    cards: [],
    joinedAt: new Date()
  }
  drawCards(game.availableCards, newPlayer);
  game.players.push(newPlayer);

  req.session.gameCode = gameCode;
  req.session.isHost = false;
  games.set(gameCode, game);
  
  notify(gameCode, 'player_joined', { playerName: newPlayer.name });
  
  return 'Joined game successfully';
}));

app.get('/api/game/start', (req, res) => handleRequest(req, res, (req) => {
  const game = getGame(req.session.gameCode);
  verifyHost(req, game);
  /*if(game.players.length < 4) {
    throw { status_: 400, message_: 'At least 4 players are required to start the game' };
  }*/
  game.started = true;
  games.set(req.session.gameCode, game);
  
  notify(req.session.gameCode, 'game_started', { message: 'Game has started!' });
  
  return 'Game started successfully';
}));

app.delete('/api/game/player/:index', (req, res) => handleRequest(req, res, (req) => {
  const game = getGame(req.session.gameCode);
  verifyHost(req, game);
  const index = parseInt(req.params.index, 10);
  if (isNaN(index) || index <= 0 || index >= game.players.length) {
    throw { status_: 400, message_: 'Invalid player index' };
  }
  game.availableCards.push(...game.players[index].cards);
  game.players.splice(index, 1);
  games.set(req.session.gameCode, game);
  return 'Player removed successfully' ;
}));

app.get('/api/roomInfo', (req, res) => handleRequest(req, res, (req) => {
  const game = getGame(req.session.gameCode);
  getPlayer(req.session.id, game);
  const scores = game.players.map(p => ({ name: p.name, score: p.score }));
  return {
    host: game.players.find(p => p.sessionId === game.host).name,
    isHost: game.host === req.session.id,
    players: game.players.filter(p => p.sessionId !== game.host).map((p, i) => ({ id: i, name: p.name })),
    code: game.code,
    scores: scores
  };  
}));

app.get('/api/game/turninfo', (req, res) => handleRequest(req, res, (req) => {
  const gameCode = req.session.gameCode;
  const game = getGame(gameCode);
  const player = getPlayer(req.session.id, game);
  const cards =
    ['choosing', 'picking'].includes(game.state) ? player.cards
    : (game.turn === player.name || game.state === 'results') ? game.players.map(p => p.selected)
    : game.players.filter(p => p.sessionId !== req.session.id).map(p => p.selected);
  const results = game.players.map(p => ({
    card: p.selected,
    isSolution: p.selected === game.solution,
    name: p.name,
    guesses: game.players.filter(pl => pl.guessed === p.selected).map(pl => pl.name),
    playersN: game.players.length
  }));
  return { data: {
    exists: true,
    caption: game.caption ?? "",
    turn: game.turn,
    yourTurn: game.players.some(p => p.sessionId === req.session.id && game.turn === p.name),
    selected: player.selected,
    guessed: player.guessed,
    cards: cards,
    state: game.state,
    results: game.state === "results" ? results : undefined,
    scores: game.players.map(p => { return { name: p.name, score: p.score } })
  }};
}));

app.get('/api/game/notifications', (req, res) => {
  const gameCode = req.session.gameCode;
  if (!gameCode) {
    return res.status(400).json({ success: false, message: 'No game session found' });
  }

  const game = games.get(gameCode);
  if (!game) {
    return res.status(404).json({ success: false, message: 'Game not found' });
  }

  const player = game.players.find(p => p.sessionId === req.session.id);
  if (!player) {
    return res.status(403).json({ success: false, message: 'You are not a player in this game' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (!game.connections) {
    game.connections = new Map();
  }

  game.connections.set(req.session.id, res);
  games.set(gameCode, game);

  res.write(`data: ${JSON.stringify({ type: 'connected', message: 'Connected to game notifications' })}\n\n`);

  req.on('close', () => {
    if (game.connections) {
      game.connections.delete(req.session.id);
      games.set(gameCode, game);
    }
    console.log(`SSE connection closed for session ${req.session.id} in game ${gameCode}`);
  });

  req.on('error', (error) => {
    console.error('SSE connection error:', error);
  });
});

app.put('/api/game/selected', (req, res) => handleRequest(req, res, (req) => {
  const game = getGame(req.session.gameCode);

  if(game.state === 'results') {
    const player = getPlayer(req.session.id, game);
    verifyTurn(game, player);
    endTurn(game, player);
    notify(req.session.gameCode, 'turn_ended', { message: 'Turn has ended' });
    return;
  }
  
  const player = getPlayer(req.session.id, game);
  const selected = req.body.selected;
  const cardAvailable = 
    selected >= 0 && selected < 63 &&
    (game.state !== 'guessing' && player.cards.includes(selected)) ||
    (game.state === 'guessing' && game.players.some(p => p.name !== player.name && p.selected === selected));
  if(!cardAvailable) {
    throw { status_: 400, message_: 'Selected card is not available' };
  }

  if(game.state === 'choosing') {
    verifyTurn(game, player);
    game.solution = selected;
    game.caption = req.body.caption;
    player.selected = selected;
    notify(req.session.gameCode, 'state_change', { newState: "picking" });
    game.state = 'picking';
    games.set(req.session.gameCode, game);
    return  'Game state updated';
  }

  if(game.turn === player.name) {
    throw { status_: 403, message_: 'You cannot guess your own card' };
  }
  const players = game.players.filter(p => p.name !== game.turn);
  const [nextState, field] =  game.state === 'picking' ? ['guessing', 'selected'] :
                              /*game.state === 'guessing'*/ ['results', 'guessed'];
  player[field] = selected;
  if(players.every(p => p[field])) {
    game.state = nextState;
    if(nextState === 'results') {
      game.players.forEach(p => {
        isTurn = p.name === game.turn;
        if(!isTurn && p.guessed === game.solution) {
          p.score += 2;
        }
        const bonus = players.filter(
          o => o.name !== p.name && o.guessed === p.selected
        ).length;
        if(!(isTurn && bonus===players.length)) {
          p.score += bonus;
        }
      });
    }
  }
  games.set(req.session.gameCode, game);
  notify(req.session.gameCode, 'state_change', { newState: nextState });

  return 'Game state updated';
}));

if (isProduction) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../build/index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});