const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const PingMonitor = require('./src/services/pingMonitor');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// In-memory data storage
const dataStore = {
  config: { pingInterval: 5000 },
  pingTarget: '8.8.8.8',
  pingResults: [],
  outages: [],
  nextOutageId: 1
};

// Initialize ping monitor
const pingMonitor = new PingMonitor(dataStore, io);

// Middleware
app.use(cors());
app.use(express.json());

// API Routes (must be before static middleware)
app.get('/api/config', (req, res) => {
  res.json({ pingInterval: dataStore.config.pingInterval });
});

app.post('/api/config', (req, res) => {
  const { pingInterval } = req.body;
  if (![1000, 5000, 10000].includes(pingInterval)) {
    return res.status(400).json({ error: 'Invalid ping interval. Must be 1000, 5000, or 10000' });
  }
  
  dataStore.config.pingInterval = pingInterval;
  pingMonitor.updateInterval(pingInterval);
  res.json({ pingInterval });
});

app.get('/api/pings', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const pings = dataStore.pingResults
    .slice()
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, limit);
  res.json(pings);
});

app.get('/api/outages', (req, res) => {
  const outages = dataStore.outages
    .slice()
    .sort((a, b) => new Date(b.start_time) - new Date(a.start_time))
    .slice(0, 100);
  res.json(outages);
});

app.get('/api/stats', (req, res) => {
  const totalPings = dataStore.pingResults.length;
  const successfulPings = dataStore.pingResults.filter(p => p.success).length;
  const totalOutages = dataStore.outages.length;
  const lastPing = dataStore.pingResults[dataStore.pingResults.length - 1];
  const currentStatus = lastPing ? lastPing.success : null;
  
  res.json({
    totalPings,
    successfulPings,
    totalOutages,
    currentStatus
  });
});

app.get('/api/ping-target', (req, res) => {
  res.json({ target: pingMonitor.getPingTarget() });
});

app.post('/api/ping-target', (req, res) => {
  const { target } = req.body;
  if (!target || typeof target !== 'string' || target.trim().length === 0) {
    return res.status(400).json({ error: 'Invalid ping target' });
  }
  
  pingMonitor.updatePingTarget(target.trim());
  res.json({ target: pingMonitor.getPingTarget() });
});

// Static files (must be after API routes)
app.use(express.static(path.join(__dirname, 'public')));

// Socket.io connection
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Start server
const PORT = process.env.PORT || 3000;

pingMonitor.start();
server.listen(PORT, () => {
  console.log(`WatchBot server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});
