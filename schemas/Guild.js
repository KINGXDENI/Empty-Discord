const mongoose = require('mongoose');

const GuildSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    guildName: String,
    aiChannel: String,
    musicChannel: String,
    reportChannel: String,
    welcomeChannel: String,
    dashboardId: String,
    aiModel: {
        type: String,
        default: 'DeepSeek-V4-Pro'
    },
    cardTheme: {
        type: String,
        default: 'classic'
    },
    j2cChannel: String,
    interfaceChannel: String,
    warnings: [{
        userId: String,
        modId: String,
        reason: String,
        date: Number
    }]
});

module.exports = mongoose.model('Guild', GuildSchema);