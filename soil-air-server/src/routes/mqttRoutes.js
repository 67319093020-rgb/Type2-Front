import express from "express";
const router = express.Router();

router.get("/", (req, res) => {
  res.json({ message: "MQTT route is working ✅" });
});

export default router; // ✅ ต้องมี export default router
