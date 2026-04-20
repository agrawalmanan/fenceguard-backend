const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
    timestamp: { type: Date, default: Date.now, index: true },
    type:      { 
        type: String, 
        enum: ['info', 'warning', 'danger', 'success'],
        default: 'info'
    },
    message:   { type: String, required: true },
    motorId:   { type: Number, enum: [1, 2, null], default: null },
    sessionId: { type: String },
});

EventSchema.index({ timestamp: 1 }, { expireAfterSeconds: 604800 });

module.exports = mongoose.model('Event', EventSchema);