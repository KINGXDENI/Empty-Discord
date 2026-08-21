const { SlashCommandBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mine')
        .setDescription('Pergi menambang untuk mencari material'),

    async execute(interaction, client) {
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ `/rpg start` dulu!', ephemeral: true });

        // Cooldown Mining (3 menit)
        const now = Date.now();
        const cooldown = 180000;
        // Kita pakai field lastHunt atau bikin field baru lastMine di schema (opsional). 
        // Biar hemat db, kita pakai logika cooldown memory atau pakai field lastHunt tapi dibagi 2 durasinya.
        // Agar rapi, anggap saja kita pakai properti baru di objek user saat runtime (tidak disimpan db) atau pakai lastHunt.
        // Disini kita pakai lastHunt saja biar tidak bisa spam hunt & mine bersamaan.
        
        if (now - user.lastHunt < 10000) return interaction.reply({ content: '😫 Capek bos, istirahat dulu.', ephemeral: true });

        user.lastHunt = Date.now();

        // RNG Mining
        const materials = Object.entries(GAME_DATA.materials);
        const rolled = Math.floor(Math.random() * materials.length);
        const [matName, matData] = materials[rolled];
        
        // Jumlah random 1-5
        const amount = Math.floor(Math.random() * 5) + 1;
        
        // Jual Otomatis (Simpel)
        const earnings = amount * matData.price;
        user.gold += earnings;
        
        // Dapat sedikit XP
        user.xp += 10;
        
        await user.save();

        await interaction.reply(`⛏️ **Mining Result**\nKamu menemukan **${amount}x ${matData.emoji} ${matName}**!\nDijual seharga: 💰 ${earnings} Gold.`);
    }
};