const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const moment = require('moment-timezone');
const { validateLogin } = require('../middleware/validation');
const config = require('../config');

const router = express.Router();

// POST /api/auth/login
router.post('/login', validateLogin, async (req, res) => {
  try {
    const { email, password } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Verificar tentativas de login recentes
    const recentAttempts = await req.db.query(`
      SELECT COUNT(*) as count 
      FROM login_attempts 
      WHERE email = $1 
      AND ip_address = $2 
      AND attempted_at > NOW() - INTERVAL '15 minutes'
      AND success = false
    `, [email, clientIp]);

    if (parseInt(recentAttempts.rows[0].count) >= 5) {
      return res.status(429).json({ 
        error: 'Muitas tentativas de login. Tente novamente em 15 minutos.' 
      });
    }

    // Buscar usuário
    const userResult = await req.db.query(`
      SELECT id, name, email, role, password_hash, is_active 
      FROM users 
      WHERE email = $1
    `, [email]);

    if (userResult.rows.length === 0) {
      // Registrar tentativa falhada
      await req.db.query(`
        INSERT INTO login_attempts (email, ip_address, success) 
        VALUES ($1, $2, $3)
      `, [email, clientIp, false]);

      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const user = userResult.rows[0];

    // Verificar se usuário está ativo
    if (!user.is_active) {
      return res.status(401).json({ error: 'Conta desativada' });
    }

    // Verificar senha
    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      // Registrar tentativa falhada
      await req.db.query(`
        INSERT INTO login_attempts (email, ip_address, success) 
        VALUES ($1, $2, $3)
      `, [email, clientIp, false]);

      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    // Atualizar último login
    await req.db.query(`
      UPDATE users 
      SET last_login = NOW() 
      WHERE id = $1
    `, [user.id]);

    // Registrar tentativa bem-sucedida
    await req.db.query(`
      INSERT INTO login_attempts (email, ip_address, success) 
      VALUES ($1, $2, $3)
    `, [email, clientIp, true]);

    // Gerar JWT
    const token = jwt.sign(
      { 
        id: user.id, 
        email: user.email, 
        role: user.role,
        name: user.name
      },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );

    res.json({
      message: 'Login realizado com sucesso',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    console.error('Erro no login:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/auth/register (apenas para desenvolvimento - remover em produção)
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role = 'player' } = req.body;

    // Validações básicas
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Senha deve ter pelo menos 6 caracteres' });
    }

    if (!['admin', 'player'].includes(role)) {
      return res.status(400).json({ error: 'Role deve ser admin ou player' });
    }

    // Verificar se email já existe
    const existingUser = await req.db.query(`
      SELECT id FROM users WHERE email = $1
    `, [email]);

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'Email já cadastrado' });
    }

    // Hash da senha
    const passwordHash = await bcrypt.hash(password, config.security.bcryptRounds);

    // Criar usuário
    const result = await req.db.query(`
      INSERT INTO users (name, email, role, password_hash) 
      VALUES ($1, $2, $3, $4) 
      RETURNING id, name, email, role, created_at
    `, [name, email, role, passwordHash]);

    const user = result.rows[0];

    res.status(201).json({
      message: 'Usuário criado com sucesso',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        created_at: user.created_at
      }
    });

  } catch (error) {
    console.error('Erro no registro:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/auth/me - obter dados do usuário atual
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return res.status(401).json({ error: 'Token de acesso necessário' });
    }

    const decoded = jwt.verify(token, config.jwt.secret);
    
    const userResult = await req.db.query(`
      SELECT id, name, email, role, created_at, last_login 
      FROM users 
      WHERE id = $1 AND is_active = true
    `, [decoded.id]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    res.json({ user: userResult.rows[0] });

  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }
    
    console.error('Erro ao obter dados do usuário:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
