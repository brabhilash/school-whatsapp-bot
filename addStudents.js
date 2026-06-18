require("dotenv").config();
const mongoose = require("mongoose");

mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Connected!"));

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

async function addStudents() {
  await Student.create([
    {
      name:       "Rahul Kumar",
      rollNumber: "101",
      class:      "10th A",
      attendance: { present: 42, absent: 8, percentage: 85 },
      fees:       { status: "Paid", amount: 5000, dueDate: "30-June-2026" },
      grades:     { math: "A", science: "B+", english: "A+", overall: "A" },
      examSchedule: [
        { subject: "Math",    date: "20-June-2026", time: "9:00 AM" },
        { subject: "Science", date: "22-June-2026", time: "9:00 AM" },
        { subject: "English", date: "24-June-2026", time: "9:00 AM" },
      ],
    },
    {
      name:       "Priya Sharma",
      rollNumber: "102",
      class:      "9th B",
      attendance: { present: 48, absent: 2, percentage: 96 },
      fees:       { status: "Unpaid", amount: 5000, dueDate: "30-June-2026" },
      grades:     { math: "A+", science: "A", english: "A", overall: "A+" },
      examSchedule: [
        { subject: "Math",    date: "20-June-2026", time: "9:00 AM" },
        { subject: "Science", date: "22-June-2026", time: "9:00 AM" },
        { subject: "English", date: "24-June-2026", time: "9:00 AM" },
      ],
    },
  ]);

  console.log("✅ Students added successfully!");
  mongoose.disconnect();
}

addStudents();