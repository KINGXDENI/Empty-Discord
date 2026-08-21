const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('slots')
        .setDescription('Judi slot machine (Taruhan 100 Gold)')
        .addIntegerOption(opt => opt.setName('bet').setDescription('Jumlah taruhan (Default 100)')),

    async execute(interaction, client) {
        let bet = interaction.options.getInteger('bet') || 100;
        if (bet < 50) bet = 50; // Min bet

        const user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user || user.gold < bet) return interaction.reply({ content: '❌ Uang kurang bos.', ephemeral: true });

        user.gold -= bet; // Bayar dulu

        // Putar Slot
        const items = ['🍒', '🍋', '🍉', '⭐', '💎', '7️⃣'];
        const r1 = items[Math.floor(Math.random() * items.length)];
        const r2 = items[Math.floor(Math.random() * items.length)];
        const r3 = items[Math.floor(Math.random() * items.length)];

        let winMultiplier = 0;
        
        // Jackpot Logic
        if (r1 === r2 && r2 === r3) {
            if (r1 === '7️⃣') winMultiplier = 10; // Jackpot 777
            else if (r1 === '💎') winMultiplier = 5;
            else winMultiplier = 3;
        } else if (r1 === r2 || r2 === r3 || r1 === r3) {
            winMultiplier = 1.5; // Menang kecil (2 sama)
        }

        const winAmount = Math.floor(bet * winMultiplier);
        if (winAmount > 0) user.gold += winAmount;
        
        await user.save();

        const embed = new EmbedBuilder()
            .setTitle('🎰 CASINO SLOTS')
            .setDescription(`
            ==============
            | ${r1} | ${r2} | ${r3} |
            ==============
            
            ${winAmount > 0 ? `🎉 **WIN!** Kamu dapat 💰 ${winAmount} Gold!` : '💀 **LOSE!** Coba lagi gan.'}
            `)
            .setColor(winAmount > 0 ? 'Green' : 'Red');

        await interaction.reply({ embeds: [embed] });
    }
};