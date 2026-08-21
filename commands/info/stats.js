const { SlashCommandBuilder, EmbedBuilder, version } = require('discord.js');
const os = require('os');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stats')
        .setDescription('Statistik performa bot'),

    async execute(interaction, client) {
        const uptime = process.uptime();
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor(uptime / 3600) % 24;
        const minutes = Math.floor(uptime / 60) % 60;
        const seconds = Math.floor(uptime % 60);

        const memoryUsage = (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2);
        const totalMemory = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);

        const embed = new EmbedBuilder()
            .setTitle('📊 System Statistics')
            .setColor('Green')
            .setThumbnail(client.user.displayAvatarURL())
            .addFields(
                { name: '⏱️ Uptime', value: `\`${days}d ${hours}h ${minutes}m ${seconds}s\``, inline: true },
                { name: '💾 RAM Usage', value: `\`${memoryUsage} MB / ${totalMemory} GB\``, inline: true },
                { name: '🌐 Servers', value: `\`${client.guilds.cache.size}\``, inline: true },
                { name: '👥 Users', value: `\`${client.users.cache.size}\``, inline: true },
                { name: '🐧 Node.js', value: `\`${process.version}\``, inline: true },
                { name: '🛠️ Discord.js', value: `\`v${version}\``, inline: true }
            );

        await interaction.reply({ embeds: [embed] });
    }
};