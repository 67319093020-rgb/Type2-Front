import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { GaugeChart } from "@/components/dashboard/GaugeChart";
import { NPKDisplay } from "@/components/dashboard/NPKDisplay";
import {
  Thermometer,
  Droplets,
  Sprout,
  MessageSquare,
  Volume2,
  VolumeX,
  LogOut,
  User,
  Shield,
  History,
  Send,
  Info,
  FlaskConical,
} from "lucide-react";
import mqtt, { MqttClient } from "mqtt";
import ReactMarkdown from "react-markdown";

interface SensorData {
  temperature: number | null;
  humidity: number | null;
  soil_moisture: number | null;
  nitrogen_value: number | null;
  phosphorus_value: number | null;
  potassium_value: number | null;
  auto_message: string;
  audio_url: string | null;
  webhook_timestamp: string | null;
  soil_recommendation?: string;
  npk_explanation?: string;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const mqttRef = useRef<MqttClient | null>(null);

  const [sensorData, setSensorData] = useState<SensorData>({
    temperature: 0,
    humidity: 0,
    soil_moisture: 0,
    nitrogen_value: 0,
    phosphorus_value: 0,
    potassium_value: 0,
    auto_message: "",
    audio_url: null,
    webhook_timestamp: null,
    soil_recommendation:
      "ระบบยังไม่ได้รับค่าจาก AI — กำลังรอการวิเคราะห์ข้อมูลดินจาก เครื่อง หรือ MongoDB",
    npk_explanation:
      "ยังไม่มีข้อมูลคำอธิบายจากระบบ AI กรุณารอการวิเคราะห์ค่าธาตุอาหารในดิน",
  });

  const [user, setUser] = useState<{ username: string; role: string } | null>(
    null
  );
  const [mqttStatus, setMqttStatus] = useState<
    "disconnected" | "connecting" | "connected" | "reconnecting"
  >("disconnected");

  const [speakingField, setSpeakingField] = useState<string | null>(null);

  // ✅ Text to Speech toggle
  const toggleSpeak = (text: string, field: string) => {
    if (!text) {
      console.log("No text to speak.");
      return;
    }

    // เช็คว่าเบราว์เซอร์รองรับ speechSynthesis หรือไม่
    if (!("speechSynthesis" in window)) {
      console.error("Speech synthesis not supported in this browser.");
      return;
    }

    // ถ้ากำลังพูดและกดปุ่มเดียวกันอีกครั้ง ให้หยุดการพูด
    if (speechSynthesis.speaking && speakingField === field) {
      console.log("Cancelling current speech.");
      speechSynthesis.cancel();
      setSpeakingField(null);
      return;
    }

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "th-TH"; // เลือกภาษาไทย
    utterance.rate = 1.1; // ความเร็วของเสียง (ค่ามาตรฐานคือ 1)
    utterance.pitch = 1; // ความสูงของเสียง (ค่ามาตรฐานคือ 1)

    // เลือกเสียงที่เหมาะสม (ถ้ามี)
    const voices = speechSynthesis.getVoices();
    const selectedVoice = voices.find((voice) => voice.lang === "th-TH"); // เลือกเสียงภาษาไทย
    if (selectedVoice) {
      utterance.voice = selectedVoice; // ตั้งค่าเสียง
    }

    console.log("Speaking: ", text); // ตรวจสอบข้อความที่ต้องพูด

    // ยกเลิกการพูดก่อนหน้านี้ก่อน
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance); // เริ่มพูด
    setSpeakingField(field);

    // เมื่อพูดเสร็จแล้ว ให้รีเซ็ตสถานะ
    utterance.onend = () => {
      console.log("Speech ended");
      setSpeakingField(null);
    };
  };

  const [aiText, setAiText] = useState<string>("");

  // ✅ ตรวจสอบ JWT + ดึงข้อมูล user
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
      const data = await res.json();

      // ✅ ดึงเฉพาะ user object จาก response
      setUser(data.user);
    } catch {
      localStorage.removeItem("token");
      navigate("/login");
    }
  }, [navigate]);

  // ✅ ดึงข้อมูลล่าสุดจาก backend
  const fetchSensorData = useCallback(async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/sensor/latest", {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      console.log("📡 Sensor data from backend:", data);

      if (!res.ok) throw new Error(data.message);

      // ✅ แปลงข้อความจาก ai_message
      let aiText = "";
      if (data.ai_message) {
        if (typeof data.ai_message === "object") {
          aiText = data.ai_message.message
            ? data.ai_message.message
            : JSON.stringify(data.ai_message, null, 2);
        } else if (typeof data.ai_message === "string") {
          aiText = data.ai_message;
        }
      }

      console.log("🧠 แปลงข้อความ AI:", aiText);

      setAiText(aiText.trim());
      setSensorData((prev) => ({
        ...prev,
        ...data,
        soil_recommendation:
          data.soil_recommendation || aiText.trim() || "ไม่มีข้อมูลจาก AI",
        npk_explanation:
          data.npk_explanation || "ยังไม่มีข้อมูลคำอธิบายค่าปุ๋ย NPK",
      }));
    } catch (err) {
      console.error("❌ Fetch error:", err);
      toast({
        title: "เกิดข้อผิดพลาด",
        description: "ไม่สามารถดึงข้อมูลจากเซิร์ฟเวอร์ได้",
        variant: "destructive",
      });
    }
  }, [toast]);

  // ✅ ตั้งค่า MQTT Client
  const initMqttClient = useCallback(() => {
    if (mqttRef.current) return mqttRef.current;
    setMqttStatus("connecting");

    const client = mqtt.connect("ws://localhost:9001", {
      clientId: "react-dashboard-" + Math.random().toString(16).slice(2, 10),
      reconnectPeriod: 2000,
    });

    mqttRef.current = client;

    client.on("connect", () => {
      setMqttStatus("connected");
      console.log("🟢 MQTT Connected");
      client.subscribe("sensor/data");
      toast({
        title: "MQTT เชื่อมต่อสำเร็จ",
        description: "พร้อมรับข้อมูลจากเซ็นเซอร์",
      });
    });

    client.on("message", (_, message) => {
      try {
        const data = JSON.parse(message.toString());
        setSensorData((prev) => ({ ...prev, ...data }));
      } catch (err) {
        console.error("Error parsing MQTT message:", err);
      }
    });

    client.on("error", () => setMqttStatus("disconnected"));
    client.on("reconnect", () => setMqttStatus("reconnecting"));
    client.on("close", () => setMqttStatus("disconnected"));

    return client;
  }, [toast]);

  // ✅ ส่งคำสั่งให้ ESP32
  const sendMqttMessage = useCallback(() => {
    const client = mqttRef.current ?? initMqttClient();
    if (!client || mqttStatus !== "connected") {
      toast({
        title: "ยังไม่เชื่อมต่อ MQTT",
        description: "กรุณารอให้เชื่อมต่อสำเร็จก่อน",
        variant: "destructive",
      });
      return;
    }

    client.publish("out/esp32/trigger", "request_ai");
    toast({
      title: "ส่งคำสั่งเรียบร้อย",
      description: "ระบบกำลังส่งข้อมูลไปให้ AI วิเคราะห์ข้อมูล",
    });
  }, [mqttStatus, initMqttClient, toast]);

  useEffect(() => {
    checkAuth();
    fetchSensorData();
    initMqttClient();

    return () => {
      if (mqttRef.current) {
        mqttRef.current.end(true);
        mqttRef.current = null;
      }
      speechSynthesis.cancel();
    };
  }, [checkAuth, fetchSensorData, initMqttClient]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    navigate("/login");
  };

  // ✅ รวมข้อความ AI (fallback)
  const normalizeAIMessage = (data: any): string => {
    if (!data) return "";
    if (typeof data === "string") return data;
    if (typeof data === "object") {
      const keys = Object.keys(data).filter(
        (k) => !["_id", "__v", "createdAt", "updatedAt"].includes(k)
      );
      return keys.join(" ");
    }
    return String(data);
  };

  return (
    <div className="min-h-screen p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 glass-card p-6 rounded-lg">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold gradient-text mb-2">
              ระบบตรวจสอบสภาพแวดล้อม
            </h1>
            <p className="text-muted-foreground flex items-center gap-2">
              <User className="h-4 w-4" />
              {user?.username ?? "—"}
              {user?.role === "admin" && (
                <span className="text-primary font-semibold ml-1">(Admin)</span>
              )}
            </p>
            <p className="text-xs mt-1">
              สถานะ MQTT:{" "}
              {mqttStatus === "connected"
                ? "✅ เชื่อมต่อแล้ว"
                : mqttStatus === "reconnecting"
                ? "กำลังเชื่อมต่อใหม่..."
                : mqttStatus === "connecting"
                ? "กำลังเชื่อมต่อ..."
                : "❌ ตัดการเชื่อมต่อ"}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={sendMqttMessage}
              className="flex items-center gap-2"
            >
              <Send className="h-4 w-4" />
              กดดูสภาพดิน
            </Button>
            <Button
              onClick={() => navigate("/history")}
              variant="outline"
              className="flex items-center gap-2 border-border/50"
            >
              <History className="h-4 w-4" />
              ประวัติข้อมูล
            </Button>
            {user?.role === "admin" && (
              <Button
                onClick={() => navigate("/admin")}
                variant="outline"
                className="flex items-center gap-2 border-border/50"
              >
                <Shield className="h-4 w-4" />
                จัดการผู้ใช้
              </Button>
            )}
            <Button
              onClick={handleLogout}
              variant="outline"
              className="flex items-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              ออกจากระบบ
            </Button>
          </div>
        </div>

        {/* Gauges */}
        <Card className="glass-card shadow-glow">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Thermometer className="h-6 w-6 text-primary" />
              ข้อมูลอุณหภูมิและความชื้น
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12">
              <GaugeChart
                value={sensorData.temperature}
                max={50}
                label="อุณหภูมิอากาศ"
                unit="°C"
              />
              <GaugeChart
                value={sensorData.humidity}
                max={100}
                label="ความชื้นในอากาศ"
                unit="%"
              />
            </div>
          </CardContent>
        </Card>

        {/* Soil Moisture */}
        <Card className="glass-card shadow-glow">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Droplets className="h-6 w-6 text-secondary" />
              ความชื้นในดิน
            </CardTitle>
          </CardHeader>
          <CardContent>
            <GaugeChart
              value={sensorData.soil_moisture}
              max={100}
              label="ความชื้นในดิน"
              unit="%"
            />
          </CardContent>
        </Card>

        {/* NPK Section */}
        <Card className="glass-card shadow-glow">
          <CardHeader>
            <CardTitle className="text-2xl flex items-center gap-2">
              <Sprout className="h-6 w-6 text-primary" />
              ค่าธาตุอาหารในดิน (NPK)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <NPKDisplay
              nitrogen={sensorData.nitrogen_value}
              phosphorus={sensorData.phosphorus_value}
              potassium={sensorData.potassium_value}
            />

            {/* ✅ คำแนะนำจากระบบ AI */}
            <div className="mt-4 p-4 rounded-lg bg-muted/30 border border-border/50">
              <div className="flex items-center gap-2 mb-2 text-primary font-semibold">
                <Info className="h-5 w-5" />
                คำแนะนำจากระบบ AI
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    toggleSpeak(
                      normalizeAIMessage(sensorData.soil_recommendation),
                      "soil"
                    )
                  }
                  className="ml-2"
                >
                  {speakingField === "soil" && speechSynthesis.speaking ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                <ReactMarkdown key={aiText}>
                  {aiText?.trim() ? aiText : "ยังไม่มีข้อมูลคำแนะนำจากระบบ AI"}
                </ReactMarkdown>
              </div>
            </div>

            {/* ✅ คำอธิบายค่าปุ๋ย NPK */}
            <div className="mt-4 p-4 rounded-lg bg-muted/20 border border-border/50">
              <div className="flex items-center gap-2 mb-2 text-secondary font-semibold">
                <FlaskConical className="h-5 w-5" />
                คำอธิบายค่าปุ๋ย NPK
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() =>
                    toggleSpeak(
                      normalizeAIMessage(sensorData.npk_explanation),
                      "npk"
                    )
                  }
                  className="ml-2"
                >
                  {speakingField === "npk" && speechSynthesis.speaking ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </Button>
              </div>

              <div className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
                <ReactMarkdown>
                  {sensorData.npk_explanation ||
                    "ยังไม่มีข้อมูลคำอธิบายจากระบบ AI"}
                </ReactMarkdown>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Auto Message */}
        {sensorData.auto_message && (
          <Card className="glass-card shadow-glow">
            <CardHeader>
              <CardTitle className="text-2xl flex items-center gap-2">
                <MessageSquare className="h-6 w-6 text-primary" />
                ข้อความอัตโนมัติ
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-lg p-4 bg-muted/30 rounded-lg border border-border/50">
                {sensorData.auto_message}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
