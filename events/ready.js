const { Events, ActivityType } = require('discord.js');
const chalk = require('chalk');

module.exports = {
    name: Events.ClientReady,
    once: true, // Jalankan hanya sekali saat start
    execute(client) {
        console.log(chalk.bgBlue.white(' [Discord] '), chalk.green(`✔ Bot siap sebagai ${client.user.tag}`));
        
        // --- ROTATING STATUS ---
        // Daftar status yang akan berganti-ganti
        const statuses = [
            { name: 'Musik 24/7 🎵', type: ActivityType.Listening },
            { name: `Melayani ${client.guilds.cache.size} Server 🌐`, type: ActivityType.Watching },
            { name: '/setup untuk memulai 🛠️', type: ActivityType.Playing }, // Updated ke Slash Command
            { name: 'EmptyBot v2.0 🤖', type: ActivityType.Compressing }
        ];

        let index = 0;
        
        // Set status awal langsung
        const initialStatus = statuses[0];
        client.user.setActivity(initialStatus.name, { type: initialStatus.type });

        // Mulai interval ganti status setiap 10 detik
        setInterval(() => {
            index = (index + 1) % statuses.length;
            const status = statuses[index];
            
            // Update jumlah server secara real-time untuk status ke-2
            if (index === 1) {
                status.name = `Melayani ${client.guilds.cache.size} Server 🌐`;
            }

            client.user.setActivity(status.name, { type: status.type });
        }, 10000); 
    },
};