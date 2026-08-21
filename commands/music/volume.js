const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('volume')
        .setDescription('Atur volume musik')
        .addIntegerOption(opt => 
            opt.setName('amount')
            .setDescription('Persentase volume (0-200)')
            .setMinValue(0)
            .setMaxValue(200)
            .setRequired(true)
        ),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Tidak ada musik yang diputar.', ephemeral: true });

        const vol = interaction.options.getInteger('amount');
        queue.setVolume(vol);

        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');

        await interaction.reply(`🔊 Volume diatur ke **${vol}%**`);
    }
};