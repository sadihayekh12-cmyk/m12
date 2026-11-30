const crypto = require('crypto');

function signToken(role, secret) {
  const payload = JSON.stringify({ role, exp: Date.now() + 24 * 60 * 60 * 1000 });
  const b64 = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(b64).digest('base64url');
  return `${b64}.${sig}`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { username, password } = req.body || {};
  const adminUser = process.env.ADMIN_USER || 'admin';
  const adminPass = process.env.ADMIN_PASS || 'admin1234';
  const playerUser = process.env.PLAYER_USER || '12345678';
  const playerPass = process.env.PLAYER_PASS || '12345678';
  const jwtSecret = process.env.SESSION_SECRET || 'hayek-mc-secret-key-2026';

  if (username === adminUser && password === adminPass) {
    return res.status(200).json({ ok: true, role: 'admin', token: signToken('admin', jwtSecret) });
  }
  if (username === playerUser && password === playerPass) {
    return res.status(200).json({ ok: true, role: 'player', token: signToken('player', jwtSecret) });
  }

  return res.status(401).json({ ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
};
