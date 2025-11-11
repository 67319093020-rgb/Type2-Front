import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ArrowLeft, History, Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

interface HistoryRecord {
  _id: string;
  createdAt: string;
  nitrogen_value: number | null;
  phosphorus_value: number | null;
  potassium_value: number | null;
  auto_message: string | null;
  soil_recommendation?: string | null;
  npk_explanation?: string | null;
}

const SensorHistory = () => {
  const navigate = useNavigate();
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRecord, setSelectedRecord] = useState<HistoryRecord | null>(
    null
  );
  const [open, setOpen] = useState(false);

  // ✅ ตรวจสอบ JWT token ก่อนเข้า
  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      navigate("/login");
      return;
    }

    try {
      const res = await fetch("http://localhost:5000/api/user/me", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Unauthorized");
      fetchHistoryData();
    } catch {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login");
    }
  }, [navigate]);

  // ✅ ดึงข้อมูลประวัติจาก backend
  const fetchHistoryData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/sensor/history", {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error("Failed to fetch history data");
      const data = await res.json();
      setRecords(data || []);
    } catch (err) {
      console.error("Error fetching history:", err);
      toast.error("ไม่สามารถดึงข้อมูลประวัติได้");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="glass-card p-6 rounded-lg">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <History className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold gradient-text">
                ประวัติข้อมูล NPK
              </h1>
            </div>
            <Button
              onClick={() => navigate("/dashboard")}
              variant="outline"
              className="flex items-center gap-2 border-border/50"
            >
              <ArrowLeft className="h-4 w-4" />
              กลับ
            </Button>
          </div>
          <p className="text-muted-foreground">
            แสดงข้อมูล NPK และข้อความอัตโนมัติย้อนหลัง 50 รายการล่าสุด
          </p>
        </div>

        {/* History Table */}
        <Card className="glass-card shadow-glow">
          <CardHeader>
            <CardTitle className="text-xl">รายการข้อมูล</CardTitle>
          </CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                ไม่มีข้อมูลในระบบ
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[180px]">
                        วันที่และเวลา
                      </TableHead>
                      <TableHead className="text-center">N</TableHead>
                      <TableHead className="text-center">P</TableHead>
                      <TableHead className="text-center">K</TableHead>
                      <TableHead className="min-w-[200px]">
                        ข้อความอัตโนมัติ
                      </TableHead>
                      <TableHead className="text-center">ดูเพิ่ม</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {records.map((record) => (
                      <TableRow key={record._id}>
                        <TableCell className="font-medium">
                          {new Date(record.createdAt).toLocaleString("th-TH", {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant="outline"
                            className="bg-primary/10 border-primary/20"
                          >
                            {record.nitrogen_value?.toFixed(1) ?? "-"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant="outline"
                            className="bg-green-500/10 border-green-500/20"
                          >
                            {record.phosphorus_value?.toFixed(1) ?? "-"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge
                            variant="outline"
                            className="bg-yellow-500/10 border-yellow-500/20"
                          >
                            {record.potassium_value?.toFixed(1) ?? "-"}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[300px]">
                          {record.auto_message ? (
                            <div className="text-sm p-2 bg-muted/30 rounded border border-border/50 line-clamp-2">
                              {record.auto_message}
                            </div>
                          ) : (
                            <span className="text-muted-foreground text-sm">
                              -
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-border/50"
                            onClick={() => {
                              setSelectedRecord(record);
                              setOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            ดู
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ✅ Modal แสดงรายละเอียดเต็ม */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>รายละเอียดการวิเคราะห์ AI</DialogTitle>
            <DialogDescription>
              บันทึกเมื่อ{" "}
              {selectedRecord &&
                new Date(selectedRecord.createdAt).toLocaleString("th-TH")}
            </DialogDescription>
          </DialogHeader>

          {selectedRecord && (
            <div className="space-y-3">
              <div>
                <h3 className="font-semibold text-primary mb-1">ข้อความ AI</h3>
                <p className="p-2 bg-muted/40 rounded border text-sm">
                  {selectedRecord.auto_message ?? "ไม่มีข้อมูล"}
                </p>
              </div>

              {selectedRecord.soil_recommendation && (
                <div>
                  <h3 className="font-semibold text-green-600 mb-1">
                    คำแนะนำการปลูกพืช
                  </h3>
                  <p className="p-2 bg-muted/40 rounded border text-sm">
                    {selectedRecord.soil_recommendation}
                  </p>
                </div>
              )}

              {selectedRecord.npk_explanation && (
                <div>
                  <h3 className="font-semibold text-yellow-600 mb-1">
                    การอธิบายค่าธาตุอาหาร
                  </h3>
                  <p className="p-2 bg-muted/40 rounded border text-sm">
                    {selectedRecord.npk_explanation}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SensorHistory;
