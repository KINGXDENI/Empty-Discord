// DATABASE ITEM & MONSTER
const GAME_DATA = {
    classes: {
        warrior: { name: 'Warrior', emoji: '⚔️', bonus: { str: 5, vit: 5, int: 0, agi: 0 }, desc: 'Ahli pedang, kuat dan tebal.' },
        mage:    { name: 'Mage',    emoji: '🔮', bonus: { str: 0, vit: 0, int: 8, agi: 2 }, desc: 'Penguasa sihir, damage tinggi tapi tipis.' },
        rogue:   { name: 'Rogue',   emoji: '🗡️', bonus: { str: 3, vit: 0, int: 0, agi: 7 }, desc: 'Cepat dan mematikan, ahli critical.' }
    },
    weapons: {
        'Wooden Sword': { atk: 2, price: 50, type: 'phys' },
        'Iron Blade':   { atk: 10, price: 500, type: 'phys' },
        'Magic Staff':  { atk: 12, price: 600, type: 'mag' },
        'Assassin Dagger': { atk: 8, price: 550, type: 'crit' },
        'Excalibur':    { atk: 50, price: 10000, type: 'phys' }
    },
    armors: {
        'Cloth Tunic':  { def: 1, price: 50 },
        'Leather Armor':{ def: 5, price: 400 },
        'Iron Plate':   { def: 12, price: 1000 },
        'Dragon Scale': { def: 40, price: 15000 }
    },
    monsters: [
        { name: 'Slime',       level: 1,  hp: 30,  atk: 3,  xp: 10, gold: 5,  emoji: '💧' },
        { name: 'Goblin',      level: 3,  hp: 60,  atk: 8,  xp: 25, gold: 15, emoji: '👺' },
        { name: 'Wolf',        level: 5,  hp: 100, atk: 15, xp: 40, gold: 30, emoji: '🐺' },
        { name: 'Orc',         level: 10, hp: 250, atk: 25, xp: 80, gold: 60, emoji: '👹' },
        { name: 'Dragon',      level: 50, hp: 5000,atk: 200,xp: 5000, gold: 1000, emoji: '🐉' }
    ],
    // TAMBAHKAN INI DI BAWAHNYA:
    gacha_loot: [
        { name: 'Excalibur',      type: 'weapon', rarity: 'MYTHICAL', chance: 1,  atk: 150, price: 50000 },
        { name: 'Demon Scythe',   type: 'weapon', rarity: 'LEGENDARY', chance: 5,  atk: 80,  price: 20000 },
        { name: 'Holy Shield',    type: 'armor',  rarity: 'LEGENDARY', chance: 5,  def: 60,  price: 20000 },
        { name: 'Katana',         type: 'weapon', rarity: 'EPIC',      chance: 20, atk: 40,  price: 5000 },
        { name: 'Mithril Mail',   type: 'armor',  rarity: 'EPIC',      chance: 20, def: 30,  price: 5000 },
        { name: 'Health Potion',  type: 'item',   rarity: 'COMMON',    chance: 49, val: 50,  price: 100 } // Zonks
    ],
    materials: {
        'Stone':   { price: 5,  emoji: '🪨' },
        'Iron':    { price: 20, emoji: '🔩' },
        'Gold Ore':{ price: 50, emoji: '🪙' },
        'Diamond': { price: 200, emoji: '💎' }
    },
    dungeons: [
        { name: 'Goa Hantu',    level: 5,  hp: 500,  atk: 25, reward_xp: 300, reward_gold: 200, emoji: '👻' },
        { name: 'Kastil Vampir',level: 15, hp: 2000, atk: 80, reward_xp: 1000,reward_gold: 800, emoji: '🧛' },
        { name: 'Sarang Naga',  level: 30, hp: 10000,atk: 300,reward_xp: 5000,reward_gold: 5000,emoji: '🐲' }
    ]
};

// VISUAL HEALTH BAR (Membuat game lebih hidup)
function createHealthBar(current, max) {
    const totalBars = 10;
    const percent = Math.max(0, current / max);
    const filled = Math.round(percent * totalBars);
    const empty = totalBars - filled;
    
    const fillChar = percent > 0.5 ? '🟩' : (percent > 0.2 ? '🟨' : '🟥');
    return `${fillChar.repeat(filled)}${'⬛'.repeat(empty)} [${current}/${max}]`;
}

// KALKULASI STATS PLAYER (Base + Equipment)
function getPlayerStats(data) {
    const weapon = GAME_DATA.weapons[data.equipment.weapon] || { atk: 0 };
    const armor = GAME_DATA.armors[data.equipment.armor] || { def: 0 };

    // Rumus Status
    const totalStr = data.stats.str;
    const totalInt = data.stats.int;
    const totalDef = armor.def + Math.floor(data.stats.vit / 2);
    
    // Hitung Max HP (Base 100 + VIT * 10)
    const maxHp = 100 + (data.stats.vit * 10);
    
    // Hitung Attack Dasar (Warrior pakai STR, Mage pakai INT)
    let attack = 0;
    if (data.class === 'Mage') attack = (totalInt * 2) + weapon.atk;
    else attack = (totalStr * 2) + weapon.atk;

    return { maxHp, attack, def: totalDef, weaponName: data.equipment.weapon };
}

module.exports = { GAME_DATA, createHealthBar, getPlayerStats };