const { updateDashboard } = require('./dashboard');
const GuildModel = require('../schemas/Guild');
require('dotenv').config();

const AI_BASE_URL = process.env.AI_BASE_URL || 'https://ai.tioo.eu.org/v1';
const AI_API_KEY = process.env.AI_API_KEY || 'sk-D5sFRAWFDnhlpN2w00dyrEkPqUYnmuiulmW3MrmhmvHSR9nB';
const DEFAULT_MODEL = process.env.DEFAULT_AI_MODEL || 'DeepSeek-V4-Pro';

const mongoose = require('mongoose');

// Memori Percakapan (Disimpan di RAM per channel)
const aiMemory = new Map();

/**
 * Mengambil daftar model yang tersedia dari API
 */
async function getAvailableModels() {
    try {
        const response = await fetch(`${AI_BASE_URL}/models`, {
            headers: {
                'Authorization': `Bearer ${AI_API_KEY}`
            }
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return (data.data || []).map(m => m.id);
    } catch (err) {
        console.error("Gagal mengambil model AI:", err.message);
        return [DEFAULT_MODEL, 'openrouter/free', 'sensenova-6.7-flash-lite', 'auto'];
    }
}

/**
 * Handle percakapan AI dan rekomendasi lagu
 * @param {Object} client - Discord Client
 * @param {Object} message - Message Object dari Discord
 * @param {String} query - Text input user
 */
async function handleAI(client, message, query) {
    if (!query) return;
    const channelId = message.channel.id;
    
    // 1. Fitur Reset Memori
    if (query.toLowerCase() === 'reset' || query.toLowerCase() === 'lupa') {
        aiMemory.delete(channelId);
        return message.reply('🧠 **Ingatan dihapus!** Mari kita mulai percakapan baru.');
    }

    await message.channel.sendTyping();

    try {
        const now = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
        
        // Ambil model pilihan guild dari database (dengan fallback aman)
        let selectedModel = DEFAULT_MODEL;
        try {
            if (mongoose.connection.readyState === 1 && message.guild?.id) {
                const guildSettings = await GuildModel.findOne({ guildId: message.guild.id });
                if (guildSettings?.aiModel) selectedModel = guildSettings.aiModel;
            }
        } catch (e) {
            selectedModel = DEFAULT_MODEL;
        }

        // --- SYSTEM PROMPT ---
        const systemPrompt = `
        Kamu adalah "EmptyBot", asisten AI Discord yang asik, gaul, pintar, dan peka.
        
        Instruksi Utama:
        1. Jawablah chat user dengan bahasa Indonesia sehari-hari yang santai dan ramah.
        2. JANGAN selalu memutar lagu.
        3. HANYA berikan rekomendasi lagu jika:
           - User secara EKSPLISIT memintanya (misal: "saran lagu dong", "lagu yang cocok buat...").
           - User sedang CURHAT emosional (sedih, patah hati, jatuh cinta, galau, marah) dan butuh hiburan.
        
        Cara Merekomendasikan Lagu:
        - Jika (dan hanya jika) memenuhi kriteria di atas, tulis judul lagu di AWAL balasanmu dengan format persis: [SONG: Judul Lagu - Artis].
        - Contoh: [SONG: Sial - Mahalini] Duh, sabar ya kak...
        - Jika obrolan biasa, JANGAN tulis tag [SONG] sama sekali.

        Konteks: User=${message.author.username}, Waktu=${now}.
        `;

        // Ambil riwayat chat
        let conversationLog = aiMemory.get(channelId) || [];
        
        // Susun pesan untuk API
        const messagesToSend = [
            { role: 'system', content: systemPrompt }, 
            ...conversationLog, 
            { role: 'user', content: query }
        ];

        // Request ke Custom OpenAI-Compatible API
        const response = await fetch(`${AI_BASE_URL}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${AI_API_KEY}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                model: selectedModel,
                messages: messagesToSend,
                temperature: 0.7,
                max_tokens: 1024
            })
        });

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            throw new Error(errData?.error?.message || `HTTP ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        let fullReply = data.choices?.[0]?.message?.content || 'Maaf, aku lagi nge-blank.';

        // Bersihkan tag <think>...</think> jika modelnya penalaran (reasoning)
        fullReply = fullReply.replace(/<think>[\s\S]*?<\/think>/g, '').trim();

        // --- LOGIKA DETEKSI LAGU ---
        const songMatch = fullReply.match(/\[SONG: (.*?)\]/);
        
        let replyText = fullReply;
        let songTitle = null;

        if (songMatch) {
            songTitle = songMatch[1]; // Ambil judul lagu
            replyText = fullReply.replace(songMatch[0], '').trim(); // Hapus tag [SONG] agar chat bersih
        }

        // Simpan ke memori (Maksimal 20 chat terakhir)
        conversationLog.push({ role: 'user', content: query });
        conversationLog.push({ role: 'assistant', content: fullReply });
        if (conversationLog.length > 20) conversationLog = conversationLog.slice(-20);
        aiMemory.set(channelId, conversationLog);

        // Kirim Balasan Chat
        if (replyText.length > 2000) {
            await message.reply(replyText.substring(0, 2000) + '...');
        } else {
            await message.reply(replyText || '✨');
        }

        // --- EKSEKUSI MUSIK (HANYA JIKA ADA TAG REKOMENDASI) ---
        if (songTitle && message.member?.voice?.channel) {
            const tempMsgRef = await message.channel.send(`🎵 **AI Mood Pick:** Memutarkan *${songTitle}* sesuai suasanamu...`);
            try {
                await client.distube.play(message.member.voice.channel, songTitle, {
                    textChannel: message.channel,
                    member: message.member
                });
                updateDashboard(client, message.guild.id, 'playing');
                setTimeout(() => tempMsgRef.delete().catch(() => {}), 5000);
            } catch (err) {
                console.error('[AI Music Error]:', err);
            }
        }

    } catch (error) {
        console.error("AI Error:", error);
        message.reply(`😵 **Otakku Error:** ${error.message}`);
    }
}

module.exports = { handleAI, getAvailableModels };