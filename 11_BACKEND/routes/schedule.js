const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/authMiddleware');

router.use('/schedule', authenticateToken, (req,res,next) => { res.set('Cache-Control','no-store'); next(); });

const validId = value => /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 2147483647;
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
const kinds = ['session','oneshot','roleplay','other'];
const owner = `c.dm_user_id = $1 AND EXISTS (
  SELECT 1 FROM campaign_members dm WHERE dm.campaign_id = c.id
  AND dm.user_id = $1 AND dm.role = 'dm' AND dm.status = 'active'
)`;
const membership = `EXISTS (
  SELECT 1 FROM campaign_members cm WHERE cm.campaign_id = c.id
  AND cm.user_id = $1 AND cm.status = 'active'
)`;
function eventInput(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const { kind, starts_at, ends_at } = body;
  if (!title || title.length > 120 || description.length > 4000 || !kinds.includes(kind)
      || !validDate(starts_at) || !validDate(ends_at) || Date.parse(ends_at) <= Date.parse(starts_at)) return null;
  return [title, description, kind, starts_at, ends_at];
}
function fail(res, err) {
  console.error('Campaign schedule error:', err);
  return res.status(500).json({error:'Unable to access the campaign schedule.'});
}

// Shared schedule: only active members of non-ended campaigns.
// Query by ISO UTC interval, or upcoming=1 for the next 100 sessions.
router.get('/schedule', async (req,res) => {
  const { from, to, upcoming } = req.query;
  const isUpcoming = upcoming === '1';
  if (!isUpcoming && (!validDate(from) || !validDate(to) ||
      Date.parse(to) <= Date.parse(from) || Date.parse(to)-Date.parse(from)>370*86400000)) {
    return res.status(400).json({error:'Provide a valid date range of up to 370 days.'});
  }
  try {
    const result = await pool.query(`
      SELECT s.*, c.campaign_name, u.username AS dm,
        CASE WHEN ${owner} THEN 'dm' ELSE 'player' END AS role,
        (${owner}) AS can_manage,
        (SELECT response FROM hs_session_rsvps r WHERE r.session_id=s.id AND r.user_id=$1) AS my_rsvp,
        (SELECT count(*)::int FROM hs_session_rsvps r WHERE r.session_id=s.id AND r.response='going'
          AND EXISTS (SELECT 1 FROM campaign_members m WHERE m.campaign_id=c.id AND m.user_id=r.user_id AND m.status='active')) AS going,
        (SELECT count(*)::int FROM hs_session_rsvps r WHERE r.session_id=s.id AND r.response='maybe'
          AND EXISTS (SELECT 1 FROM campaign_members m WHERE m.campaign_id=c.id AND m.user_id=r.user_id AND m.status='active')) AS maybe,
        (SELECT count(*)::int FROM hs_session_rsvps r WHERE r.session_id=s.id AND r.response='declined'
          AND EXISTS (SELECT 1 FROM campaign_members m WHERE m.campaign_id=c.id AND m.user_id=r.user_id AND m.status='active')) AS declined,
        (SELECT count(DISTINCT m.user_id)::int FROM campaign_members m WHERE m.campaign_id=c.id AND m.status='active') AS members
      FROM hs_campaign_sessions s JOIN campaigns c ON c.id=s.campaign_id
      JOIN users u ON u.id=c.dm_user_id
      WHERE c.status <> 'inactive' AND ${membership}
      AND ${isUpcoming ? "s.status='scheduled' AND s.starts_at >= now()" : 's.starts_at >= $2::timestamptz AND s.starts_at < $3::timestamptz'}
      ORDER BY s.starts_at, s.id ${isUpcoming ? 'LIMIT 100' : ''}
    `,isUpcoming ? [req.user.id] : [req.user.id,from,to]);
    res.json({events:result.rows});
  } catch(err) { fail(res,err); }
});

router.post('/schedule', async (req,res) => {
  const input = eventInput(req.body);
  if (!input || !validId(req.body.campaign_id)) return res.status(400).json({error:'Invalid campaign, title, date or duration.'});
  if (Date.parse(input[3]) <= Date.now()) return res.status(400).json({error:'Choose a future start time.'});
  try {
    const result = await pool.query(`
      INSERT INTO hs_campaign_sessions (campaign_id,created_by,title,description,kind,starts_at,ends_at)
      SELECT c.id,$1,$3,$4,$5,$6::timestamptz,$7::timestamptz
      FROM campaigns c WHERE c.id=$2 AND c.status <> 'inactive' AND ${owner}
      RETURNING *
    `,[req.user.id,req.body.campaign_id,...input]);
    if (!result.rowCount) return res.status(403).json({error:'Only the campaign DM can schedule a session.'});
    res.status(201).json({event:result.rows[0]});
  } catch(err) { fail(res,err); }
});

router.patch('/schedule/:id', async (req,res) => {
  const input = eventInput(req.body);
  if (!validId(req.params.id) || !input) return res.status(400).json({error:'Invalid session details.'});
  if(Date.parse(input[3]) <= Date.now()) return res.status(400).json({error:'Choose a future start time.'});
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const result = await client.query(`
      SELECT s.id, s.starts_at, s.ends_at FROM hs_campaign_sessions s
      JOIN campaigns c ON c.id=s.campaign_id
      WHERE s.id=$2 AND s.status='scheduled' AND s.starts_at>now()
        AND c.status <> 'inactive' AND ${owner} FOR UPDATE OF s
    `,[req.user.id,req.params.id]);
    if (!result.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Session unavailable or you are not its DM.'});
    }
    const old = result.rows[0];
    const changedTime = +new Date(old.starts_at) !== Date.parse(input[3]) || +new Date(old.ends_at) !== Date.parse(input[4]);
    const updated = await client.query(`
      UPDATE hs_campaign_sessions SET title=$2,description=$3,kind=$4,
      starts_at=$5,ends_at=$6,updated_at=now() WHERE id=$1 RETURNING *
    `,[req.params.id,...input]);
    // A new time requires a fresh RSVP; text-only edits preserve responses.
    if(changedTime) await client.query('DELETE FROM hs_session_rsvps WHERE session_id=$1',[req.params.id]);
    await client.query('COMMIT');
    res.json({event:updated.rows[0]});
  } catch(err) {
    if(client) await client.query('ROLLBACK').catch(()=>{});
    fail(res,err);
  } finally { if(client) client.release(); }
});

router.patch('/schedule/:id/cancel', async (req,res) => {
  if (!validId(req.params.id)) return res.status(400).json({error:'Invalid session ID.'});
  try {
    const result = await pool.query(`
      UPDATE hs_campaign_sessions s SET status='cancelled',updated_at=now()
      FROM campaigns c WHERE s.campaign_id=c.id AND s.id=$2
        AND s.status='scheduled' AND s.starts_at>now() AND c.status <> 'inactive' AND ${owner}
      RETURNING s.*
    `,[req.user.id,req.params.id]);
    if (!result.rowCount) return res.status(404).json({error:'Session unavailable or you are not its DM.'});
    res.json({event:result.rows[0]});
  } catch(err) { fail(res,err); }
});

router.put('/schedule/:id/rsvp', async (req,res) => {
  const response = req.body?.response;
  if (!validId(req.params.id) || !['going','maybe','declined'].includes(response)) return res.status(400).json({error:'Invalid response.'});
  let client;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    const check = await client.query(`
      SELECT s.id FROM hs_campaign_sessions s JOIN campaigns c ON c.id=s.campaign_id
      WHERE s.id=$2 AND s.status='scheduled' AND s.starts_at>now()
        AND c.status <> 'inactive' AND ${membership} FOR UPDATE OF s
    `,[req.user.id,req.params.id]);
    if(!check.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({error:'Session is unavailable.'});
    }
    await client.query(`
      INSERT INTO hs_session_rsvps(session_id,user_id,response) VALUES($2,$1,$3)
      ON CONFLICT(session_id,user_id) DO UPDATE SET response=EXCLUDED.response,updated_at=now()
    `,[req.user.id,req.params.id,response]);
    await client.query('COMMIT');
    res.json({response});
  } catch(err) {
    if(client) await client.query('ROLLBACK').catch(()=>{});
    fail(res,err);
  } finally { if(client) client.release(); }
});

module.exports = router;
