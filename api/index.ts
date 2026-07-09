import express from "express";
import dotenv from "dotenv";
import apiRoutes from "../src/api/routes";

dotenv.config();

const app = express();
app.use(express.json());

// Mount the API routes
app.use("/api", apiRoutes);

// Export the Express API for Vercel
export default app;
