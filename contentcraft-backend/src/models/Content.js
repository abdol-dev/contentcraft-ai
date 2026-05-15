const mongoose = require('mongoose');

const contentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['blog', 'youtube', 'instagram'], required: true },
  topic: { type: String, required: true },
  tone: { type: String, required: true },
  length: { type: String, required: true },
  result: { type: String, required: true },
  tokensUsed: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

contentSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Content', contentSchema);
