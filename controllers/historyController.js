const Reading    = require('../models/Reading');
const Event      = require('../models/Event');
const Switchover = require('../models/Switchover');

// ── GET /api/history ────────────────────────────────────────
exports.getHistory = async (req, res) => {
    try {
        const limit    = Math.min(parseInt(req.query.limit) || 100, 1000);
        const minutes  = parseInt(req.query.minutes) || 10;
        const since    = new Date(Date.now() - minutes * 60 * 1000);

        const history = await Reading
            .find({ timestamp: { $gte: since } })
            .sort({ timestamp: 1 })
            .limit(limit)
            .select('timestamp motor1.temperature motor2.temperature activeMotor healthScore');

        res.json(history);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── GET /api/events ─────────────────────────────────────────
exports.getEvents = async (req, res) => {
    try {
        const limit = Math.min(parseInt(req.query.limit) || 50, 200);

        const events = await Event
            .find()
            .sort({ timestamp: -1 })
            .limit(limit);

        res.json(events);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── GET /api/switchovers ────────────────────────────────────
exports.getSwitchovers = async (req, res) => {
    try {
        const switchovers = await Switchover
            .find()
            .sort({ timestamp: -1 })
            .limit(50);

        res.json(switchovers);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── GET /api/stats ──────────────────────────────────────────
exports.getStats = async (req, res) => {
    try {
        const totalReadings    = await Reading.countDocuments();
        const totalSwitchovers = await Switchover.countDocuments();
        const totalEvents      = await Event.countDocuments();

        // Aggregate temperature stats
        const tempStats = await Reading.aggregate([
            {
                $group: {
                    _id: null,
                    avgTemp1: { $avg: '$motor1.temperature' },
                    avgTemp2: { $avg: '$motor2.temperature' },
                    maxTemp1: { $max: '$motor1.temperature' },
                    maxTemp2: { $max: '$motor2.temperature' },
                    minTemp1: { $min: '$motor1.temperature' },
                    minTemp2: { $min: '$motor2.temperature' },
                }
            }
        ]);

        res.json({
            totalReadings,
            totalSwitchovers,
            totalEvents,
            temperatures: tempStats[0] || {},
        });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// ── DELETE /api/clear ───────────────────────────────────────
exports.clearData = async (req, res) => {
    try {
        await Promise.all([
            Reading.deleteMany({}),
            Event.deleteMany({}),
            Switchover.deleteMany({}),
        ]);
        res.json({ success: true, message: 'All data cleared' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};