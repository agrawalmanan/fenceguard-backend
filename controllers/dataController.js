const Reading    = require('../models/Reading');
const Event      = require('../models/Event');
const Switchover = require('../models/Switchover');
const broadcaster = require('../utils/broadcaster');

// Latest state in memory (no DB query needed for real-time)
let latestState = null;

// ── POST /api/data ──────────────────────────────────────────
// Web dashboard / app simulator pushes data here every second
exports.receiveData = async (req, res) => {
    try {
        const payload = req.body;

        // Validate
        if (!payload.motor1 || !payload.motor2) {
            return res.status(400).json({ error: 'motor1 and motor2 required' });
        }

        // Save to DB
        const reading = new Reading({
            ...payload,
            timestamp: new Date(),
        });
        await reading.save();

        // Update in-memory cache
        latestState = { ...payload, _id: reading._id, savedAt: new Date() };

        // Broadcast to all WebSocket clients
        const clientsNotified = broadcaster.broadcast('LIVE_UPDATE', payload);

        res.json({
            success: true,
            clientsNotified,
            id: reading._id,
        });

    } catch (err) {
        console.error('receiveData error:', err);
        res.status(500).json({ error: err.message });
    }
};

// ── POST /api/events ────────────────────────────────────────
exports.logEvent = async (req, res) => {
    try {
        const { type, message, motorId, sessionId } = req.body;

        const event = new Event({ type, message, motorId, sessionId });
        await event.save();

        // Broadcast event to clients
        broadcaster.broadcast('NEW_EVENT', {
            type, message, motorId,
            timestamp: event.timestamp,
        });

        res.json({ success: true, id: event._id });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── POST /api/switchovers ───────────────────────────────────
exports.logSwitchover = async (req, res) => {
    try {
        const { fromMotor, toMotor, temperature, count, sessionId } = req.body;

        const sw = new Switchover({ fromMotor, toMotor, temperature, count, sessionId });
        await sw.save();

        broadcaster.broadcast('SWITCHOVER', {
            fromMotor, toMotor, temperature, count,
            timestamp: sw.timestamp,
        });

        res.json({ success: true, id: sw._id });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── GET /api/latest ─────────────────────────────────────────
exports.getLatest = async (req, res) => {
    try {
        // Return from memory first (faster)
        if (latestState) return res.json(latestState);

        const latest = await Reading.findOne().sort({ timestamp: -1 });
        res.json(latest || {});

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── GET /api/status ─────────────────────────────────────────
exports.getStatus = (req, res) => {
    res.json({
        status: 'online',
        wsClients: broadcaster.getCount(),
        hasLiveData: !!latestState,
        lastUpdate: latestState?.savedAt || null,
        timestamp: new Date(),
    });
};