const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/authMiddleware');

router.get('/tavern-activity', authenticateToken, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const result = await pool.query(`
      WITH permitted AS (
        SELECT c.id, c.campaign_name, c.dm_user_id
        FROM campaigns c
        WHERE c.status <> 'inactive' AND EXISTS (
          SELECT 1 FROM campaign_members m
          WHERE m.campaign_id = c.id AND m.user_id = $1 AND m.status = 'active'
        )
      ),
      activity AS (
        SELECT
          CASE WHEN c.dm_user_id = $1 THEN 'You' ELSE u.username END AS actor,
          CASE WHEN s.status = 'cancelled' THEN 'cancelled'
               WHEN s.updated_at > s.created_at THEN 'updated'
               ELSE 'scheduled' END AS action,
          s.title AS target,
          c.campaign_name,
          'session' AS type,
          s.updated_at AS happened_at,
          s.starts_at
        FROM hs_campaign_sessions s
        JOIN permitted c ON c.id = s.campaign_id
        JOIN users u ON u.id = c.dm_user_id
        UNION ALL
        SELECT
          CASE WHEN m.user_id = $1 THEN 'You' ELSE u.username END AS actor,
          'joined' AS action,
          c.campaign_name AS target,
          c.campaign_name,
          'party' AS type,
          m.joined_at::timestamptz AS happened_at,
          NULL::timestamptz AS starts_at
        FROM campaign_members m
        JOIN permitted c ON c.id = m.campaign_id
        JOIN users u ON u.id = m.user_id
        WHERE m.status = 'active' AND m.role = 'player'
      )
      SELECT * FROM activity
      ORDER BY happened_at DESC
      LIMIT 5
    `, [req.user.id]);
    res.json({activity: result.rows});
  } catch (err) {
    console.error('Tavern activity:', err);
    res.status(500).json({error:'Unable to load recent campaign activity.'});
  }
});

module.exports = router;
