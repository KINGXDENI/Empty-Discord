const { SlashCommandBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('daily')
        .setDescription('Ambil gaji harian (Gold & XP)'),

    async execute(interaction, client) {
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ `/rpg start` dulu!', ephemeral: true });

        const cooldown = 86400000; // 24 jam
        const now = Date.now();
        
        if (now - user.lastDaily < cooldown) {
            const sisa = cooldown - (now - user.lastDaily);
            const jam = Math.floor(sisa / 3600000);
            const menit = Math.floor((sisa % 3600000) / 60000);
            return interaction.reply({ content: `⏳ **Sabar!** Kamu bisa klaim lagi dalam **${jam} jam ${menit} menit**.`, ephemeral: true });
        }

        // Hadiah Random
        const goldReward = Math.floor(Math.random() * 200) + 100; // 100-300 Gold
        const xpReward = 50;

        user.gold += goldReward;
        user.xp += xpReward;
        user.lastDaily = now;
        await user.save();

        await interaction.reply(`💰 **Daily Claimed!**\nKamu mendapatkan:\n+ ${goldReward} Gold\n+ ${xpReward} XP`);
    }
};