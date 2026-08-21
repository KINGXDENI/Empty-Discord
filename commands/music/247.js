const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('247')
        .setDescription('Aktifkan mode 24/7 (Bot tidak akan keluar voice channel)'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Masuk Voice Channel & putar musik dulu.', ephemeral: true });

        if (!queue.data) queue.data = {};
        const currentMode = queue.data['247'] || false;
        queue.data['247'] = !currentMode;

        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
        await interaction.reply(`🛡️ Mode 24/7: **${!currentMode ? 'ON (Aktif)' : 'OFF (Mati)'}**`);
    }
};