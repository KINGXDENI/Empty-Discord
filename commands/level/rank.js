const { SlashCommandBuilder } = require('discord.js');
const { generateRankCard } = require('../../utils/levelHandler');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('rank')
        .setDescription('Lihat Kartu Level & Rank kamu')
        .addUserOption(opt => opt.setName('target').setDescription('User lain (opsional)')),

    async execute(interaction, client) {
        const targetUser = interaction.options.getUser('target') || interaction.user;
        // Fetch member agar status presence terbaca
        const targetMember = await interaction.guild.members.fetch(targetUser.id);

        await interaction.deferReply();

        try {
            const attachment = await generateRankCard(targetMember);
            await interaction.editReply({ files: [attachment] });
        } catch (error) {
            console.error("[Rank Error]", error);
            await interaction.editReply('❌ Gagal membuat Rank Card. (Pastikan library terinstall)');
        }
    }
};