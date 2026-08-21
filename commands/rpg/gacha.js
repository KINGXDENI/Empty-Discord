const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('gacha')
        .setDescription('Gacha item langka (Biaya: 1000 Gold)'),

    async execute(interaction, client) {
        const PRICE = 1000;
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ Main dulu bos `/rpg start`', ephemeral: true });

        // Logic cek uang
        if (user.gold < PRICE) {
             return interaction.reply({ content: `❌ Uang kurang! Butuh 💰 ${PRICE} Gold.`, ephemeral: true });
        }

        user.gold -= PRICE;

        // Logic Gacha
        const rand = Math.random() * 100;
        let cumulative = 0;
        let prize = null;

        for (const item of GAME_DATA.gacha_loot) {
            cumulative += item.chance;
            if (rand <= cumulative) {
                prize = item;
                break;
            }
        }
        if (!prize) prize = GAME_DATA.gacha_loot[GAME_DATA.gacha_loot.length - 1];

        user.inventory.push({ itemId: prize.name, amount: 1 });
        await user.save();

        let color = 'Grey';
        if (prize.rarity === 'MYTHICAL') color = 'Red';
        else if (prize.rarity === 'LEGENDARY') color = 'Gold';
        else if (prize.rarity === 'EPIC') color = 'Purple';

        const embed = new EmbedBuilder()
            .setTitle('🎰 GACHA MACHINE')
            .setDescription(`Kamu mendapatkan:\n\n# **${prize.name}**\nAvg Grade: **${prize.rarity}**`)
            .setColor(color)
            .setThumbnail('https://media1.tenor.com/m/fTTVgygS6VoAAAAC/genshin-impact-wish.gif')
            .setFooter({ text: `Sisa Gold: ${user.gold}` });

        // --- BUTTONS ---
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpg_gacha_again')
                .setLabel('🎰 Gacha Again (1000G)')
                .setStyle(ButtonStyle.Success)
        );

        await interaction.reply({ embeds: [embed], components: [row] });
    }
};