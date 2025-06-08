import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Save a message
router.post('/send', async (req, res) => {
  const { conversationId, sender, content } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO messages (conversation_id, sender, content) VALUES ($1, $2, $3) RETURNING *',
      [conversationId, sender, content]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save message' });
  }
});

// Get all messages for a conversation
router.get('/:conversationId', async (req, res) => {
  const { conversationId } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM messages WHERE conversation_id = $1 ORDER BY timestamp ASC',
      [conversationId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

export default router;
