export default async function handler(req, res) {

  if (req.method !== "POST") {
    return res.status(200).send("Bot is running...");
  }

  const update = req.body;

  const BOT_TOKEN = process.env.BOT_TOKEN;
  const FORCE_CHANNEL = process.env.FORCE_CHANNEL;
  const OWNER_ID = process.env.OWNER_ID;

  if (!update.message && !update.callback_query) {
    return res.status(200).send("ok");
  }

  async function sendMessage(chat_id, text, reply_markup = null) {
    await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id,
        text,
        parse_mode: "HTML",
        reply_markup
      })
    });
  }

  async function checkJoin(user_id) {
    const response = await fetch(
      `https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${FORCE_CHANNEL}&user_id=${user_id}`
    );
    const data = await response.json();
    return ["member", "administrator", "creator"].includes(data.result.status);
  }

  // START
  if (update.message && update.message.text === "/start") {

    const chat_id = update.message.chat.id;
    const user_id = update.message.from.id;
    const username = update.message.from.username || "No Username";

    const joined = await checkJoin(user_id);

    if (!joined) {
      return sendMessage(chat_id,
        "⚠️ You must join our channel to use this bot.",
        {
          inline_keyboard: [
            [{ text: "🔔 Join Channel", url: `https://t.me/${FORCE_CHANNEL.replace("@", "")}` }]
          ]
        }
      );
    }

    await sendMessage(OWNER_ID,
      `🆕 New User\nID: ${user_id}\nUsername: @${username}`
    );

    return sendMessage(chat_id,
      "🌐 Welcome to OSINT WORLD\n\nChoose option:",
      {
        inline_keyboard: [
          [{ text: "📱 Search Mobile Number", callback_data: "search_mobile" }]
        ]
      }
    );
  }

  // BUTTON
  if (update.callback_query) {

    const chat_id = update.callback_query.message.chat.id;

    if (update.callback_query.data === "search_mobile") {
      return sendMessage(chat_id,
        "📱 Send mobile number in format:\n91XXXXXXXXXX"
      );
    }
  }

  // SEARCH
  if (update.message && update.message.text.startsWith("91")) {

    const chat_id = update.message.chat.id;
    const mobile = update.message.text;

    if (mobile.length !== 12) {
      return sendMessage(chat_id, "❌ Invalid format. Use 91XXXXXXXXXX");
    }

    await sendMessage(chat_id, "🔎 Checking records... Please wait...");

    try {

      const apiResponse = await fetch(
        `https://num-info-api-rouge.vercel.app/?mobile=${mobile}`
      );

      const data = await apiResponse.json();

      const formatted = `<b>Search Result:</b>\n\n<pre>${JSON.stringify(data, null, 2)}</pre>`;

      return sendMessage(chat_id, formatted,
        {
          inline_keyboard: [
            [{ text: "🔄 Search Again", callback_data: "search_mobile" }]
          ]
        }
      );

    } catch (error) {
      return sendMessage(chat_id, "❌ Error fetching data.");
    }
  }

  return res.status(200).send("ok");
                         }
