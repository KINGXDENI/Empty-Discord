const { SlashCommandBuilder } = require('discord.js');
const AfkModel = require('../../schemas/Afk');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('afk')
        .setDescription('Set status kamu menjadi AFK')
        .addStringOption(opt => opt.setName('reason').setDescription('Alasan AFK')),

    async execute(interaction, client) {
        const reason = interaction.options.getString('reason') || 'I am away';
        
        await AfkModel.findOneAndUpdate(
            { userId: interaction.user.id, guildId: interaction.guild.id },
            { reason: reason, timestamp: Date.now() },
            { upsert: true }
        );

        await interaction.reply({ content: `💤 **AFK Set:** ${reason}`, ephemeral: true });
    }
};