require("dotenv").config();
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const Groq = require("groq-sdk");
const mongoose = require("mongoose");

// ─── Database Connection ───────────────────────────────
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Database connected!"))
  .catch((err) => console.log("❌ Database error:", err));

// ─── Student Schema ────────────────────────────────────
const studentSchema = new mongoose.Schema({
  name:        String,
  rollNumber:  String,
  class:       String,
  attendance:  { present: Number, absent: Number, percentage: Number },
  fees:        { status: String, amount: Number, dueDate: String },
  grades:      { math: String, science: String, english: String, overall: String },
  examSchedule: [{ subject: String, date: String, time: String }],
});
const Student = mongoose.model("Student", studentSchema);

// ─── Groq AI Setup ─────────────────────────────────────
const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

async function askGroq(question, studentData = null) {
  let prompt = "";
  if (studentData) {
    prompt = `You are a helpful school assistant bot for ABC School.
A parent asked: "${question}"
Here is the student data: ${JSON.stringify(studentData)}
Reply in a friendly, clear, short way using this data.
Use simple English and emojis to make it friendly.`;
  } else {
    prompt = `You are a helpful school assistant bot for ABC School.
A parent asked: "${question}"
Answer this school related question helpfully and briefly.
Use simple English and emojis.
If you don't know the answer, say: "Please contact school office 📞"`;
  }
  const result = await groq.chat.completions.create({
    messages: [{ role: "user", content: prompt }],
    model: "llama-3.3-70b-versatile",
  });
  return result.choices[0].message.content;
}

// ─── Session Store ─────────────────────────────────────
const sessions = {};

// ─── Menu Message ──────────────────────────────────────
const MENU = `👋 *Welcome to ABC School Bot!*

Please choose an option:

1️⃣ Attendance
2️⃣ Fees Status
3️⃣ Grades & Marks
4️⃣ Exam Schedule
0️⃣ Ask a Question

Reply with a number (0-4)`;

// ─── Format Student Replies ────────────────────────────
function formatAttendance(s) {
  return `📊 *Attendance Report*
👤 Name: ${s.name}
🏫 Class: ${s.class}
✅ Present: ${s.attendance.present} days
❌ Absent: ${s.attendance.absent} days
📈 Percentage: ${s.attendance.percentage}%`;
}

function formatFees(s) {
  return `💰 *Fees Status*
👤 Name: ${s.name}
🏫 Class: ${s.class}
📋 Status: ${s.fees.status}
💵 Amount: ₹${s.fees.amount}
📅 Due Date: ${s.fees.dueDate}`;
}

function formatGrades(s) {
  return `📝 *Grades & Marks*
👤 Name: ${s.name}
🏫 Class: ${s.class}
➕ Math: ${s.grades.math}
🔬 Science: ${s.grades.science}
📖 English: ${s.grades.english}
⭐ Overall: ${s.grades.overall}`;
}

function formatExam(s) {
  let schedule = `📅 *Exam Schedule*\n👤 Name: ${s.name}\n🏫 Class: ${s.class}\n\n`;
  s.examSchedule.forEach((e) => {
    schedule += `📌 ${e.subject}\n`;
    schedule += `   📆 Date: ${e.date}\n`;
    schedule += `   🕐 Time: ${e.time}\n\n`;
  });
  return schedule;
}

// ─── WhatsApp Client Setup ─────────────────────────────
const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    executablePath:
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-accelerated-2d-canvas",
      "--no-first-run",
      "--no-zygote",
      "--disable-gpu"
    ]
  }
});

// ─── QR Code ───────────────────────────────────────────
client.on("qr", (qr) => {
  qrcode.generate(qr, { small: true });
  console.log("📱 Scan QR code with your school WhatsApp!");
});

// ─── Bot Ready ─────────────────────────────────────────
let isReady = false;
client.on("ready", () => {
  if (!isReady) {
    isReady = true;
    console.log("✅ School Bot is ready!");
    console.log("📚 Waiting for parent messages...");
  }
});

// ─── Handle Disconnection ──────────────────────────────
client.on("disconnected", (reason) => {
  console.log("⚠️ Bot disconnected:", reason);
  // client.initialize();   // Remove this for now
});

// ─── Handle Messages ───────────────────────────────────
client.on("message", async (msg) => {
  try {
    const from    = msg.from;
    const message = msg.body.trim();

    console.log(`📩 Message from ${from}: ${message}`);

    if (!sessions[from]) {
      sessions[from] = { step: "menu" };
    }

    const session = sessions[from];

    if (session.step === "menu") {
      await msg.reply(MENU);
      session.step = "option";
      return;
    }

    if (session.step === "option") {
      if (message === "0") {
        await msg.reply("💬 Please type your question and I will answer it!");
        session.step = "question";
        return;
      }
      if (["1", "2", "3", "4"].includes(message)) {
        session.option = message;
        await msg.reply("🔢 Please enter your child's *roll number*:");
        session.step = "roll";
        return;
      }
      await msg.reply("⚠️ Invalid option! Please reply with a number between 0-4");
      await msg.reply(MENU);
      return;
    }

    if (session.step === "roll") {
      const rollNumber = message;
      const student = await Student.findOne({ rollNumber });

      if (!student) {
        await msg.reply(
          `❌ No student found with roll number *${rollNumber}*\n\n` +
          `Please check and try again.\n` +
          `Or contact school office 📞`
        );
        session.step = "menu";
        await msg.reply(MENU);
        return;
      }

      let reply = "";
      let rawData = "";

      if (session.option === "1") {
        rawData = formatAttendance(student);
        reply = await askGroq(`Summarize this attendance data nicely for a parent: ${rawData}`, student);
      } else if (session.option === "2") {
        rawData = formatFees(student);
        reply = await askGroq(`Summarize this fees data nicely for a parent: ${rawData}`, student);
      } else if (session.option === "3") {
        rawData = formatGrades(student);
        reply = await askGroq(`Summarize these grades nicely for a parent: ${rawData}`, student);
      } else if (session.option === "4") {
        rawData = formatExam(student);
        reply = await askGroq(`Summarize this exam schedule nicely for a parent: ${rawData}`, student);
      }

      await msg.reply(rawData);
      await msg.reply(`🤖 *AI Summary:*\n${reply}`);

      session.step = "menu";
      session.option = null;

      setTimeout(async () => {
        await msg.reply(`📋 Need anything else?\n\n${MENU}`);
      }, 1000);
      return;
    }

    if (session.step === "question") {
      await msg.reply("⏳ Let me find that for you...");
      const reply = await askGroq(message);
      await msg.reply(`🤖 *Answer:*\n${reply}`);
      session.step = "menu";
      setTimeout(async () => {
        await msg.reply(`📋 Anything else?\n\n${MENU}`);
      }, 1000);
      return;
    }

  } catch (error) {
    console.log("❌ Error:", error);
    await msg.reply("⚠️ Sorry, something went wrong!\nPlease contact school office 📞");
  }
});

// ─── Start Bot ─────────────────────────────────────────
client.initialize();