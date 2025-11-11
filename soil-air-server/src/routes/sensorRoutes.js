import express from "express";
import {
  createSensorData,
  getLatestSensorData,
  getSensorHistory,
} from "../controllers/sensorController.js";

const router = express.Router();

// ✅ ไม่ต้องล็อกอิน
router.post("/", createSensorData);
router.get("/latest", getLatestSensorData);
router.get("/history", getSensorHistory);

export default router;
