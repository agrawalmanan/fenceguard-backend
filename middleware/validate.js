// Basic request validation middleware

exports.validateDataPayload = (req, res, next) => {
    const { motor1, motor2 } = req.body;

    if (!motor1 || !motor2) {
        return res.status(400).json({
            error: 'Both motor1 and motor2 data required'
        });
    }

    if (typeof motor1.temperature !== 'number' ||
        typeof motor2.temperature !== 'number') {
        return res.status(400).json({
            error: 'Temperature must be a number'
        });
    }

    if (motor1.temperature < -50 || motor1.temperature > 200 ||
        motor2.temperature < -50 || motor2.temperature > 200) {
        return res.status(400).json({
            error: 'Temperature out of valid range'
        });
    }

    next();
};