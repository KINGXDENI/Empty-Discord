const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('loop')
        .setDescription('Atur mode pengulangan (Off / Track / Queue)'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Tidak ada musik yang diputar.', ephemeral: true });

        // Rotasi: 0 (Off) -> 1 (Track) -> 2 (Queue) -> 0
        const nextMode = (queue.repeatMode + 1) % 3;
        queue.setRepeatMode(nextMode);
        
        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
        
        const modeText = nextMode === 1 ? 'TRACK (Lagu ini)' : (nextMode === 2 ? 'QUEUE (Semua Antrean)' : 'OFF (Mati)');
        await interaction.reply(`🔁 Loop Mode: **${modeText}**`);
    }
};