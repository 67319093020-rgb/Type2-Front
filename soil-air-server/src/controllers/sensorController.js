import Sensor from "../models/Sensor.js";
import dotenv from "dotenv";
dotenv.config();

console.log("🔑 GEMINI KEY:", process.env.GEMINI_API_KEY);

// ✅ POST /api/sensor
export const createSensorData = async (req, res) => {
  try {
    const input = req.body;
    console.log("📥 Data received from ESP32:", input);

    // ✅ 1. Prompt สำหรับ Gemini
    const prompt = `
คุณคือนักวิชาการเกษตรผู้เชี่ยวชาญด้านดินและพืชไร่  
วิเคราะห์ข้อมูลจากเซ็นเซอร์ด้านล่าง และให้ผลลัพธ์เป็น **JSON ที่ parse ได้ 100% เท่านั้น** ห้ามใส่ code block หรือข้อความอื่น

สคีม่า JSON:
{
  "temperature": <number>,
  "humidity": <number>,
  "soil_moisture": <number>,
  "nitrogen_value": <number>,
  "phosphorus_value": <number>,
  "potassium_value": <number>,
  "auto_message": <string>,
  "soil_recommendation": <string>,
  "npk_explanation": <string>,
  "ai_message": {
    "message": <string>
  }
}

ข้อมูลจากเซ็นเซอร์:
${JSON.stringify(input, null, 2)}
`;

    // ✅ 2. ส่งให้ Gemini วิเคราะห์
    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const geminiData = await geminiRes.json();
    console.log("🧠 Gemini raw response:", JSON.stringify(geminiData, null, 2));

    if (!geminiRes.ok) {
      console.error("❌ Gemini API Error:", geminiData);
      return res.status(500).json({
        message: "Gemini API error",
        geminiData,
      });
    }

    const rawText =
      geminiData?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

    // ✅ 3. Parse JSON
    const cleanJson = rawText.replace(/```json|```/g, "").trim();
    let aiResult;
    try {
      aiResult = JSON.parse(cleanJson);
    } catch (err) {
      console.error("⚠️ Error parsing Gemini JSON:", err.message);
      console.log("🧾 Raw text:", rawText);
      return res.status(500).json({
        message: "Gemini ส่ง JSON ไม่ถูกต้อง",
        rawText,
      });
    }

    // ✅ 4. รวมข้อมูลทั้งหมด
    const mergedData = { ...input, ...aiResult };

    // ✅ 5. บันทึกลง MongoDB
    const saved = await Sensor.create(mergedData);
    console.log("✅ Saved analyzed data to MongoDB:", saved._id);

    res.status(201).json({
      message: "บันทึกข้อมูลพร้อมผลวิเคราะห์จาก Gemini แล้ว",
      data: saved,
    });
  } catch (err) {
    console.error("❌ Error processing sensor data:", err);
    res.status(500).json({
      message: "เกิดข้อผิดพลาดในเซิร์ฟเวอร์",
      error: err.message,
    });
  }
};

// ✅ GET /api/sensor/latest
export const getLatestSensorData = async (req, res) => {
  try {
    const latest = await Sensor.findOne().sort({ createdAt: -1 });
    if (!latest)
      return res.status(404).json({ message: "ไม่พบข้อมูล sensor" });
    res.json(latest);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

// ✅ GET /api/sensor/history
export const getSensorHistory = async (req, res) => {
  try {
    const history = await Sensor.find().sort({ createdAt: -1 }).limit(50);
    res.json(history);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
