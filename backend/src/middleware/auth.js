const jwt = require('jsonwebtoken');
const config = require('../config');

// Middleware para verificar JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({ error: 'Token de acesso necessário' });
  }

  jwt.verify(token, config.jwt.secret, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Token inválido ou expirado' });
    }
    req.user = user;
    next();
  });
};

// Middleware para verificar se é admin
const requireAdmin = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Acesso negado. Apenas administradores.' });
  }
  next();
};

// Middleware para verificar se é admin ou o próprio usuário
const requireAdminOrOwner = (req, res, next) => {
  const userId = parseInt(req.params.userId || req.body.userId || req.user.id);
  
  if (req.user.role === 'admin' || req.user.id === userId) {
    next();
  } else {
    return res.status(403).json({ error: 'Acesso negado' });
  }
};

// Middleware para autenticação de dispositivo
const authenticateDevice = async (req, res, next) => {
  const deviceId = req.headers['x-device-id'];
  const apiKey = req.headers['x-api-key'];
  const timestamp = req.headers['x-timestamp'];
  const signature = req.headers['x-signature'];

  if (!deviceId || !apiKey || !timestamp || !signature) {
    return res.status(401).json({ error: 'Headers de autenticação de dispositivo necessários' });
  }

  try {
    // Buscar dispositivo pelo ID
    const deviceResult = await req.db.query(
      'SELECT * FROM devices WHERE id = $1',
      [deviceId]
    );

    if (deviceResult.rows.length === 0) {
      return res.status(401).json({ error: 'Dispositivo não encontrado' });
    }

    const device = deviceResult.rows[0];

    // Verificar API key usando bcrypt
    const apiKeyValid = await bcrypt.compare(apiKey, device.api_key_hash);
    if (!apiKeyValid) {
      return res.status(401).json({ error: 'API key inválida' });
    }

    // Verificar timestamp (não deve ser muito antigo)
    const requestTime = new Date(parseInt(timestamp));
    const now = new Date();
    const timeDiff = Math.abs(now - requestTime) / 1000; // diferença em segundos

    if (timeDiff > 300) { // 5 minutos de tolerância
      return res.status(401).json({ error: 'Timestamp muito antigo' });
    }

    // Verificar HMAC signature
    const crypto = require('crypto');
    const expectedSignature = crypto
      .createHmac('sha256', apiKey)
      .update(`${deviceId}${timestamp}`)
      .digest('hex');

    if (signature !== expectedSignature) {
      return res.status(401).json({ error: 'Assinatura inválida' });
    }

    req.device = device;
    next();
  } catch (error) {
    console.error('Erro na autenticação do dispositivo:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

module.exports = {
  authenticateToken,
  requireAdmin,
  requireAdminOrOwner,
  authenticateDevice
};
