const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autoplay')
        .setDescription('Aktifkan mode Autoplay (Radio Otomatis saat lagu habis)'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Tidak ada musik yang diputar.', ephemeral: true });

        const isAutoplay = queue.toggleAutoplay();

        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
        await interaction.reply(`♾️ Autoplay: **${isAutoplay ? 'ON' : 'OFF'}**`);
    }
};