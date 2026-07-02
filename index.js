const { Client, GatewayIntentBits, REST, Routes, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const token = process.env.TOKEN;

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

const sessions = new Map();

client.once('ready', async () => {
    console.log(`${client.user.tag} olarak giriş yapıldı!`);

    const commands = [
        { name: 'maddex', description: 'Maddex katılım mesajı oluşturur' },
        { name: 'aktiflik', description: 'Aktiflik katılım mesajı oluşturur' },
        { name: 'ingame', description: 'Ingame katılım mesajı oluşturur' },
    ];

    const rest = new REST({ version: '10' }).setToken(token);
    try {
        await rest.put(Routes.applicationCommands(client.user.id), { body: commands });
        console.log('Slash komutları kaydedildi!');
    } catch (error) {
        console.error('Komut kaydedilirken hata:', error);
    }
});

function formatList(arr) {
    return arr.length > 0 ? arr.map(id => `<@${id}>`).join('\n') : 'Kimse yok.';
}

function createMaddexEmbed(session) {
    return new EmbedBuilder()
        .setTitle('🏎️ Maddex')
        .setDescription('Maddex etkinliği için aşağıdaki butonları kullanın.')
        .setColor(0x00FF00)
        .addFields(
            { name: `✅ Katılımcılar (${session.participants.length})`, value: formatList(session.participants), inline: true },
            { name: `🔄 Yedekler (${session.yedek.length})`, value: formatList(session.yedek), inline: true },
            { name: `❌ Ayrılanlar (${session.leavers.length})`, value: formatList(session.leavers), inline: true },
        );
}

function createAktiflikEmbed(session) {
    return new EmbedBuilder()
        .setTitle('📋 Aktiflik')
        .setDescription('Aktiflik listesi için aşağıdaki butonları kullanın.')
        .setColor(0x0099FF)
        .addFields(
            { name: `✅ Katılımcılar (${session.participants.length})`, value: formatList(session.participants), inline: true },
            { name: `❌ Ayrılanlar (${session.leavers.length})`, value: formatList(session.leavers), inline: true },
        );
}

function createIngameEmbed(session) {
    return new EmbedBuilder()
        .setTitle('🎮 InGame')
        .setDescription('InGame listesi için aşağıdaki butonları kullanın.')
        .setColor(0xFF6600)
        .addFields(
            { name: `✅ Katılımcılar (${session.participants.length})`, value: formatList(session.participants), inline: true },
            { name: `❌ Ayrılanlar (${session.leavers.length})`, value: formatList(session.leavers), inline: true },
        );
}

client.on('interactionCreate', async interaction => {
    if (interaction.isChatInputCommand()) {
        let type, embed, row;

        if (interaction.commandName === 'maddex') {
            type = 'maddex';
            row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('maddex_katil').setLabel('Katıl').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('maddex_yedek').setLabel('Yedek').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('maddex_ayril').setLabel('Ayrıl').setStyle(ButtonStyle.Danger),
            );
            embed = createMaddexEmbed({ participants: [], yedek: [], leavers: [] });
        } else if (interaction.commandName === 'aktiflik') {
            type = 'aktiflik';
            row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('aktiflik_katil').setLabel('Katıl').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('aktiflik_ayril').setLabel('Ayrıl').setStyle(ButtonStyle.Danger),
            );
            embed = createAktiflikEmbed({ participants: [], leavers: [] });
        } else if (interaction.commandName === 'ingame') {
            type = 'ingame';
            row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ingame_katil').setLabel('Katıl').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId('ingame_ayril').setLabel('Ayrıl').setStyle(ButtonStyle.Danger),
            );
            embed = createIngameEmbed({ participants: [], leavers: [] });
        }

        if (type) {
            await interaction.reply({ embeds: [embed], components: [row] });
            const msg = await interaction.fetchReply();
            sessions.set(msg.id, { type, participants: [], yedek: [], leavers: [] });
        }
    } else if (interaction.isButton()) {
        const parts = interaction.customId.split('_');
        const type = parts[0];
        const action = parts[1];
        const session = sessions.get(interaction.message.id);

        if (!session) {
            return interaction.reply({ content: 'Bu oturum bulunamadı!', ephemeral: true });
        }

        const uid = interaction.user.id;
        let replyMsg;

        if (action === 'katil') {
            if (session.participants.includes(uid)) {
                return interaction.reply({ content: 'Zaten katılımcısınız!', ephemeral: true });
            }
            session.participants.push(uid);
            const yedekIdx = session.yedek.indexOf(uid);
            if (yedekIdx !== -1) session.yedek.splice(yedekIdx, 1);
            const leaverIdx = session.leavers.indexOf(uid);
            if (leaverIdx !== -1) session.leavers.splice(leaverIdx, 1);
            replyMsg = 'Katıldınız! ✅';
        } else if (action === 'yedek') {
            if (session.yedek.includes(uid)) {
                return interaction.reply({ content: 'Zaten yedektesiniz!', ephemeral: true });
            }
            session.yedek.push(uid);
            const pIdx = session.participants.indexOf(uid);
            if (pIdx !== -1) session.participants.splice(pIdx, 1);
            const lIdx = session.leavers.indexOf(uid);
            if (lIdx !== -1) session.leavers.splice(lIdx, 1);
            replyMsg = 'Yedek olarak eklendiniz! 🔄';
        } else if (action === 'ayril') {
            if (session.leavers.includes(uid)) {
                return interaction.reply({ content: 'Zaten ayrılmışsınız!', ephemeral: true });
            }
            session.leavers.push(uid);
            const pIdx = session.participants.indexOf(uid);
            if (pIdx !== -1) session.participants.splice(pIdx, 1);
            const yIdx = session.yedek.indexOf(uid);
            if (yIdx !== -1) session.yedek.splice(yIdx, 1);
            replyMsg = 'Ayrıldınız! ❌';
        }

        let embed;
        if (type === 'maddex') embed = createMaddexEmbed(session);
        else if (type === 'aktiflik') embed = createAktiflikEmbed(session);
        else if (type === 'ingame') embed = createIngameEmbed(session);

        await interaction.update({ embeds: [embed] });
        await interaction.followUp({ content: replyMsg, ephemeral: true });
    }
});

if (!token) {
    console.error('HATA: TOKEN ortam değişkeni ayarlanmamış! Railway\'de TOKEN değişkenini ekleyin.');
    process.exit(1);
}
client.login(token);
