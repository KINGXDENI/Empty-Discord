const mongoose = require('mongoose');

const RPGSchema = new mongoose.Schema({
    userId: { type: String, required: true },
    guildId: { type: String, required: true },
    
    // Status Dasar
    class: { type: String, default: 'Novice' },
    level: { type: Number, default: 1 },
    xp: { type: Number, default: 0 },
    gold: { type: Number, default: 500 }, // Modal awal
    
    // Atribut (Bisa dinaikkan saat level up)
    stats: {
        str: { type: Number, default: 5 }, // Strength (Physical Dmg)
        int: { type: Number, default: 5 }, // Intelligence (Magic Dmg)
        vit: { type: Number, default: 5 }, // Vitality (HP)
        agi: { type: Number, default: 5 }, // Agility (Crit & Dodge)
        points: { type: Number, default: 0 } // Stat points yang belum dipakai
    },

    // Equipment yang dipakai
    equipment: {
        weapon: { type: String, default: 'Wooden Sword' },
        armor: { type: String, default: 'Cloth Tunic' }
    },

    // Tas (Inventory) - Array of Objects
    inventory: [
        { 
            itemId: { type: String }, 
            amount: { type: Number, default: 1 } 
        }
    ],

    // Limitasi
    energy: { type: Number, default: 100 }, // Stamina untuk hunt
    lastHunt: { type: Number, default: 0 },
    lastDaily: { type: Number, default: 0 }
});

module.exports = mongoose.model('RPG', RPGSchema);