const crypto = require('crypto');

function verifyToken(authHeader, secret) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  if (sig !== expectedSig) return null;
  try {
    const data = JSON.parse(Buffer.from(b64, 'base64url').toString());
    if (data.exp < Date.now()) return null;
    return data.role;
  } catch {
    return null;
  }
}

async function ghFetch(path, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${token}`,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, ok: res.ok, data: json };
}

module.exports = async (req, res) => {
  const jwtSecret = process.env.SESSION_SECRET || 'hayek-mc-secret-key-2026';
  const role = verifyToken(req.headers.authorization, jwtSecret);
  if (!role) return res.status(401).json({ error: 'غير مصرح بالدخول، سجل دخولك مجدداً' });

  const repo = process.env.GITHUB_REPO;
  const serverAddress = process.env.SERVER_ADDRESS || 'لم يتم ضبط عنوان Playit.gg بعد';

  if (!repo || !process.env.GITHUB_TOKEN) {
    return res.status(500).json({ error: 'يرجى ضبط GITHUB_TOKEN و GITHUB_REPO في إعدادات Vercel' });
  }

  try {
    const listRes = await ghFetch(`/repos/${repo}/codespaces`);
    const codespaces = listRes.data.codespaces || [];
    let cs = codespaces[0];

    if (req.method === 'GET') {
      const state = cs ? cs.state : 'NotCreated';
      return res.status(200).json({
        state,
        address: serverAddress,
        codespaceName: cs ? cs.name : null
      });
    }

    if (req.method === 'POST') {
      const { action, fileName, fileBase64 } = req.body || {};

      if (action === 'start') {
        if (!cs) {
          const createRes = await ghFetch(`/repos/${repo}/codespaces`, {
            method: 'POST',
            body: JSON.stringify({ ref: 'main', machine: 'basicLinux32gb' })
          });
          if (!createRes.ok) {
            return res.status(500).json({ error: 'فشل إنشاء السيرفر: ' + (createRes.data.message || '') });
          }
          return res.status(200).json({ ok: true, state: 'Starting', message: 'جاري تجهيز وتشغيل سيرفر سعدي الحايك لأول مرة (قد يستغرق دقيقتين)...' });
        }

        if (cs.state === 'Available') {
          return res.status(200).json({ ok: true, state: 'Available', message: 'السيرفر يعمل بالفعل!' });
        }

        const startRes = await ghFetch(`/user/codespaces/${cs.name}/start`, { method: 'POST' });
        if (!startRes.ok) {
          return res.status(500).json({ error: 'فشل تشغيل السيرفر: ' + (startRes.data.message || '') });
        }
        return res.status(200).json({ ok: true, state: 'Starting', message: 'تم إرسال أمر التشغيل، انتظر دقيقة حتى يجهز السيرفر...' });
      }

      if (role !== 'admin') {
        return res.status(403).json({ error: 'هذا الإجراء متاح للمسؤول (سعدي الحايك) فقط' });
      }

      if (action === 'stop') {
        if (!cs) return res.status(400).json({ error: 'لا يوجد سيرفر نشط لإيقافه' });
        const stopRes = await ghFetch(`/user/codespaces/${cs.name}/stop`, { method: 'POST' });
        if (!stopRes.ok) return res.status(500).json({ error: 'فشل إيقاف السيرفر' });
        return res.status(200).json({ ok: true, state: 'Shutdown', message: 'تم إرسال أمر إيقاف السيرفر لحفظ الساعات.' });
      }

      if (action === 'upload_mod') {
        if (!fileName || !fileBase64) return res.status(400).json({ error: 'ملف المود غير مكتمل' });
        const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
        const path = `/repos/${repo}/contents/mods/${safeName}`;

        const existing = await ghFetch(path);
        const body = {
          message: `Add mod ${safeName} via Sadi Al-Hayek Dashboard`,
          content: fileBase64
        };
        if (existing.ok && existing.data.sha) {
          body.sha = existing.data.sha;
        }

        const putRes = await ghFetch(path, {
          method: 'PUT',
          body: JSON.stringify(body)
        });
        if (!putRes.ok) {
          return res.status(500).json({ error: 'فشل رفع المود إلى GitHub: ' + (putRes.data.message || '') });
        }
        return res.status(200).json({ ok: true, message: `تم رفع المود (${safeName}) بنجاح! سيتم تفعيله عند التشغيل القادم.` });
      }

      if (action === 'list_mods') {
        const modsRes = await ghFetch(`/repos/${repo}/contents/mods`);
        const files = Array.isArray(modsRes.data)
          ? modsRes.data.filter(f => f.name !== '.gitkeep').map(f => ({ name: f.name, sha: f.sha, size: f.size }))
          : [];
        return res.status(200).json({ ok: true, mods: files });
      }

      if (action === 'delete_mod') {
        const { sha } = req.body || {};
        if (!fileName || !sha) return res.status(400).json({ error: 'بيانات الحذف ناقصة' });
        const delRes = await ghFetch(`/repos/${repo}/contents/mods/${fileName}`, {
          method: 'DELETE',
          body: JSON.stringify({ message: `Delete mod ${fileName}`, sha })
        });
        if (!delRes.ok) return res.status(500).json({ error: 'فشل حذف المود' });
        return res.status(200).json({ ok: true, message: `تم حذف المود (${fileName}).` });
      }
    }

    return res.status(400).json({ error: 'طلب غير معروف' });
  } catch (err) {
    return res.status(500).json({ error: 'خطأ في الاتصال: ' + err.message });
  }
};
