'use strict';
const express = require('express');
const { randomBytes } = require('node:crypto');
const pool = require('../db');
const authenticateToken = require('../middleware/authMiddleware');
const router = express.Router();

function clean(body) {
  const {name, settings, request_id} = body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 60)
    return {error: 'Enter a campaign name (1–60 characters).'};
  if (!settings || typeof settings !== 'object' || Array.isArray(settings))
    return {error: 'Campaign settings are required.'};
  if (typeof request_id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request_id))
    return {error: 'Invalid creation request ID.'};
  const {system, pMin, pMax, level} = settings;
  if (!['dnd5e','dnd35','pf2e','pf1e','call','sw','custom'].includes(system))
    return {error: 'Select a game system.'};
  if (![pMin,pMax].every(n => Number.isInteger(n) && n>=1 && n<=10) || pMin>pMax)
    return {error: 'Choose a valid player range (1–10).'};
  if (!Number.isInteger(level) || level<1 || level>20)
    return {error: 'Starting level must be 1–20.'};
  const profile = JSON.stringify({...settings, name:name.trim()});
  if (Buffer.byteLength(profile,'utf8') > 60000)
    return {error: 'Campaign settings are too large.'};
  return {name:name.trim(), profile, maxPlayers:pMax+1, requestId:request_id.toLowerCase()};
}

// 8 characters, 40 random bits, no visually ambiguous characters.
function makeCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(randomBytes(8), b => alphabet[b & 31]).join('');
}
const result = row => ({campaign:{id:row.id,name:row.campaign_name,campaign_code:row.campaign_code}});

router.post('/create', authenticateToken, async (req,res) => {
  const input = clean(req.body);
  if(input.error) return res.status(400).json(input);
  const uid = req.user.id; // never trust a submitted DM ID or role
  let client;
  try {
    client=await pool.connect();
    await client.query('BEGIN');
    // Retry safely if the same request was delivered twice or the code collides.
    for(let attempt=0;attempt<8;attempt++) {
      const existing=await client.query(
        'SELECT id,campaign_name,campaign_code FROM campaigns WHERE dm_user_id=$1 AND hs_creation_request_id=$2',
        [uid,input.requestId]);
      if(existing.rows.length) {
        await client.query('COMMIT');
        return res.status(200).json(result(existing.rows[0]));
      }
      const inserted=await client.query(
        `INSERT INTO campaigns (campaign_name,campaign_code,dm_user_id,max_players,status,hs_campaign_settings,hs_creation_request_id)
         VALUES ($1,$2,$3,$4,'active',$5::jsonb,$6)
         ON CONFLICT DO NOTHING
         RETURNING id,campaign_name,campaign_code`,
        [input.name,makeCode(),uid,input.maxPlayers,input.profile,input.requestId]);
      if(!inserted.rows.length) continue;
      const c=inserted.rows[0];
      await client.query(
        "INSERT INTO campaign_members (campaign_id,user_id,role,status) VALUES ($1,$2,'dm','active')",
        [c.id,uid]);
      await client.query('COMMIT');
      return res.status(201).json(result(c));
    }
    await client.query('ROLLBACK');
    return res.status(409).json({error:'Could not reserve a campaign code. Try again.'});
  } catch(e) {
    if(client) await client.query('ROLLBACK').catch(()=>{});
    console.error('Campaign creation failed:',e.code||e.name,e.message);
    if(['42703','42P01'].includes(e.code))
      return res.status(503).json({error:'Campaign creation is not configured yet. Contact the administrator.'});
    return res.status(500).json({error:'Unable to save campaign. Your draft is still available.'});
  } finally {if(client)client.release();}
});
module.exports=router;
