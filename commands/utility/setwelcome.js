const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const GuildModel = require('../../schemas/Guild');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setwelcome')
        .setDescription('Atur channel untuk menyambut member baru')
        .addChannelOption(opt => 
            opt.setName('channel')
            .setDescription('Channel welcome')
            .addChannelTypes(ChannelType.GuildText)
            .setRequired(true)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction, client) {
        const channel = interaction.options.getChannel('channel');

        await GuildModel.findOneAndUpdate(
            { guildId: interaction.guild.id },
            { welcomeChannel: channel.id },
            { upsert: true }
        );

        await interaction.reply(`✅ **Berhasil!** Member baru akan disambut di ${channel}`);
    }
};