const fs = require('node:fs');
const path = require('node:path');
const {Pool} = require('pg');
require('dotenv').config({path:path.join(__dirname,'../.env')});
const pool = new Pool({user:process.env.DB_USER,password:process.env.DB_PASSWORD,host:process.env.DB_HOST,port:process.env.DB_PORT,database:process.env.DB_NAME});
(async()=>{
  let client;
  try {
    client=await pool.connect();
    await client.query(fs.readFileSync(path.join(__dirname,'002_campaign_creation.sql'),'utf8'));
    console.log('Campaign creation migration complete.');
  } catch(e) {
    if(client) await client.query('ROLLBACK').catch(()=>{});
    console.error('Campaign creation migration failed:',e.message);
    process.exitCode=1;
  } finally { if(client)client.release();await pool.end(); }
})();
