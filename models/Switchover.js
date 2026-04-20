const mongoose = require('mongoose');

const SwitchoverSchema = new mongoose.Schema({
    timestamp:   { type: Date, default: Date.now },
    fromMotor:   { type: Number, enum: [1, 2] },
    toMotor:     { type: Number, enum: [1, 2] },
    temperature: { type: Number },
    count:       { type: Number },
    sessionId:   { type: String },
});

module.exports = mongoose.model('Switchover', SwitchoverSchema);