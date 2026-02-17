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

    async function deleteMessage(chat_id, message_id) {
        await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/deleteMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id,
                message_id
            })
        });
    }

    async function checkJoin(user_id) {
        const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getChatMember?chat_id=${FORCE_CHANNEL}&user_id=${user_id}`);
        const data = await response.json();
        return ["member", "administrator", "creator"].includes(data.result.status);
    }

    // ================= START =================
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

        // Log new user
        await sendMessage(OWNER_ID,
            `🆕 New User Started Bot\n\nID: ${user_id}\nUsername: @${username}`
        );

        // Welcome message
        const welcome = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id,
                text: `🌐 Welcome to OSINT WORLD\n\nWelcome to <b>OSINT SEARCH SYSTEM</b>`,
                parse_mode: "HTML"
            })
        });

        const welcomeData = await welcome.json();

        // Auto delete welcome after 5 sec
        setTimeout(() => {
            deleteMessage(chat_id, welcomeData.result.message_id);
        }, 5000);

        // Loading animation effect
        setTimeout(async () => {

            const loading = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    chat_id,
                    text: "⏳ Initializing system..."
                })
            });

            const loadingData = await loading.json();

            setTimeout(() => {
                deleteMessage(chat_id, loadingData.result.message_id);
            }, 2000);

            setTimeout(() => {
                sendMessage(chat_id,
                    "Choose an option:",
                    {
                        inline_keyboard: [
                            [{ text: "📱 Search Mobile Number", callback_data: "search_mobile" }]
                        ]
                    }
                );
            }, 2500);

        }, 5200);

        return res.status(200).send("ok");
    }

    // ================= BUTTON =================
    if (update.callback_query) {

        const chat_id = update.callback_query.message.chat.id;

        if (update.callback_query.data === "search_mobile") {
            return sendMessage(chat_id,
                "📱 Send mobile number in format:\n91XXXXXXXXXX"
            );
        }
    }

    // ================= SEARCH =================
    if (update.message && update.message.text.startsWith("91")) {

        const chat_id = update.message.chat.id;
        const mobile = update.message.text;

        if (mobile.length !== 12) {
            return sendMessage(chat_id, "❌ Invalid format. Use 91XXXXXXXXXX");
        }

        const loading = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                chat_id,
                text: "🔎 Checking for info...\nPlease wait..."
            })
        });

        const loadingData = await loading.json();

        try {

            const apiResponse = await fetch(`https://num-info-api-rouge.vercel.app/?mobile=${mobile}`);
            const data = await apiResponse.json();

            await deleteMessage(chat_id, loadingData.result.message_id);

            const fileContent = Buffer.from(JSON.stringify(data, null, 2));

            const formData = new FormData();
            formData.append("chat_id", chat_id);
            formData.append("document", new Blob([fileContent]), "result.txt");

            const sent = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendDocument`, {
                method: "POST",
                body: formData
            });

            const sentData = await sent.json();

            await sendMessage(chat_id,
                "✅ Search completed.",
                {
                    inline_keyboard: [
                        [{ text: "🔄 Search Mobile Number", callback_data: "search_mobile" }]
                    ]
                }
            );

            // Auto delete file after 2 minutes
            setTimeout(() => {
                deleteMessage(chat_id, sentData.result.message_id);
            }, 120000);

        } catch (error) {
            await deleteMessage(chat_id, loadingData.result.message_id);
            await sendMessage(chat_id, "❌ Error fetching data.");
        }

        return res.status(200).send("ok");
    }

    return res.status(200).send("ok");
      }
