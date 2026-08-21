const LevelModel = require('../schemas/Level');
const { AttachmentBuilder } = require('discord.js');
const canvacard = require("canvacard");

// Konfigurasi XP
const XP_COOLDOWN = 60000; 
const calculateLevelXp = (level) => level * level * 100;

/**
 * Menambahkan XP ke user
 */
async function addXp(userId, guildId, member) {
    let userLevel = await LevelModel.findOne({ userId, guildId });
    if (!userLevel) userLevel = new LevelModel({ userId, guildId });

    if (Date.now() - userLevel.lastChat < XP_COOLDOWN) return false;

    const xpToAdd = Math.floor(Math.random() * 10) + 15;
    userLevel.xp += xpToAdd;
    userLevel.lastChat = Date.now();

    const nextLevelXp = calculateLevelXp(userLevel.level);
    let hasLeveledUp = false;

    if (userLevel.xp >= nextLevelXp) {
        userLevel.level += 1;
        hasLeveledUp = true;
        if (member && member.manageable) {
            try {
                const oldName = member.displayName.replace(/\s?\| \[Lvl : \d+\]/, '');
                const suffix = ` | [Lvl : ${userLevel.level}]`;
                const maxNameLen = 32 - suffix.length;
                const newName = oldName.substring(0, maxNameLen) + suffix;
                await member.setNickname(newName);
            } catch (e) {}
        }
    }
    await userLevel.save();
    return hasLeveledUp ? userLevel.level : false;
}

/**
 * Generate Rank Card (Fix: Hapus setOverlay)
 */
async function generateRankCard(member) {
    const userLevel = await LevelModel.findOne({ userId: member.id, guildId: member.guild.id }) 
        || { xp: 0, level: 1 };

    const currentXp = userLevel.xp;
    const requiredXp = calculateLevelXp(userLevel.level);
    const prevLevelXp = calculateLevelXp(userLevel.level - 1);
    
    // Hitung progress XP level ini
    const xpProgress = Math.max(0, currentXp - prevLevelXp);
    const xpNeeded = Math.max(100, requiredXp - prevLevelXp);

    // Ambil Rank Posisi
    const allLevels = await LevelModel.find({ guildId: member.guild.id }).sort({ xp: -1 });
    const rankPos = allLevels.findIndex(u => u.userId === member.id) + 1;

    // Ambil Data User Lengkap
    const user = await member.user.fetch(); 
    const status = member.presence ? member.presence.status : 'offline';
    
    // --- SETUP CANVACARD AESTHETIC ---
    const rank = new canvacard.Rank()
        // Avatar
        .setAvatar(user.displayAvatarURL({ extension: 'png', forceStatic: true }), null, false)
        
        // Banner: Kita gunakan gambar yang SANGAT GELAP agar tulisan putih terbaca (Pengganti Overlay)
        .setBanner(user.bannerURL({ extension: 'png', size: 1024 }) || "https://img.freepik.com/free-vector/black-background-with-focus-spot-light_1017-27230.jpg", true)
        
        // Border: Putih Solid (Clean)
        .setBorder(["#FFFFFF", "#FFFFFF"], "vertical") 
        
        // Progress Bar: Putih ke Abu (Monokrom)
        .setProgressBar(["#FFFFFF", "#DCDCDC"], "GRADIENT", true)
        
        // Warna Background Tag (Rank/Level)
        .setRank(rankPos, "RANK", true)
        .setLevel(userLevel.level, "LEVEL")
        
        // Data Lain
        .setCurrentXP(xpProgress)
        .setRequiredXP(xpNeeded)
        .setStatus(status)
        .setUsername(user.username, user.discriminator === '0' ? '' : user.discriminator, "#FFFFFF")
        .setCreatedTimestamp(user.createdTimestamp);

    // Build Card
    const data = await rank.build();
    
    return new AttachmentBuilder(data, { name: `rank-${user.username}.png` });
}

module.exports = { addXp, generateRankCard };