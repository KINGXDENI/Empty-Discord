const mongoose = require('mongoose');

const TempChannelSchema = new mongoose.Schema({
    channelId: {
        type: String,
        required: true,
        unique: true
    },
    guildId: String,
    ownerId: String,
    createdAt: {
        type: Number,
        default: Date.now
    }
});

module.exports = mongoose.model('TempChannel', TempChannelSchema);