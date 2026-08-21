const mongoose = require('mongoose');

const TempDashboardSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true
    },
    channelId: String,
    messageId: String
});

module.exports = mongoose.model('TempDashboard', TempDashboardSchema);