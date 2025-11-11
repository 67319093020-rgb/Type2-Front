import mongoose from "mongoose";

const sensorSchema = new mongoose.Schema(
  {
    temperature: Number,
    humidity: Number,
    soil_moisture: Number,
    nitrogen_value: Number,
    phosphorus_value: Number,
    potassium_value: Number,
    auto_message: String,
    soil_recommendation: String,
    npk_explanation: String,
    ai_message: {
      message: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model("Sensor", sensorSchema);
