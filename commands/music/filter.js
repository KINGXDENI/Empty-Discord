const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('filter')
        .setDescription('Pasang filter audio canggih')
        .addStringOption(option => 
            option.setName('type')
                .setDescription('Jenis Filter')
                .setRequired(true)
                .addChoices(
                    { name: '💿 Reset (Normal)', value: 'normal' },
                    { name: '🔊 Bass Boost', value: 'bassboost' },
                    { name: '🌙 Nightcore', value: 'nightcore' },
                    { name: '📼 Vaporwave', value: 'vaporwave' },
                    { name: '🎤 Karaoke', value: 'karaoke' },
                    { name: '🎧 3D / 8D Audio', value: '3d' },
                    { name: '〰️ Tremolo', value: 'tremolo' },
                    { name: '📻 Echo', value: 'echo' },
                    { name: '🎚️ Surround', value: 'surround' }
                )
        ),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Tidak ada musik yang diputar.', ephemeral: true });

        const filterType = interaction.options.getString('type');

        if (filterType === 'normal') {
            queue.filters.clear();
        } else {
            queue.filters.set([filterType]);
        }

        updateDashboard(client, interaction.guild.id, queue.paused ? 'paused' : 'playing');
        await interaction.reply(`🎛️ Filter diubah ke: **${filterType.toUpperCase()}**`);
    }
};