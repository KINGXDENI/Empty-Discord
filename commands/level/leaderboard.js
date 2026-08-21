const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const LevelModel = require('../../schemas/Level');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('Lihat Top 10 Sultan XP di server ini'),

    async execute(interaction, client) {
        await interaction.deferReply();

        const topUsers = await LevelModel.find({ guildId: interaction.guild.id })
            .sort({ xp: -1 })
            .limit(10);

        if (!topUsers.length) return interaction.editReply('❌ Belum ada data rank.');

        const desc = topUsers.map((u, i) => {
            const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : `**#${i+1}**`));
            return `${medal} <@${u.userId}> — **Lvl ${u.level}** \`(${u.xp} XP)\``;
        }).join('\n\n');

        const embed = new EmbedBuilder()
            .setTitle(`🏆 Leaderboard: ${interaction.guild.name}`)
            .setDescription(desc)
            .setColor('Gold')
            .setThumbnail(interaction.guild.iconURL())
            .setFooter({ text: 'Terus chat untuk naik rank!' });

        await interaction.editReply({ embeds: [embed] });
    }
};