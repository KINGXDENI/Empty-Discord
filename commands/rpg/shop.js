const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
const { GAME_DATA } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('shop')
        .setDescription('Beli perlengkapan perang menggunakan Gold'),

    async execute(interaction, client) {
        // Generate List Senjata
        const weaponList = Object.entries(GAME_DATA.weapons).map(([key, val]) => {
            return `**${key}** - 💰 ${val.price}\nOp: +${val.atk} ATK (${val.type})`;
        }).join('\n\n');

        // Generate List Armor
        const armorList = Object.entries(GAME_DATA.armors).map(([key, val]) => {
            return `**${key}** - 💰 ${val.price}\nOp: +${val.def} DEF`;
        }).join('\n\n');

        const embed = new EmbedBuilder()
            .setTitle('🛒 Blacksmith Shop')
            .setDescription('Upgrade gear kamu untuk melawan monster yang lebih kuat!')
            .setColor('Gold')
            .addFields(
                { name: '⚔️ Weapons', value: weaponList, inline: true },
                { name: '🛡️ Armors', value: armorList, inline: true }
            )
            .setFooter({ text: 'Gunakan command /buy <nama_item> untuk membeli.' });

        await interaction.reply({ embeds: [embed] });
    }
};