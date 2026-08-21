const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Jeda atau Lanjutkan musik'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue || !queue.songs[0]) return interaction.reply({ content: '❌ Tidak ada lagu yang diputar.', ephemeral: true });

        if (queue.paused) {
            queue.resume();
            updateDashboard(client, interaction.guild.id, 'playing');
            await interaction.reply('▶️ **Musik dilanjutkan.**');
        } else {
            queue.pause();
            updateDashboard(client, interaction.guild.id, 'paused');
            await interaction.reply('⏸️ **Musik dijeda.**');
        }
    }
};