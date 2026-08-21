const { SlashCommandBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('equip')
        .setDescription('Pasang senjata atau armor dari inventory')
        .addStringOption(opt => opt.setName('item').setDescription('Nama item').setRequired(true)),

    async execute(interaction, client) {
        const itemName = interaction.options.getString('item');
        const user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ Belum main RPG.', ephemeral: true });

        // 1. Cek apakah punya itemnya di inventory
        const hasItem = user.inventory.find(i => i.itemId === itemName);
        if (!hasItem) return interaction.reply({ content: '❌ Kamu tidak punya item itu di inventory!', ephemeral: true });

        // 2. Cek tipe item (Weapon atau Armor?)
        if (GAME_DATA.weapons[itemName]) {
            // Lepas senjata lama (kembalikan ke inventory logic - opsional, tapi di sini kita replace saja karena inventory nyatat kepemilikan)
            user.equipment.weapon = itemName;
            await user.save();
            return interaction.reply(`⚔️ **Equipped!** Kamu sekarang memegang **${itemName}**.`);
        } 
        else if (GAME_DATA.armors[itemName]) {
            user.equipment.armor = itemName;
            await user.save();
            return interaction.reply(`🛡️ **Equipped!** Kamu sekarang memakai **${itemName}**.`);
        } 
        else {
            return interaction.reply({ content: '❌ Item ini tidak bisa dipakai (Mungkin potion/sampah).', ephemeral: true });
        }
    }
};