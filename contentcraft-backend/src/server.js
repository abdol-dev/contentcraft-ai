require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const swaggerUi = require("swagger-ui-express");

const authRoutes = require('./routes/auth');
const contentRoutes = require('./routes/content');
const historyRoutes = require('./routes/history');
const swaggerSpec = require("./swagger");
const cookieParser = require("cookie-parser");

const app = express();


app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 100 });
app.use('/api/', limiter);

const generateLimiter = rateLimit({ windowMs: 60 * 1000, max: 10 });
app.use('/api/content/generate', generateLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/content', contentRoutes);
app.use('/api/history', historyRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/contentcraft');
    console.log('✅ MongoDB connected');
  } catch (err) {
    console.warn('⚠️  MongoDB not available — running in demo mode (no persistence)');
  }
  app.listen(PORT, () => {
    console.log(`🚀 ContentCraft API running at http://localhost:${PORT}`);
    console.log(`   OpenAI: ${process.env.OPENAI_API_KEY ? '✅ Configured' : '⚠️  Not set (demo mode)'}`);
  });
};

startServer();
