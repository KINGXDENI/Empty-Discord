const mongoose = require('mongoose');

const BlacklistSchema = new mongoose.Schema({
    guildId: {
        type: String,
        required: true,
        unique: true
    },
    reason: {
        type: String,
        default: "Melanggar Terms of Service"
    },
    addedBy: String,
    date: {
        type: Number,
        default: Date.now
    }
});

module.exports = mongoose.model('Blacklist', BlacklistSchema);