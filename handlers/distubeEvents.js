const { ActivityType } = require('discord.js');
const chalk = require('chalk');
const { updateDashboard, cleanTempDashboard } = require('../utils/dashboard');

module.exports = (client) => {
    
    // Event: initQueue
    client.distube.on("initQueue", (queue) => {
        console.log(chalk.blue(`[DisTube] 📦 Inisialisasi antrean untuk Guild: ${queue.id} (Voice: ${queue.voiceChannel?.name || 'Unknown'})`));
        queue.volume = 100;
    });

    // Event: playSong
    client.distube.on("playSong", (queue, song) => {
        console.log(chalk.green(`[DisTube] ▶️ Now Playing: "${song.name}" [${song.formattedDuration}] (${song.url}) | Source: ${song.source}`));

        // Update Bot Activity
        client.user.setActivity(song.name, { type: ActivityType.Listening });
        
        // Update Voice Channel Status if supported
        const voiceChannel = queue.voiceChannel;
        if (voiceChannel && typeof voiceChannel.edit === 'function') {
            voiceChannel.edit({ status: `🎵 Now Playing: ${song.name.substring(0, 50)}` }).catch(() => {});
        }

        // Save history in queue.data
        if (!queue.data) queue.data = {};
        let history = queue.data.history || [];
        history.unshift(song);
        if (history.length > 20) history.pop();
        queue.data.history = history;

        // Update Dashboard
        updateDashboard(client, queue.id, 'playing');
    });

    // Event: addSong
    client.distube.on("addSong", (queue, song) => {
        console.log(chalk.magenta(`[DisTube] ➕ Lagu Ditambahkan: "${song.name}" [${song.formattedDuration}] (${song.url})`));
        updateDashboard(client, queue.id, queue.paused ? 'paused' : 'playing');
    });

    // Event: addList
    client.distube.on("addList", (queue, playlist) => {
        console.log(chalk.magenta(`[DisTube] 📑 Playlist Ditambahkan: "${playlist.name}" (${playlist.songs.length} lagu)`));
        updateDashboard(client, queue.id, queue.paused ? 'paused' : 'playing');
    });

    // Event: finishSong
    client.distube.on("finishSong", (queue, song) => {
        console.log(chalk.gray(`[DisTube] ⏹️ Lagu Selesai: "${song.name}"`));
        setTimeout(() => {
            const currentQueue = client.distube.getQueue(queue.id);
            const status = currentQueue && currentQueue.playing ? 'playing' : (currentQueue && currentQueue.paused ? 'paused' : 'idle');
            updateDashboard(client, queue.id, status);
        }, 1000);
    });

    // Event: finish (Antrean habis)
    client.distube.on("finish", (queue) => {
        console.log(chalk.yellow(`[DisTube] 🏁 Seluruh antrean lagu di Guild ${queue.id} telah selesai.`));
        client.user.setActivity('Waiting for requests', { type: ActivityType.Watching });
        setTimeout(() => {
            const currentQueue = client.distube.getQueue(queue.id);
            if (!currentQueue || currentQueue.songs.length === 0) {
                updateDashboard(client, queue.id, 'idle');
            }
        }, 1000);
    });

    // Event: empty (Voice channel sepi)
    client.distube.on("empty", (queue) => {
        console.log(chalk.yellow(`[DisTube] 🚪 Voice channel sepi di Guild ${queue.id}`));
        // Cek Mode 24/7
        if (queue.data && queue.data['247']) {
            console.log(chalk.blue(`[DisTube] 🛡️ Mode 24/7 aktif, bot tetap stay di voice channel.`));
            return;
        }

        client.user.setActivity('Waiting for requests', { type: ActivityType.Watching });
        updateDashboard(client, queue.id, 'idle');
        cleanTempDashboard(client, queue.id);
        
        if (queue.textChannel) {
            queue.textChannel.send("👋 Voice channel sepi. Bot pamit ya! (Aktifkan `/247` agar bot tetap stay)")
                .then(m => setTimeout(() => m.delete().catch(() => {}), 5000))
                .catch(() => {});
        }
    });

    // Event: disconnect
    client.distube.on("disconnect", (queue) => {
        console.log(chalk.gray(`[DisTube] ✖ Terputus dari voice channel di Guild ${queue.id}`));
        updateDashboard(client, queue.id, 'idle');
        cleanTempDashboard(client, queue.id);
    });

    // Event: error
    client.distube.on("error", (channel, error) => {
        console.error(chalk.red(`[DisTube Error]:`), error?.message || error);
        if (channel && typeof channel.send === 'function') {
            channel.send(`⚠️ Terjadi kendala: \`${error?.message?.substring(0, 150) || 'Error tidak diketahui'}\``)
                .then(m => setTimeout(() => m.delete().catch(() => {}), 6000))
                .catch(() => {});
        }
    });

    console.log(chalk.cyan('[System] DisTube Events Loaded.'));
};
