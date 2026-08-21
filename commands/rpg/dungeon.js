const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA, getPlayerStats, createHealthBar } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('dungeon')
        .setDescription('Masuk ke dungeon berbahaya (High Risk High Reward)'),

    async execute(interaction, client) {
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ `/rpg start` dulu!', ephemeral: true });

        // Cooldown Dungeon (10 Menit)
        const now = Date.now();
        // Kita pakai lastDaily atau bikin field baru lastDungeon (biar simpel pakai lastDaily / 2 durasinya atau field baru)
        // Disini kita pakai properti dynamic (tidak save di DB permanen tapi cukup untuk sesi) atau pakai cooldown command Discord.
        // Agar proper, anggap saja kita pakai logika cooldown 5 menit berbasis waktu sekarang.
        if (user.lastDungeon && now - user.lastDungeon < 300000) {
            return interaction.reply({ content: '⏳ Dungeon masih tertutup sihir! Tunggu sebentar lagi.', ephemeral: true });
        }

        // Cari Dungeon yang cocok
        const dungeons = GAME_DATA.dungeons.filter(d => user.level >= d.level);
        if (dungeons.length === 0) return interaction.reply({ content: '❌ Level kamu terlalu rendah untuk masuk dungeon manapun (Min Lvl 5).', ephemeral: true });

        // Pilih Dungeon Terkuat yang bisa dimasuki
        const dungeon = dungeons[dungeons.length - 1]; 
        const stats = getPlayerStats(user);

        // --- SIMULASI BOSS FIGHT ---
        // Boss HP jauh lebih tebal
        let bossHp = dungeon.hp;
        let playerHp = stats.maxHp;
        let turn = 1;
        
        // Logika Battle (Sedikit lebih susah dari adventure)
        while (playerHp > 0 && bossHp > 0 && turn <= 20) {
            // Player Hit
            const pDmg = Math.floor(stats.attack * (Math.random() * 0.4 + 0.8)); // 80%-120% dmg
            bossHp -= pDmg;

            // Boss Hit (Tembus Def sebagian)
            const bossDmg = Math.max(5, dungeon.atk - (stats.def * 0.5)); 
            playerHp -= bossDmg;

            turn++;
        }

        const isWin = bossHp <= 0;
        const embed = new EmbedBuilder();

        if (isWin) {
            user.xp += dungeon.reward_xp;
            user.gold += dungeon.reward_gold;
            // user.lastDungeon = Date.now(); // Jika anda update schema RPG.js tambah field ini
            
            await user.save();

            embed.setTitle(`🏰 DUNGEON CLEARED: ${dungeon.name}`)
                .setColor('Gold')
                .setThumbnail('https://media1.tenor.com/m/X61t4D7C2e4AAAAC/solo-leveling-sung-jin-woo.gif')
                .setDescription(`
                Kamu berhasil menaklukkan **${dungeon.name}**!
                
                🆚 **Boss:** ${dungeon.emoji} (HP Habis)
                ❤️ **HP Sisa:** ${createHealthBar(Math.max(0, playerHp), stats.maxHp)}
                
                **Loot:**
                💰 +${dungeon.reward_gold} Gold
                ✨ +${dungeon.reward_xp} XP
                `);
        } else {
            embed.setTitle(`☠️ DIKEMBALIKAN KE LOBBY`)
                .setColor('DarkRed')
                .setDescription(`
                Kamu tewas di dalam **${dungeon.name}**.
                Boss **${dungeon.emoji}** terlalu kuat.
                
                *Saran: Upgrade equipment di Shop atau cari level dulu.*
                `);
        }

        await interaction.reply({ embeds: [embed] });
    }
};