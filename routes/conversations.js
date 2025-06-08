import express from 'express';
import pool from '../db.js';

const router = express.Router();

// Create a new conversation
router.post('/new', async (req, res) => {
  const { userId, title } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO conversations (user_id, title) VALUES ($1, $2) RETURNING *',
      [userId, title || 'Untitled']
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

// Get all conversations for a user
router.get('/list/:userId', async (req, res) => {
  const { userId } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM conversations WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch conversations' });
  }
});

// Update conversation title
router.put('/title/:conversationId', async (req, res) => {
  const { conversationId } = req.params;
  const { title } = req.body;
  try {
    await pool.query(
      'UPDATE conversations SET title = $1 WHERE id = $2',
      [title, conversationId]
    );
    res.status(200).json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update title' });
  }
});


export default router;
