// ============================================================
// FenceGuard Backend — JSON File Storage (No MongoDB needed)
// ============================================================

require('dotenv').config();

const express   = require('express');
const http      = require('http');
const WebSocket = require('ws');
const cors      = require('cors');
const fs        = require('fs');
const path      = require('path');

const broadcaster = require('./utils/broadcaster');

const app    = express();
const server = http.createServer(app);
const wss    = new WebSocket.Server({ server });

// ── Middleware ────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
    console.log(`${req.method} ${req.path}`);
    next();
});

// ── JSON File Paths ───────────────────────────────────────────
const DATA_DIR = path.join(__dirname, 'data');

const FILES = {
    readings:    path.join(DATA_DIR, 'readings.json'),
    events:      path.join(DATA_DIR, 'events.json'),
    switchovers: path.join(DATA_DIR, 'switchovers.json'),
    settings:    path.join(DATA_DIR, 'settings.json'),
};

// ── Create data folder and files if they dont exist ──────────
function initStorage() {
    if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR);
        console.log('Created data/ folder');
    }

    const defaults = {
        readings:    [],
        events:      [],
        switchovers: [],
        settings: {
            warningThreshold:  60,
            criticalThreshold: 75,
            cooldownTarget:    35,
            heatingRate:       3,
            coolingRate:       2,
            maxRPM:            3000,
            ratedCurrent:      5,
            ratedVoltage:      24,
            motorResistance:   1.2,
            updateInterval:    1000,
        },
    };

    Object.entries(FILES).forEach(([key, filePath]) => {
        if (!fs.existsSync(filePath)) {
            fs.writeFileSync(filePath, JSON.stringify(defaults[key], null, 2));
            console.log(`Created ${key}.json`);
        }
    });
}

// ── Read from JSON file ───────────────────────────────────────
function readFile(filePath) {
    try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        return JSON.parse(raw);
    } catch (err) {
        console.error(`Read error ${filePath}:`, err.message);
        return null;
    }
}

// ── Write to JSON file ────────────────────────────────────────
function writeFile(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error(`Write error ${filePath}:`, err.message);
        return false;
    }
}

// ── Append item to JSON array file ───────────────────────────
function appendToFile(filePath, item) {
    const arr = readFile(filePath) || [];
    arr.push({ ...item, timestamp: new Date().toISOString() });

    // Keep only last 500 entries to prevent file getting too large
    if (arr.length > 500) arr.splice(0, arr.length - 500);

    writeFile(filePath, arr);
    return item;
}

// ── In-memory latest state ────────────────────────────────────
let latestState    = null;
let currentSettings = readFile(FILES.settings) || {};

// ── WebSocket ─────────────────────────────────────────────────
wss.on('connection', (ws) => {
    const clientId = broadcaster.add(ws);

    ws.send(JSON.stringify({
        type: 'CONNECTED',
        data: {
            clientId,
            message: 'Connected to FenceGuard backend',
            timestamp: Date.now(),
        },
    }));

    ws.on('message', (raw) => {
        try {
            const msg = JSON.parse(raw);

            if (msg.type === 'MANUAL_CONTROL') {
                broadcaster.broadcast('CONTROL_COMMAND', msg.data);
            }

            if (msg.type === 'PING') {
                ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
            }

        } catch (err) {
            console.error('Invalid WS message:', err.message);
        }
    });
});

// ============================================================
// REST ROUTES
// ============================================================

// ── POST /api/data ───────────────────────────────────────────
app.post('/api/data', (req, res) => {
    try {
        const payload = req.body;

        if (!payload.motor1 || !payload.motor2) {
            return res.status(400).json({ error: 'motor1 and motor2 required' });
        }

        // Save to JSON file
        appendToFile(FILES.readings, payload);

        // Update in-memory cache
        latestState = { ...payload, savedAt: new Date().toISOString() };

        // Broadcast to WebSocket clients
        const clientsNotified = broadcaster.broadcast('LIVE_UPDATE', payload);

        res.json({ success: true, clientsNotified });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/events ─────────────────────────────────────────
app.post('/api/events', (req, res) => {
    try {
        const { type, message, motorId } = req.body;
        const event = { type, message, motorId };

        appendToFile(FILES.events, event);

        broadcaster.broadcast('NEW_EVENT', {
            ...event,
            timestamp: new Date().toISOString(),
        });

        res.json({ success: true });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── POST /api/switchovers ────────────────────────────────────
app.post('/api/switchovers', (req, res) => {
    try {
        const { fromMotor, toMotor, temperature, count } = req.body;
        const sw = { fromMotor, toMotor, temperature, count };

        appendToFile(FILES.switchovers, sw);

        broadcaster.broadcast('SWITCHOVER', {
            ...sw,
            timestamp: new Date().toISOString(),
        });

        res.json({ success: true });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ── GET /api/latest ──────────────────────────────────────────
app.get('/api/latest', (req, res) => {
    if (latestState) return res.json(latestState);

    const readings = readFile(FILES.readings) || [];
    const latest   = readings[readings.length - 1] || {};
    res.json(latest);
});

// ── GET /api/history ─────────────────────────────────────────
app.get('/api/history', (req, res) => {
    const readings = readFile(FILES.readings) || [];
    const limit    = parseInt(req.query.limit) || 100;
    const recent   = readings.slice(-limit);
    res.json(recent);
});

// ── GET /api/events ──────────────────────────────────────────
app.get('/api/events', (req, res) => {
    const events = readFile(FILES.events) || [];
    const limit  = parseInt(req.query.limit) || 50;
    res.json(events.slice(-limit).reverse());
});

// ── GET /api/switchovers ─────────────────────────────────────
app.get('/api/switchovers', (req, res) => {
    const switchovers = readFile(FILES.switchovers) || [];
    res.json(switchovers.reverse());
});

// ── GET /api/stats ───────────────────────────────────────────
app.get('/api/stats', (req, res) => {
    const readings    = readFile(FILES.readings)    || [];
    const events      = readFile(FILES.events)      || [];
    const switchovers = readFile(FILES.switchovers) || [];

    // Calculate temperature stats
    const temps1 = readings.map(r => r.motor1?.temperature).filter(Boolean);
    const temps2 = readings.map(r => r.motor2?.temperature).filter(Boolean);

    const avg = arr => arr.length
        ? arr.reduce((a, b) => a + b, 0) / arr.length
        : 0;

    res.json({
        totalReadings:    readings.length,
        totalEvents:      events.length,
        totalSwitchovers: switchovers.length,
        temperatures: {
            avgTemp1: avg(temps1).toFixed(2),
            avgTemp2: avg(temps2).toFixed(2),
            maxTemp1: temps1.length ? Math.max(...temps1).toFixed(2) : 0,
            maxTemp2: temps2.length ? Math.max(...temps2).toFixed(2) : 0,
            minTemp1: temps1.length ? Math.min(...temps1).toFixed(2) : 0,
            minTemp2: temps2.length ? Math.min(...temps2).toFixed(2) : 0,
        },
    });
});

// ── GET /api/settings ────────────────────────────────────────
app.get('/api/settings', (req, res) => {
    res.json(currentSettings);
});

// ── PUT /api/settings ────────────────────────────────────────
app.put('/api/settings', (req, res) => {
    const allowed = [
        'warningThreshold', 'criticalThreshold', 'cooldownTarget',
        'heatingRate', 'coolingRate', 'maxRPM',
        'ratedCurrent', 'ratedVoltage', 'motorResistance', 'updateInterval',
    ];

    allowed.forEach(key => {
        if (req.body[key] !== undefined) {
            currentSettings[key] = parseFloat(req.body[key]);
        }
    });

    // Save to file
    writeFile(FILES.settings, currentSettings);

    // Broadcast to all clients
    broadcaster.broadcast('SETTINGS_UPDATE', currentSettings);

    res.json({ success: true, settings: currentSettings });
});

// ── GET /api/status ──────────────────────────────────────────
app.get('/api/status', (req, res) => {
    res.json({
        status:      'online',
        storage:     'JSON files',
        wsClients:   broadcaster.getCount(),
        hasLiveData: !!latestState,
        lastUpdate:  latestState?.savedAt || null,
        timestamp:   new Date(),
    });
});

// ── DELETE /api/clear ────────────────────────────────────────
app.delete('/api/clear', (req, res) => {
    writeFile(FILES.readings,    []);
    writeFile(FILES.events,      []);
    writeFile(FILES.switchovers, []);
    latestState = null;
    res.json({ success: true, message: 'All data cleared' });
});
// ── ROOT ─────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.json({
        name:    'FenceGuard IoT Backend',
        version: '1.0.0',
        status:  'running',
        storage: 'JSON files',
        endpoints: {
            postData:        'POST   /api/data',
            postEvents:      'POST   /api/events',
            postSwitchovers: 'POST   /api/switchovers',
            getLatest:       'GET    /api/latest',
            getHistory:      'GET    /api/history',
            getEvents:       'GET    /api/events',
            getSwitchovers:  'GET    /api/switchovers',
            getStats:        'GET    /api/stats',
            getSettings:     'GET    /api/settings',
            putSettings:     'PUT    /api/settings',
            getStatus:       'GET    /api/status',
            deleteAll:       'DELETE /api/clear',
        },
        websocket: `ws://localhost:${process.env.PORT || 3000}`,
        timestamp: new Date(),
    });
});

// ── 404 ──────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// ── Start ─────────────────────────────────────────────────────
initStorage();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`\n🚀 FenceGuard Backend`);
    console.log(`   REST:    http://localhost:${PORT}`);
    console.log(`   WS:      ws://localhost:${PORT}`);
    console.log(`   Storage: JSON files in /data folder\n`);
});