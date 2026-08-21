const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('kick')
        .setDescription('Keluarkan member dari server')
        .addUserOption(option => option.setName('target').setDescription('User yang ingin di-kick').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Alasan kick'))
        .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('target');
        const targetMember = interaction.guild.members.cache.get(targetUser.id);
        const reason = interaction.options.getString('reason') || 'Tidak ada alasan.';

        if (!targetMember) return interaction.reply({ content: '❌ User tidak ditemukan di server ini.', ephemeral: true });
        if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 **AKSES DITOLAK:** Tidak bisa kick Owner Bot!', ephemeral: true });
        if (!targetMember.kickable) return interaction.reply({ content: '❌ Saya tidak bisa kick user ini (Role dia lebih tinggi atau setara).', ephemeral: true });

        await targetMember.kick(reason);
        await interaction.reply(`👟 **${targetUser.tag}** telah di-kick.\n📝 Alasan: ${reason}`);
    }
};