const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const GuildModel = require('../../schemas/Guild');

const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Berikan peringatan kepada member')
        .addUserOption(option => option.setName('target').setDescription('User yang ingin di-warn').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Alasan warn').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('target');
        const reason = interaction.options.getString('reason');

        if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 Tidak bisa warn Owner Bot!', ephemeral: true });
        if (targetUser.bot) return interaction.reply({ content: '❌ Tidak bisa warn Bot.', ephemeral: true });

        // Simpan ke Database
        await GuildModel.findOneAndUpdate(
            { guildId: interaction.guild.id },
            { 
                $push: { 
                    warnings: { 
                        userId: targetUser.id, 
                        modId: interaction.user.id, 
                        reason: reason, 
                        date: Date.now() 
                    } 
                } 
            },
            { upsert: true }
        );

        // Coba DM user
        try {
            await targetUser.send(`⚠️ Kamu mendapatkan peringatan di **${interaction.guild.name}**\n📝 Alasan: ${reason}`);
        } catch (e) {}

        await interaction.reply(`⚠️ **${targetUser.tag}** telah diberikan peringatan.\n📝 Alasan: ${reason}`);
    }
};