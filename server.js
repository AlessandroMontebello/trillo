import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const users = new Map(); 
const inbox = new Map(); 

function now() {
  return Date.now();
}

function getStatus(lastSeen) {
  const diff = now() - lastSeen;
  if (diff < 15000) return 'online';
  if (diff < 120000) return 'idle';
  return 'offline';
}

app.get('/', (req, res) => {
  res.json({ ok: true, service: 'slack-trillo-server' });
});

app.post('/register', (req, res) => {
  const { userId, name } = req.body || {};

  if (!userId) {
    return res.status(400).json({ ok: false, error: 'userId required' });
  }

  users.set(userId, {
    userId,
    name: name || userId,
    lastSeen: now()
  });

  if (!inbox.has(userId)) {
    inbox.set(userId, []);
  }

  res.json({ ok: true });
});

app.post('/heartbeat', (req, res) => {
  const { userId, name } = req.body || {};

  if (!userId) {
    return res.status(400).json({ ok: false, error: 'userId required' });
  }

  const existing = users.get(userId) || {};
  users.set(userId, {
    userId,
    name: name || existing.name || userId,
    lastSeen: now()
  });

  if (!inbox.has(userId)) {
    inbox.set(userId, []);
  }

  res.json({ ok: true });
});

app.get('/users', (req, res) => {
  const list = Array.from(users.values()).map((u) => ({
    userId: u.userId,
    name: u.name,
    status: getStatus(u.lastSeen),
    lastSeen: u.lastSeen
  }));

  res.json({ ok: true, users: list });
});

app.post('/send-trill', (req, res) => {
  const { fromUserId, toUserId, fromName } = req.body || {};

  if (!fromUserId || !toUserId) {
    return res.status(400).json({ ok: false, error: 'fromUserId and toUserId required' });
  }

  if (!inbox.has(toUserId)) {
    inbox.set(toUserId, []);
  }

  const queue = inbox.get(toUserId);
  queue.push({
    id: crypto.randomUUID(),
    type: 'trill',
    fromUserId,
    fromName: fromName || fromUserId,
    createdAt: now()
  });

  res.json({ ok: true });
});

app.get('/poll/:userId', (req, res) => {
  const { userId } = req.params;
  const queue = inbox.get(userId) || [];

  inbox.set(userId, []);

  res.json({
    ok: true,
    events: queue
  });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});