const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const RPGModel = require('../../schemas/RPG');
const { GAME_DATA, getPlayerStats, createHealthBar } = require('../../utils/rpgGame');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('adventure')
        .setDescription('Berburu monster untuk XP dan Gold'),

    async execute(interaction, client) {
        let user = await RPGModel.findOne({ userId: interaction.user.id });
        if (!user) return interaction.reply({ content: '❌ Buat karakter dulu dengan `/rpg start`', ephemeral: true });

        // Cooldown sederhana (5 detik)
        const now = Date.now();
        // Cek cooldown (kecuali jika diklik dari tombol 'Again', kita bisa kurangi strictness atau biarkan saja)
        if (now - user.lastHunt < 5000) {
            const timeLeft = ((5000 - (now - user.lastHunt)) / 1000).toFixed(1);
            return interaction.reply({ content: `⏳ **Cooldown!** Istirahat ${timeLeft} detik lagi...`, ephemeral: true });
        }

        // Cari Monster
        const possibleMonsters = GAME_DATA.monsters.filter(m => m.level <= user.level + 2 && m.level >= Math.max(1, user.level - 5));
        const monsterTemplate = possibleMonsters.length ? possibleMonsters[Math.floor(Math.random() * possibleMonsters.length)] : GAME_DATA.monsters[GAME_DATA.monsters.length - 1];
        let monster = { ...monsterTemplate }; 
        const playerStats = getPlayerStats(user);

        // --- SIMULASI BATTLE ---
        let playerHp = playerStats.maxHp;
        let turn = 1;
        
        while (turn <= 10 && playerHp > 0 && monster.hp > 0) {
            const dmgVariance = (Math.random() * 0.2) + 0.9;
            const pDmg = Math.floor(playerStats.attack * dmgVariance);
            monster.hp -= pDmg;
            const mDmg = Math.max(1, monster.atk - playerStats.def);
            playerHp -= mDmg;
            turn++;
        }

        const isWin = monster.hp <= 0 || (playerHp > 0 && monster.hp <= 0); // Logic fix

        // --- BUTTONS ---
        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpg_adventure_again')
                .setLabel('⚔️ Hunt Again')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId('rpg_profile_check')
                .setLabel('🛡️ Check Profile')
                .setStyle(ButtonStyle.Secondary)
        );

        const embed = new EmbedBuilder();
        if (isWin) {
            user.xp += monster.xp;
            user.gold += monster.gold;
            user.lastHunt = Date.now();
            
            // Level UP Logic
            let levelUpMsg = "";
            const xpNeed = user.level * 100;
            if (user.xp >= xpNeed) {
                user.level++;
                user.xp -= xpNeed;
                user.stats.points += 3;
                user.stats.str += 1;
                user.stats.vit += 1;
                levelUpMsg = `\n🎉 **LEVEL UP!** Kamu sekarang Level **${user.level}**! (+Stats)`;
            }

            await user.save();

            embed.setTitle(`⚔️ Victory against ${monster.name}!`)
                .setColor('Green')
                .setDescription(`
                ${monster.emoji} **${monster.name}** (Lvl ${monster.level}) telah dikalahkan!
                
                🩸 HP Sisa: ${createHealthBar(Math.max(0, playerHp), playerStats.maxHp)}
                
                **Rewards:**
                💰 +${monster.gold} Gold
                ✨ +${monster.xp} XP ${levelUpMsg}
                `);
        } else {
            user.lastHunt = Date.now();
            await user.save();
            
            embed.setTitle(`💀 Defeated by ${monster.name}...`)
                .setColor('DarkRed')
                .setDescription(`
                Kamu kalah telak melawan **${monster.name}**.
                HP kamu habis. Kamu merangkak pulang untuk beristirahat.
                `);
        }

        await interaction.reply({ embeds: [embed], components: [row] });
    }
};