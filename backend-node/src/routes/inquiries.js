const express = require('express');
const { query } = require('../db/database');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Auto-detect country from phone code
function detectCountry(phone) {
  if (!phone) return 'India';
  const cleaned = phone.replace(/[^\d+]/g, '');
  let code = cleaned.startsWith('00') ? '+' + cleaned.slice(2) : (cleaned.startsWith('+') ? cleaned : '+' + cleaned);
  if (code.startsWith('+91')) return 'India';
  if (code.startsWith('+971')) return 'UAE';
  if (code.startsWith('+966')) return 'Saudi Arabia';
  if (code.startsWith('+974')) return 'Qatar';
  if (code.startsWith('+965')) return 'Kuwait';
  if (code.startsWith('+968')) return 'Oman';
  if (code.startsWith('+973')) return 'Bahrain';
  if (code.startsWith('+44')) return 'United Kingdom';
  if (code.startsWith('+33')) return 'France';
  if (code.startsWith('+31')) return 'Netherlands';
  if (code.startsWith('+49')) return 'Germany';
  if (code.startsWith('+39')) return 'Italy';
  if (code.startsWith('+34')) return 'Spain';
  if (code.startsWith('+61')) return 'Australia';
  if (code.startsWith('+65')) return 'Singapore';
  if (code.startsWith('+60')) return 'Malaysia';
  if (code.startsWith('+94')) return 'Sri Lanka';
  if (code.startsWith('+880')) return 'Bangladesh';
  if (code.startsWith('+977')) return 'Nepal';
  if (code.startsWith('+92')) return 'Pakistan';
  if (code.startsWith('+1')) return 'USA / Canada';
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return 'India';
  return 'International';
}

router.post('/', async (req, res) => {
  try {
    let { name, country='', whatsapp='', requirement='', productId=null, source='Website' } = req.body;
    if (!name && whatsapp) {
      name = `WhatsApp Buyer (${whatsapp.slice(-4)})`;
    }
    if (!name) return res.status(400).json({ error: 'name or phone required' });
    if (!country && whatsapp) {
      country = detectCountry(whatsapp);
    }
    if (requirement && requirement.toLowerCase().includes('gemora global')) {
      source = 'WhatsApp (Gemora Global Text)';
    }
    const r = await query(
      'INSERT INTO inquiries(name,country,whatsapp,requirement,"productId",status,source,"pipelineStage") VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id',
      [name,country,whatsapp,requirement,productId,'new',source,'New']
    );
    res.status(201).json({ id: r.rows[0].id, success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Bulk or single WhatsApp auto-sync endpoint (for WhatsApp Web 1-click sync)
router.post('/whatsapp', async (req, res) => {
  try {
    const rawItems = Array.isArray(req.body) 
      ? req.body 
      : (Array.isArray(req.body.leads) ? req.body.leads : [req.body]);

    // 1. Load existing WhatsApp leads once in a single query for fast O(1) lookup
    const existingRows = await query(
      `SELECT id, whatsapp, requirement FROM inquiries WHERE whatsapp IS NOT NULL AND whatsapp != '' ORDER BY id DESC`
    );
    const existingByDigits = new Map();
    const existingByLast10 = new Map();
    for (const row of existingRows.rows) {
      const d = (row.whatsapp || '').replace(/\D/g, '');
      if (!d) continue;
      if (!existingByDigits.has(d)) existingByDigits.set(d, row);
      if (d.length >= 10) {
        const l10 = d.slice(-10);
        if (!existingByLast10.has(l10)) existingByLast10.set(l10, row);
      }
    }

    const toInsert = [];
    const toUpdate = [];
    const seenInBatch = new Set();
    let existingCount = 0;

    for (const item of rawItems) {
      const rawPhone = String(item.whatsapp || item.phone || item.from || '');
      const cleanDigits = rawPhone.replace(/[^\d+]/g, '');
      const digitsOnly = cleanDigits.replace(/\D/g, '');
      if (!cleanDigits || digitsOnly.length < 8) continue;

      const phone = cleanDigits.startsWith('+')
        ? cleanDigits
        : (cleanDigits.startsWith('00') ? '+' + cleanDigits.slice(2) : '+' + cleanDigits);
      const last10 = digitsOnly.length >= 10 ? digitsOnly.slice(-10) : digitsOnly;

      if (seenInBatch.has(last10)) continue;
      seenInBatch.add(last10);

      const country = item.country || detectCountry(phone);
      const requirement = item.requirement || item.message || item.text || item.lastMessage || 'Incoming WhatsApp Lead';
      const name = item.name && String(item.name).trim()
        ? String(item.name).trim()
        : `WhatsApp Buyer (${phone.slice(-4)})`;
      const source = item.source || (String(requirement).toLowerCase().includes('gemora global')
        ? 'WhatsApp (Gemora Global Text)'
        : 'WhatsApp Incoming');

      const existing = existingByDigits.get(digitsOnly) || (digitsOnly.length >= 10 ? existingByLast10.get(last10) : null);

      if (existing) {
        existingCount++;
        if (requirement && requirement !== 'Incoming WhatsApp Lead' && requirement !== existing.requirement) {
          toUpdate.push({ id: existing.id, requirement, country });
        }
      } else {
        toInsert.push({ name, country, phone, requirement, source });
      }
    }

    // 2. Batch insert all new leads in chunks of 250 using PostgreSQL unnest
    const CHUNK_SIZE = 250;
    for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
      const chunk = toInsert.slice(i, i + CHUNK_SIZE);
      await query(
        `INSERT INTO inquiries(name, country, whatsapp, requirement, "productId", status, source, "pipelineStage")
         SELECT n, c, w, r, NULL::int, 'new', s, 'New'
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[]) AS t(n, c, w, r, s)`,
        [
          chunk.map((x) => x.name),
          chunk.map((x) => x.country),
          chunk.map((x) => x.phone),
          chunk.map((x) => x.requirement),
          chunk.map((x) => x.source),
        ]
      );
    }

    // 3. Batch update existing leads that received newer requirements
    for (let i = 0; i < toUpdate.length; i += CHUNK_SIZE) {
      const chunk = toUpdate.slice(i, i + CHUNK_SIZE);
      await query(
        `UPDATE inquiries AS inv
         SET requirement = u.req, country = u.cnt
         FROM unnest($1::int[], $2::text[], $3::text[]) AS u(id, req, cnt)
         WHERE inv.id = u.id`,
        [
          chunk.map((x) => x.id),
          chunk.map((x) => x.requirement),
          chunk.map((x) => x.country),
        ]
      );
    }

    // Auto-clean any previously duplicated rows by phone digits in database
    try {
      await query(`
        DELETE FROM inquiries a USING inquiries b
        WHERE a.id < b.id 
          AND length(regexp_replace(a.whatsapp, '\\D', '', 'g')) >= 8
          AND regexp_replace(a.whatsapp, '\\D', '', 'g') = regexp_replace(b.whatsapp, '\\D', '', 'g')
      `);
    } catch (cleanErr) {
      console.warn('Auto-dedupe cleanup warning:', cleanErr.message);
    }

    res.json({ success: true, addedCount: toInsert.length, existingCount, totalReceived: rawItems.length });
  } catch (e) {
    console.error('WhatsApp sync error:', e);
    res.status(500).json({ error: e.message });
  }
});

// Dedicated deduplication route for Admin cleanup
router.post('/dedupe', requireAdmin, async (req, res) => {
  try {
    const result = await query(`
      DELETE FROM inquiries a USING inquiries b
      WHERE a.id < b.id 
        AND length(regexp_replace(a.whatsapp, '\\D', '', 'g')) >= 8
        AND (
          regexp_replace(a.whatsapp, '\\D', '', 'g') = regexp_replace(b.whatsapp, '\\D', '', 'g')
          OR (length(regexp_replace(a.whatsapp, '\\D', '', 'g')) >= 10 AND length(regexp_replace(b.whatsapp, '\\D', '', 'g')) >= 10 AND RIGHT(regexp_replace(a.whatsapp, '\\D', '', 'g'), 10) = RIGHT(regexp_replace(b.whatsapp, '\\D', '', 'g'), 10))
        )
      RETURNING a.id
    `);
    res.json({ success: true, removedCount: result.rowCount || 0 });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Meta WhatsApp Cloud API Webhook Verification
router.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' || token === 'gemora_whatsapp_webhook_2026') {
    return res.status(200).send(challenge || 'OK');
  }
  res.status(200).send('Webhook active');
});

// Real-time Webhook Receiver for Meta WhatsApp Cloud API, Twilio, or n8n
router.post('/webhook', async (req, res) => {
  try {
    const body = req.body;
    // Check if Meta WhatsApp Cloud API payload
    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const messages = value?.messages;
    const contacts = value?.contacts;

    if (messages && messages.length > 0) {
      for (const msg of messages) {
        const fromNumber = msg.from; // e.g. "917976341419"
        const formattedPhone = fromNumber.startsWith('+') ? fromNumber : '+' + fromNumber;
        const contactInfo = contacts?.find(c => c.wa_id === fromNumber);
        const senderName = contactInfo?.profile?.name || `WhatsApp Buyer (${fromNumber.slice(-4)})`;
        const textBody = msg.text?.body || msg.button?.text || msg.interactive?.button_reply?.title || 'Incoming WhatsApp Message';
        const source = textBody.toLowerCase().includes('gemora global') ? 'WhatsApp (Gemora Global Text)' : 'WhatsApp Incoming';
        const country = detectCountry(formattedPhone);

        const existing = await query('SELECT id FROM inquiries WHERE whatsapp=$1 OR whatsapp=$2 LIMIT 1', [formattedPhone, fromNumber]);
        if (existing.rows.length === 0) {
          await query(
            'INSERT INTO inquiries(name,country,whatsapp,requirement,"productId",status,source,"pipelineStage") VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
            [senderName, country, formattedPhone, textBody, null, 'new', source, 'New']
          );
        } else {
          await query('UPDATE inquiries SET requirement=$1 WHERE id=$2', [textBody, existing.rows[0].id]);
        }
      }
    } else if (body.from || body.phone || body.whatsapp) {
      // Simple webhook payload (Twilio / Wasapi / n8n webhook)
      const phone = body.from || body.phone || body.whatsapp;
      const formattedPhone = String(phone).startsWith('+') ? String(phone) : '+' + String(phone);
      const text = body.body || body.text || body.message || 'Incoming WhatsApp Message';
      const senderName = body.name || `WhatsApp Buyer (${formattedPhone.slice(-4)})`;
      const country = body.country || detectCountry(formattedPhone);
      const source = text.toLowerCase().includes('gemora global') ? 'WhatsApp (Gemora Global Text)' : 'WhatsApp Incoming';

      const existing = await query('SELECT id FROM inquiries WHERE whatsapp=$1 LIMIT 1', [formattedPhone]);
      if (existing.rows.length === 0) {
        await query(
          'INSERT INTO inquiries(name,country,whatsapp,requirement,"productId",status,source,"pipelineStage") VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
          [senderName, country, formattedPhone, text, null, 'new', source, 'New']
        );
      }
    }

    res.status(200).json({ status: 'success' });
  } catch (e) {
    console.error('Webhook processing error:', e);
    res.status(200).json({ status: 'error', error: e.message });
  }
});

router.get('/', requireAdmin, async (req, res) => {
  try {
    const r = await query('SELECT * FROM inquiries ORDER BY "createdAt" DESC, id DESC');
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/stats', requireAdmin, async (req, res) => {
  try {
    const byCountry = await query('SELECT country, COUNT(*) as count FROM inquiries GROUP BY country ORDER BY count DESC');
    const bySource = await query('SELECT source, COUNT(*) as count FROM inquiries GROUP BY source ORDER BY count DESC');
    const byStage = await query('SELECT "pipelineStage" as stage, COUNT(*) as count FROM inquiries GROUP BY "pipelineStage" ORDER BY count DESC');
    res.json({
      byCountry: byCountry.rows,
      bySource: bySource.rows,
      byStage: byStage.rows
    });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/status', requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    await query('UPDATE inquiries SET status=$1 WHERE id=$2', [status, req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', requireAdmin, async (req, res) => {
  try {
    const { name, whatsapp, country, requirement, source, pipelineStage, qualified, assignedTo } = req.body;
    const updates = [];
    const params = [];
    if (name !== undefined) { params.push(name); updates.push(`name=$${params.length}`); }
    if (whatsapp !== undefined) { params.push(whatsapp); updates.push(`whatsapp=$${params.length}`); }
    if (country !== undefined) { params.push(country); updates.push(`country=$${params.length}`); }
    if (requirement !== undefined) { params.push(requirement); updates.push(`requirement=$${params.length}`); }
    if (source !== undefined) { params.push(source); updates.push(`source=$${params.length}`); }
    if (pipelineStage !== undefined) { params.push(pipelineStage); updates.push(`"pipelineStage"=$${params.length}`); }
    if (qualified !== undefined) { params.push(qualified); updates.push(`qualified=$${params.length}`); }
    if (assignedTo !== undefined) { params.push(assignedTo); updates.push(`"assignedTo"=$${params.length}`); }
    
    if (updates.length === 0) return res.json({ success: true, message: 'no fields to update' });
    
    params.push(req.params.id);
    await query(`UPDATE inquiries SET ${updates.join(', ')} WHERE id=$${params.length}`, params);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.patch('/:id/crm', requireAdmin, async (req, res) => {
  try {
    const { name, whatsapp, country, requirement, source, qualified, pipelineStage, assignedTo } = req.body;
    const updates = [];
    const params = [];
    if (name !== undefined) { params.push(name); updates.push(`name=$${params.length}`); }
    if (whatsapp !== undefined) { params.push(whatsapp); updates.push(`whatsapp=$${params.length}`); }
    if (country !== undefined) { params.push(country); updates.push(`country=$${params.length}`); }
    if (requirement !== undefined) { params.push(requirement); updates.push(`requirement=$${params.length}`); }
    if (source !== undefined) { params.push(source); updates.push(`source=$${params.length}`); }
    if (qualified !== undefined) { params.push(qualified); updates.push(`qualified=$${params.length}`); }
    if (pipelineStage !== undefined) { params.push(pipelineStage); updates.push(`"pipelineStage"=$${params.length}`); }
    if (assignedTo !== undefined) { params.push(assignedTo); updates.push(`"assignedTo"=$${params.length}`); }
    
    if (updates.length === 0) return res.json({ success: true, message: 'no fields to update' });
    
    params.push(req.params.id);
    await query(`UPDATE inquiries SET ${updates.join(', ')} WHERE id=$${params.length}`, params);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    await query('DELETE FROM inquiries WHERE id=$1', [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
