const { SlashCommandBuilder } = require('discord.js');
const { updateDashboard, cleanTempDashboard } = require('../../utils/dashboard');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stop')
        .setDescription('Hentikan musik dan keluarkan bot'),

    async execute(interaction, client) {
        const queue = client.distube.getQueue(interaction.guild.id);
        if (!queue) return interaction.reply({ content: '❌ Bot tidak sedang memutar musik.', ephemeral: true });

        await queue.stop();
        
        // Update dashboard jadi idle
        updateDashboard(client, interaction.guild.id, 'idle');
        
        // Hapus dashboard temp (!summon)
        cleanTempDashboard(client, interaction.guild.id);

        await interaction.reply('🛑 **Musik dihentikan.**');
    }
};