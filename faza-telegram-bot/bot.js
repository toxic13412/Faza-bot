require("dotenv").config();
const { Bot } = require("grammy");
const admin = require("firebase-admin");

// --- Firebase Init ---
let serviceAccount;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
} else {
  serviceAccount = require(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || "./serviceAccountKey.json");
}

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  projectId: process.env.FIREBASE_PROJECT_ID,
});

const db = admin.firestore();

// --- Bot Init ---
const bot = new Bot(process.env.BOT_TOKEN);

// /start handler — принимает UID как параметр
bot.command("start", async (ctx) => {
  const args = ctx.message?.text?.split(" ");
  const uid = args?.[1]?.trim();

  // Без UID — просто приветствие
  if (!uid) {
    return ctx.reply(
      "👋 Привет! Я бот FazaClient.\n\nЧтобы привязать Telegram к аккаунту, перейди по ссылке из личного кабинета на сайте."
    );
  }

  const telegramId = ctx.from.id;
  const telegramUsername = ctx.from.username ? `@${ctx.from.username}` : String(telegramId);

  try {
    const userRef = db.collection("users").doc(uid);
    const userSnap = await userRef.get();

    if (!userSnap.exists) {
      return ctx.reply("❌ Аккаунт не найден. Проверь ссылку или войди на сайт заново.");
    }

    // Проверяем, не привязан ли уже другой Telegram к этому UID
    const data = userSnap.data();
    if (data.telegramId && data.telegramId !== telegramId) {
      return ctx.reply("⚠️ К этому аккаунту уже привязан другой Telegram.");
    }

    // Записываем telegram данные
    await userRef.update({
      telegram: telegramUsername,
      telegramId: telegramId,
    });

    const nick = data.nick || data.email || uid;
    await ctx.reply(
      `✅ Telegram успешно привязан к аккаунту *${nick}*!\n\nТеперь можешь закрыть этот чат и вернуться на сайт.`,
      { parse_mode: "Markdown" }
    );
  } catch (err) {
    console.error("Firestore error:", err);
    await ctx.reply("❌ Произошла ошибка. Попробуй позже.");
  }
});

// Запуск
bot.start({
  onStart: (info) => console.log(`FazaClient bot started as @${info.username}`),
});

bot.catch((err) => {
  console.error("Bot error:", err);
});
