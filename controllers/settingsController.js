// In-memory settings store
// In production you'd persist these to DB
let currentSettings = {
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
};

const broadcaster = require('../utils/broadcaster');

// ── GET /api/settings ───────────────────────────────────────
exports.getSettings = (req, res) => {
    res.json(currentSettings);
};

// ── PUT /api/settings ───────────────────────────────────────
exports.updateSettings = (req, res) => {
    const allowed = [
        'warningThreshold', 'criticalThreshold', 'cooldownTarget',
        'heatingRate', 'coolingRate', 'maxRPM',
        'ratedCurrent', 'ratedVoltage', 'motorResistance', 'updateInterval',
    ];

    // Only update allowed keys
    allowed.forEach(key => {
        if (req.body[key] !== undefined) {
            currentSettings[key] = parseFloat(req.body[key]);
        }
    });

    // Broadcast new settings to all clients
    broadcaster.broadcast('SETTINGS_UPDATE', currentSettings);

    res.json({ success: true, settings: currentSettings });
};