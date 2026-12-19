const express = require('express');
const router = express.Router();
const pool = require('../db'); 
const authenticateToken = require('../middleware/authMiddleware'); 

router.use(require('./campaign-create'));
router.use(require('./schedule'));
router.use(require('./tavern-activity'));

// POST /api/campaigns/join
router.post('/join', authenticateToken, async (req, res) => {
  const { campaign_code } = req.body;
  const userId = req.user.id;

  if (!campaign_code) {
    return res.status(400).json({ error: 'Campaign code is required.' });
  }

  try {
    const campaignResult = await pool.query(
  `SELECT id, campaign_name, dm_user_id
   FROM campaigns
   WHERE campaign_code = $1
     AND status != 'inactive'`,
  [campaign_code.trim().toUpperCase()]
);

    if (campaignResult.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid campaign code.' });
    }

    const campaign = campaignResult.rows[0];

    if (campaign.dm_user_id === userId) {
      return res.status(409).json({ error: 'You are the DM of this campaign.' });
    }

    const existing = await pool.query(
      'SELECT id FROM campaign_members WHERE campaign_id = $1 AND user_id = $2',
      [campaign.id, userId]
    );

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'You are already a member of this campaign.' });
    }

    await pool.query(
      `INSERT INTO campaign_members (campaign_id, user_id, role, status)
       VALUES ($1, $2, 'player', 'active')`,
      [campaign.id, userId]
    );

    res.status(201).json({
      message: 'Successfully joined campaign.',
      campaign: { id: campaign.id, name: campaign.campaign_name }
    });
  } catch (err) {
    console.error('Error joining campaign:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/campaigns/my - list campaigns the user belongs to
router.get('/my', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await pool.query(
      `SELECT
    c.id,
    c.campaign_name,
    CASE
      WHEN cm.role = 'dm' AND c.dm_user_id = $1
      THEN c.campaign_code
      ELSE NULL
    END AS campaign_code,
    cm.role,
    cm.status
 FROM campaigns c
 JOIN campaign_members cm ON cm.campaign_id = c.id
 WHERE cm.user_id = $1 AND c.status != 'inactive'`,
      [userId]
    );

    res.json({ campaigns: result.rows });
  } catch (err) {
    console.error('Error fetching campaigns:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/campaigns/my-vtts
router.get('/my-vtts', authenticateToken, async (req, res) => {
  const userId = req.user.id;

  try {
    const result = await pool.query(
      `SELECT 
        c.id,
        c.campaign_name AS name,
        c.status,
        c.max_players,
        c.image_url,
        cm.role,
        u.username AS dm,
        (SELECT COUNT(*) FROM campaign_members WHERE campaign_id = c.id AND status = 'active') AS players_current
       FROM campaigns c
       JOIN campaign_members cm ON cm.campaign_id = c.id
       JOIN users u ON u.id = c.dm_user_id
       WHERE cm.user_id = $1 
       AND cm.status = 'active' 
       AND c.status != 'inactive'`,
      [userId]
    );

    const vtts = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      dm: row.dm,
      nextSession: null, // TODO: wire up once the session/calendar system exists
      playersCurrent: parseInt(row.players_current, 10),
      playersMax: row.max_players,
      status: row.status,
      sessionType: row.role === 'dm' ? 'dm' : 'player',
      image: row.image_url || ""
    }));

    res.json({ vtts });
  } catch (err) {
    console.error('Error fetching VTTs:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// DELETE /api/campaigns/:id/leave
router.delete('/:id/leave', authenticateToken, async (req, res) => {
  const campaignId = req.params.id;
  const userId = req.user.id;

  try {
    const result = await pool.query(
      `DELETE FROM campaign_members 
       WHERE campaign_id = $1 AND user_id = $2 AND role != 'dm'`,
      [campaignId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Membership not found, or DMs cannot leave their own campaign.' });
    }

    res.json({ message: 'Left campaign successfully.' });
  } catch (err) {
    console.error('Error leaving campaign:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/campaigns/:id/vtt-state
router.get('/:id/vtt-state', authenticateToken, async (req, res) => {
  const campaignId = req.params.id;
  const userId = req.user.id;

  try {
    const memberCheck = await pool.query(
  `SELECT role
   FROM campaign_members
   WHERE campaign_id = $1
     AND user_id = $2
     AND status = 'active'`,
  [campaignId, userId]
);

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this campaign.' });
    }

    const result = await pool.query(
      'SELECT vtt_state FROM campaigns WHERE id = $1',
      [campaignId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Campaign not found.' });
    }

    res.json({
  role: memberCheck.rows[0].role,
  vtt_state: result.rows[0].vtt_state || null
});
  } catch (err) {
    console.error('Error loading VTT state:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// PUT /api/campaigns/:id/vtt-state
router.put('/:id/vtt-state', authenticateToken, async (req, res) => {
  const campaignId = req.params.id;
  const userId = req.user.id;
  const { vtt_state } = req.body;

  if (!vtt_state) {
    return res.status(400).json({ error: 'vtt_state is required.' });
  }

  try {
    const memberCheck = await pool.query(
      `SELECT id FROM campaign_members WHERE campaign_id = $1 AND user_id = $2 AND status = 'active'`,
      [campaignId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this campaign.' });
    }

    await pool.query(
      'UPDATE campaigns SET vtt_state = $1 WHERE id = $2',
      [JSON.stringify(vtt_state), campaignId]
    );

    res.json({ message: 'VTT state saved.' });
  } catch (err) {
    console.error('Error saving VTT state:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// GET /api/campaigns/:id/my-characters
router.get('/:id/my-characters', authenticateToken, async (req, res) => {
  const campaignId = req.params.id;
  const userId = req.user.id;

  try {
    const memberCheck = await pool.query(
      `SELECT role FROM campaign_members 
       WHERE campaign_id = $1 AND user_id = $2 AND status = 'active'`,
      [campaignId, userId]
    );
    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Not a member of this campaign.' });
    }

    const result = await pool.query(
      `SELECT id, character_name, player_name, edition, sheet_data
       FROM characters
       WHERE user_id = $1 AND is_deleted = false
       ORDER BY character_name ASC`,
      [userId]
    );

    const characters = result.rows.map(row => {
      const s = row.sheet_data || {};
      return {
        id:               row.id,
        character_name:   row.character_name  || "Unnamed Character",
        player_name:      row.player_name     || s["player-name"] || "",
        edition:          row.edition         || "",
        race:             s.raceSelect        || "Unknown",
        class:            s.classSelect       || "Unknown",
        level:            parseInt(s.levelSelect               || 1,  10),
        hp_current:       parseInt(s.hitPointsTotal            || 10, 10),
        hp_max:           parseInt(s.hitPointsTotal            || 10, 10),
        ac:               parseInt(s.acTotal                   || 10, 10),
        bab:              parseInt(s.baseAttackBonusTotal       || 0,  10),
        fort_total:       parseInt(s.savingThrowFortitudeTotal  || 0,  10),
        ref_total:        parseInt(s.savingThrowReflexTotal     || 0,  10),
        will_total:       parseInt(s.savingThrowWillTotal       || 0,  10),
        initiative_total: parseInt(s.initiativeTotal            || 0,  10),
        str: parseInt(s.strengthTotal     || 10, 10),
        dex: parseInt(s.dexterityTotal    || 10, 10),
        con: parseInt(s.constitutionTotal || 10, 10),
        int: parseInt(s.intelligenceTotal || 10, 10),
        wis: parseInt(s.wisdomTotal       || 10, 10),
        cha: parseInt(s.charismaTotal     || 10, 10),
        color: s.color || "#7b5ea7",
      };
    });

    res.json({ characters });
  } catch (err) {
    console.error('Error fetching characters for VTT:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

router.patch('/:id/end', authenticateToken, async (req, res) => {
  const campaignId = req.params.id;
  const userId = req.user.id;

  if (!/^[1-9]\d{0,9}$/.test(campaignId) ||
      Number(campaignId) > 2147483647) {
    return res.status(400).json({
      error: 'Invalid campaign ID.'
    });
  }

  try {
    const result = await pool.query(
      `UPDATE campaigns
       SET status = 'inactive'
       WHERE id = $1
         AND dm_user_id = $2
         AND status != 'inactive'
       RETURNING id, campaign_name`,
      [campaignId, userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        error: 'Campaign not found, already ended, or you are not its DM.'
      });
    }

    res.json({
      message: 'Campaign ended successfully.',
      campaign: result.rows[0]
    });

  } catch (err) {
    console.error('Error ending campaign:', err);

    res.status(500).json({
      error: 'Failed to end campaign.'
    });
  }
});

module.exports = router;
