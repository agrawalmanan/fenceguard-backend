const mongoose = require('mongoose');

const MotorDataSchema = new mongoose.Schema({
    temperature: { type: Number, required: true },
    rpm:         { type: Number, default: 0 },
    current:     { type: Number, default: 0 },
    power:       { type: Number, default: 0 },
    status:      { 
        type: String, 
        enum: ['running', 'standby', 'warning', 'overheated', 'cooling'],
        default: 'standby'
    },
    runtime:     { type: Number, default: 0 },
    minTemp:     { type: Number, default: 25 },
    maxTemp:     { type: Number, default: 25 },
}, { _id: false });

const ReadingSchema = new mongoose.Schema({
    timestamp:       { type: Date, default: Date.now, index: true },
    activeMotor:     { type: Number, enum: [1, 2], default: 1 },
    switchoverCount: { type: Number, default: 0 },
    uptime:          { type: Number, default: 0 },
    healthScore:     { type: Number, default: 100 },
    fenceActive:     { type: Boolean, default: true },
    motor1:          { type: MotorDataSchema, required: true },
    motor2:          { type: MotorDataSchema, required: true },
    sessionId:       { type: String },
});

// Auto-delete readings older than 7 days
ReadingSchema.index({ timestamp: 1 }, { expireAfterSeconds: 604800 });

module.exports = mongoose.model('Reading', ReadingSchema);