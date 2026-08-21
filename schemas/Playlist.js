const mongoose = require('mongoose');

const PlaylistSchema = new mongoose.Schema({
    userId: {
        type: String,
        required: true
    },
    name: {
        type: String,
        required: true
    },
    tracks: [String] // Array URL lagu
});

module.exports = mongoose.model('Playlist', PlaylistSchema);