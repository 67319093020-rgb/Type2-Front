import express from "express";
import {
  createUser,
  loginUser,
  getAllUsers,
  getProfile,
  updateUserRole,
  deleteUser,
} from "../controllers/userController.js";
import { authMiddleware, adminMiddleware } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/create", createUser);
router.post("/login", loginUser);

// ✅ ต้อง login ก่อนถึงจะเรียกได้
router.get("/me", authMiddleware, getProfile);

// ✅ ต้องเป็น admin เท่านั้นถึงจะดูได้
router.get("/all", authMiddleware, adminMiddleware, getAllUsers);
router.post("/role", authMiddleware, adminMiddleware, updateUserRole);
router.delete("/:id", authMiddleware, adminMiddleware, deleteUser);

export default router;
