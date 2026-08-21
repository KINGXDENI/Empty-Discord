const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('inventory')
        .setDescription('Lihat isi tas penyimpanan'),

    async execute(interaction, client) {
        const user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ Belum main RPG.', ephemeral: true });

        if (user.inventory.length === 0) {
            return interaction.reply({ content: '🎒 Tas kamu kosong melompong.', ephemeral: true });
        }

        // Mapping Inventory
        const items = user.inventory.map((i, index) => {
            return `**${index + 1}. ${i.itemId}** (x${i.amount})`; 
        }).join('\n');

        const embed = new EmbedBuilder()
            .setTitle(`🎒 Inventory: ${interaction.user.username}`)
            .setColor('Blurple')
            .setDescription(items)
            .addFields(
                { name: 'Sedang Dipakai', value: `⚔️ **${user.equipment.weapon}**\n🛡️ **${user.equipment.armor}**` }
            )
            .setFooter({ text: 'Gunakan /equip <nama> untuk mengganti gear.' });

        await interaction.reply({ embeds: [embed] });
    }
};