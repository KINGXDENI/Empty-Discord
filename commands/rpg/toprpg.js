const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('toprpg')
        .setDescription('Top 10 Player Terkuat'),

    async execute(interaction, client) {
        await interaction.deferReply();

        // Urutkan berdasarkan Level desc, lalu XP desc
        const players = await RPGModel.find({ guildId: interaction.guild.id })
            .sort({ level: -1, xp: -1 })
            .limit(10);

        if (!players.length) return interaction.editReply('❌ Belum ada data RPG.');

        const desc = players.map((p, i) => {
            const medal = i===0?'🥇':(i===1?'🥈':(i===2?'🥉':`#${i+1}`));
            return `${medal} <@${p.userId}> — **Lvl ${p.level}** (${p.class})\n└ ⚔️ ${p.equipment.weapon}`;
        }).join('\n\n');

        const embed = new EmbedBuilder()
            .setTitle('🏆 RPG Global Leaderboard')
            .setDescription(desc)
            .setColor('DarkGold');

        await interaction.editReply({ embeds: [embed] });
    }
};