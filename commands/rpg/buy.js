const { SlashCommandBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('buy')
        .setDescription('Beli item dari shop')
        .addStringOption(opt => opt.setName('item').setDescription('Nama item yang mau dibeli (persis)').setRequired(true)),

    async execute(interaction, client) {
        const itemName = interaction.options.getString('item');
        
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ Bikin karakter dulu pakai `/rpg start`', ephemeral: true });

        // Cek apakah item ada di Database Game
        const isWeapon = GAME_DATA.weapons[itemName];
        const isArmor = GAME_DATA.armors[itemName];
        const itemData = isWeapon || isArmor;

        if (!itemData) return interaction.reply({ content: '❌ Item tidak ditemukan di Shop. Cek ejaan besar/kecilnya.', ephemeral: true });

        // Cek Uang
        if (user.gold < itemData.price) {
            return interaction.reply({ content: `❌ **Uang kurang!** Harga: ${itemData.price}, Uangmu: ${user.gold}`, ephemeral: true });
        }

        // Cek apakah sudah punya (Opsional: RPG biasanya boleh punya duplikat, tapi untuk equipment sebaiknya 1 aja)
        const hasItem = user.inventory.find(i => i.itemId === itemName);
        if (hasItem) {
            return interaction.reply({ content: '⚠️ Kamu sudah punya item ini di inventory!', ephemeral: true });
        }

        // --- TRANSAKSI SUKSES ---
        user.gold -= itemData.price;
        user.inventory.push({ itemId: itemName, amount: 1 });
        await user.save();

        await interaction.reply(`✅ **Transaksi Berhasil!**\nKamu membeli **${itemName}** seharga 💰 ${itemData.price}.\nGunakan \`/equip ${itemName}\` untuk memakainya.`);
    }
};