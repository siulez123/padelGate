const express = require('express');
const moment = require('moment-timezone');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const config = require('../config');

const router = express.Router();

// Todas as rotas de admin requerem autenticação e permissão de admin
router.use(authenticateToken);
router.use(requireAdmin);

// POST /api/admin/unlock-now - desbloqueio manual (admin)
router.post('/unlock-now', async (req, res) => {
  try {
    const { device_id, duration_minutes = 30, reason } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent') || 'Unknown';

    if (!device_id) {
      return res.status(400).json({ error: 'ID do dispositivo é obrigatório' });
    }

    // Verificar se o dispositivo existe
    const deviceResult = await req.db.query(`
      SELECT d.*, c.name as court_name 
      FROM devices d
      LEFT JOIN courts c ON d.court_id = c.id
      WHERE d.id = $1
    `, [device_id]);

    if (deviceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dispositivo não encontrado' });
    }

    const device = deviceResult.rows[0];
    const unlockUntil = moment.tz(config.timezone).add(duration_minutes, 'minutes').toDate();

    // Log do desbloqueio manual
    await req.db.query(`
      INSERT INTO access_logs (court_id, device_id, event, ip_address, user_agent, additional_data) 
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [
      device.court_id,
      device_id,
      'MANUAL_UNLOCK',
      clientIp,
      userAgent,
      JSON.stringify({
        admin_user: req.user.name,
        admin_email: req.user.email,
        duration_minutes,
        reason: reason || 'Desbloqueio manual pelo administrador',
        unlock_until: unlockUntil
      })
    ]);

    res.json({
      message: 'Desbloqueio manual ativado',
      device: {
        id: device.id,
        name: device.name,
        court_name: device.court_name
      },
      unlock_until: unlockUntil,
      duration_minutes,
      admin: {
        name: req.user.name,
        email: req.user.email
      }
    });

  } catch (error) {
    console.error('Erro no desbloqueio manual:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/admin/dashboard - dashboard administrativo
router.get('/dashboard', async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const daysInt = parseInt(days);

    // Estatísticas gerais
    const statsResult = await req.db.query(`
      SELECT 
        (SELECT COUNT(*) FROM users WHERE is_active = true) as total_users,
        (SELECT COUNT(*) FROM courts WHERE is_active = true) as total_courts,
        (SELECT COUNT(*) FROM devices WHERE status = 'online') as online_devices,
        (SELECT COUNT(*) FROM reservations WHERE status = 'active' AND start_ts > NOW()) as active_reservations,
        (SELECT COUNT(*) FROM reservations WHERE status = 'active' AND start_ts BETWEEN NOW() AND NOW() + INTERVAL '1 day') as reservations_today,
        (SELECT COUNT(*) FROM access_logs WHERE ts > NOW() - INTERVAL '${daysInt} days') as total_access_logs
    `);

    // Reservas recentes
    const recentReservationsResult = await req.db.query(`
      SELECT 
        r.id,
        r.court_id,
        c.name as court_name,
        u.name as user_name,
        u.email as user_email,
        r.start_ts,
        r.end_ts,
        r.status,
        r.created_at
      FROM reservations r
      JOIN courts c ON r.court_id = c.id
      JOIN users u ON r.user_id = u.id
      ORDER BY r.created_at DESC
      LIMIT 10
    `);

    // Logs de acesso recentes
    const recentLogsResult = await req.db.query(`
      SELECT 
        al.id,
        al.court_id,
        c.name as court_name,
        al.event,
        al.pin_attempted,
        al.ip_address,
        al.ts,
        al.additional_data
      FROM access_logs al
      LEFT JOIN courts c ON al.court_id = c.id
      ORDER BY al.ts DESC
      LIMIT 20
    `);

    // Estatísticas de acesso por dia (últimos 7 dias)
    const dailyStatsResult = await req.db.query(`
      SELECT 
        DATE(al.ts) as date,
        COUNT(*) as total_attempts,
        COUNT(CASE WHEN al.event = 'ACCESS_GRANTED' THEN 1 END) as successful_accesses,
        COUNT(CASE WHEN al.event = 'PIN_INVALID' THEN 1 END) as failed_attempts
      FROM access_logs al
      WHERE al.ts > NOW() - INTERVAL '${daysInt} days'
      GROUP BY DATE(al.ts)
      ORDER BY date DESC
    `);

    // Status dos dispositivos
    const devicesResult = await req.db.query(`
      SELECT 
        d.id,
        d.name,
        d.status,
        d.last_seen,
        d.firmware_version,
        d.ip_address,
        c.name as court_name
      FROM devices d
      LEFT JOIN courts c ON d.court_id = c.id
      ORDER BY d.last_seen DESC
    `);

    res.json({
      stats: statsResult.rows[0],
      recent_reservations: recentReservationsResult.rows,
      recent_logs: recentLogsResult.rows,
      daily_stats: dailyStatsResult.rows,
      devices: devicesResult.rows,
      generated_at: moment.tz(config.timezone).toISOString()
    });

  } catch (error) {
    console.error('Erro no dashboard:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/admin/users - listar usuários
router.get('/users', async (req, res) => {
  try {
    const { role, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT 
        id,
        name,
        email,
        role,
        created_at,
        last_login,
        is_active
      FROM users
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (role) {
      paramCount++;
      query += ` AND role = $${paramCount}`;
      params.push(role);
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await req.db.query(query, params);

    res.json({ 
      users: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });

  } catch (error) {
    console.error('Erro ao listar usuários:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// PUT /api/admin/users/:id/toggle-status - ativar/desativar usuário
router.put('/users/:id/toggle-status', async (req, res) => {
  try {
    const userId = req.params.id;

    // Verificar se o usuário existe
    const userResult = await req.db.query(`
      SELECT id, name, email, is_active FROM users WHERE id = $1
    `, [userId]);

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    const user = userResult.rows[0];

    // Não permitir desativar a si mesmo
    if (parseInt(userId) === req.user.id) {
      return res.status(400).json({ error: 'Não é possível desativar sua própria conta' });
    }

    // Alternar status
    const newStatus = !user.is_active;
    
    await req.db.query(`
      UPDATE users 
      SET is_active = $1, updated_at = NOW() 
      WHERE id = $2
    `, [newStatus, userId]);

    res.json({
      message: `Usuário ${newStatus ? 'ativado' : 'desativado'} com sucesso`,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        is_active: newStatus
      }
    });

  } catch (error) {
    console.error('Erro ao alterar status do usuário:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/admin/logs - logs de acesso com filtros
router.get('/logs', async (req, res) => {
  try {
    const { 
      court_id, 
      device_id, 
      event, 
      start_date, 
      end_date, 
      limit = 100, 
      offset = 0 
    } = req.query;

    let query = `
      SELECT 
        al.id,
        al.court_id,
        c.name as court_name,
        al.device_id,
        d.name as device_name,
        al.reservation_id,
        al.event,
        al.pin_attempted,
        al.ip_address,
        al.ts,
        al.additional_data
      FROM access_logs al
      LEFT JOIN courts c ON al.court_id = c.id
      LEFT JOIN devices d ON al.device_id = d.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (court_id) {
      paramCount++;
      query += ` AND al.court_id = $${paramCount}`;
      params.push(court_id);
    }

    if (device_id) {
      paramCount++;
      query += ` AND al.device_id = $${paramCount}`;
      params.push(device_id);
    }

    if (event) {
      paramCount++;
      query += ` AND al.event = $${paramCount}`;
      params.push(event);
    }

    if (start_date) {
      paramCount++;
      query += ` AND al.ts >= $${paramCount}`;
      params.push(start_date);
    }

    if (end_date) {
      paramCount++;
      query += ` AND al.ts <= $${paramCount}`;
      params.push(end_date);
    }

    query += ` ORDER BY al.ts DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await req.db.query(query, params);

    res.json({ 
      logs: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });

  } catch (error) {
    console.error('Erro ao listar logs:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
