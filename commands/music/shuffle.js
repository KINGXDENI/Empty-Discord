const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shuffle')
        .setDescription('Acak antrian lagu'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue || queue.songs.length <= 1) return interaction.reply({ content: '❌ Antrian tidak memiliki cukup lagu untuk diacak.', ephemeral: true });

        await queue.shuffle();
        
        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
        
        await interaction.reply('🔀 **Antrian berhasil diacak!**');
    }
};