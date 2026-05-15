const router = require("express").Router();
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");

const demoUsers = new Map();

const signToken = (userId) =>
  jwt.sign(
    { userId },
    process.env.JWT_SECRET || "dev_secret",
    { expiresIn: "7d" }
  );

const isMongoConnected = () => mongoose.connection.readyState === 1;

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 */
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "All fields required" });
    }

    if (!isMongoConnected()) {
      if (demoUsers.has(email)) {
        return res.status(400).json({ error: "Email already registered" });
      }

      const user = {
        _id: Date.now().toString(),
        name,
        email,
        plan: "free",
      };

      demoUsers.set(email, {
        ...user,
        password,
      });

      return res.status(201).json({
        token: signToken(user._id),
        user,
        demoMode: true,
      });
    }

    const exists = await User.findOne({ email });

    if (exists) {
      return res.status(400).json({ error: "Email already registered" });
    }

    const user = await User.create({ name, email, password });

    res.status(201).json({
      token: signToken(user._id),
      user,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login user
 *     tags: [Auth]
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    if (!isMongoConnected()) {
      const user = demoUsers.get(email);

      if (!user || user.password !== password) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const safeUser = {
        _id: user._id,
        name: user.name,
        email: user.email,
        plan: "free",
      };

      return res.json({
        token: signToken(user._id),
        user: safeUser,
        demoMode: true,
      });
    }

    const user = await User.findOne({ email });

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    res.json({
      token: signToken(user._id),
      user,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;