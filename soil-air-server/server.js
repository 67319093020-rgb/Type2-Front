import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./src/db/connect.js";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// ----------------------------------------------------
// 🔄 Auto-load all routes in src/routes/
// ----------------------------------------------------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const routesDir = path.join(__dirname, "src", "routes");

for (const file of fs.readdirSync(routesDir)) {
  if (file.endsWith(".js")) {
    const routeModule = await import(`./src/routes/${file}`);
    const route = routeModule.default;
    if (typeof route === "function") {
      const routeName = file.replace(/Routes\.js$/, "").toLowerCase();
      app.use(`/api/${routeName}`, route);
      console.log(`✅ Loaded route: /api/${routeName}`);
    } else {
      console.warn(`⚠️ Skipped ${file}: not a valid router`);
    }
  }
}

// ----------------------------------------------------
// ✅ Start Server
// ----------------------------------------------------
connectDB().then(() => {
  app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
});
