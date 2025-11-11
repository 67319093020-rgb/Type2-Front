import { Navigate } from "react-router-dom";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export const ProtectedRoute = ({ children, requireAdmin = false }: ProtectedRouteProps) => {
  // ✅ ดึง token และข้อมูลผู้ใช้จาก localStorage
  const token = localStorage.getItem("token");
  const userData = localStorage.getItem("user");

  if (!token || !userData) {
    // ❌ ยังไม่ล็อกอิน
    return <Navigate to="/login" replace />;
  }

  const user = JSON.parse(userData);

  // 🔒 ถ้าหน้านี้ต้องเป็น admin แต่ user ไม่ใช่ admin
  if (requireAdmin && user.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  // ✅ ผ่านการตรวจสอบ
  return <>{children}</>;
};
