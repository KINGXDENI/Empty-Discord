const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const OWNER_ID = process.env.OWNER_ID || '654792511977422854';

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ban')
        .setDescription('Banned member dari server selamanya')
        .addUserOption(option => option.setName('target').setDescription('User yang ingin di-ban').setRequired(true))
        .addStringOption(option => option.setName('reason').setDescription('Alasan ban'))
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('target');
        const targetMember = interaction.guild.members.cache.get(targetUser.id);
        const reason = interaction.options.getString('reason') || 'Tidak ada alasan.';

        if (targetUser.id === OWNER_ID) return interaction.reply({ content: '🛑 **AKSES DITOLAK:** Tidak bisa ban Owner Bot!', ephemeral: true });
        
        // Cek jika user ada di server dan role-nya tinggi
        if (targetMember && !targetMember.bannable) {
            return interaction.reply({ content: '❌ Saya tidak bisa ban user ini (Role dia lebih tinggi atau setara).', ephemeral: true });
        }

        await interaction.guild.members.ban(targetUser, { reason: reason });
        await interaction.reply(`🔨 **${targetUser.tag}** telah di-ban.\n📝 Alasan: ${reason}`);
    }
};