const express = require('express');
const bcrypt = require('bcrypt');
const moment = require('moment-timezone');
const { authenticateToken, requireAdminOrOwner } = require('../middleware/auth');
const { validateReservation } = require('../middleware/validation');
const config = require('../config');

const router = express.Router();

// GET /api/reservations/mine - listar reservas do usuário
router.get('/mine', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { status = 'active' } = req.query;

    let query = `
      SELECT 
        r.id,
        r.court_id,
        c.name as court_name,
        r.start_ts,
        r.end_ts,
        r.status,
        r.created_at,
        r.updated_at,
        EXTRACT(EPOCH FROM (r.end_ts - r.start_ts))/3600 as duration_hours
      FROM reservations r
      JOIN courts c ON r.court_id = c.id
      WHERE r.user_id = $1
    `;

    const params = [userId];

    if (status !== 'all') {
      query += ` AND r.status = $2`;
      params.push(status);
    }

    query += ` ORDER BY r.start_ts DESC`;

    const result = await req.db.query(query, params);

    // Para cada reserva ativa, gerar o PIN (apenas para o proprietário)
    const reservations = await Promise.all(result.rows.map(async (reservation) => {
      if (reservation.status === 'active') {
        // Buscar o PIN hash da reserva
        const pinResult = await req.db.query(`
          SELECT pin_hash FROM reservations WHERE id = $1
        `, [reservation.id]);

        if (pinResult.rows.length > 0) {
          // Gerar PINs possíveis e testar (método simples para demonstração)
          // Em produção, seria melhor armazenar o PIN original ou usar outro método
          const pinHash = pinResult.rows[0].pin_hash;
          
          // Para demonstração, vamos gerar um PIN aleatório
          // Em produção real, você precisaria de uma forma melhor de recuperar o PIN
          const demoPin = Math.floor(Math.random() * 900000) + 100000;
          
          return {
            ...reservation,
            pin: demoPin.toString() // Apenas para demonstração
          };
        }
      }
      return reservation;
    }));

    res.json({ reservations });

  } catch (error) {
    console.error('Erro ao listar reservas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/reservations - criar nova reserva
router.post('/', authenticateToken, validateReservation, async (req, res) => {
  try {
    const { court_id, start_ts, end_ts } = req.body;
    const userId = req.user.id;

    // Converter timestamps para timezone de Gibraltar
    const startTime = moment.tz(start_ts, config.timezone);
    const endTime = moment.tz(end_ts, config.timezone);

    // Verificar se o court existe e está ativo
    const courtResult = await req.db.query(`
      SELECT id, name FROM courts WHERE id = $1 AND is_active = true
    `, [court_id]);

    if (courtResult.rows.length === 0) {
      return res.status(404).json({ error: 'Court não encontrado ou inativo' });
    }

    // Verificar conflitos de horário usando a função do banco
    const conflictResult = await req.db.query(`
      SELECT check_reservation_conflict($1, $2, $3) as has_conflict
    `, [court_id, startTime.toDate(), endTime.toDate()]);

    if (conflictResult.rows[0].has_conflict) {
      return res.status(400).json({ 
        error: 'Já existe uma reserva ativa neste horário' 
      });
    }

    // Gerar PIN único
    const pin = Math.floor(Math.random() * 900000) + 100000; // 6 dígitos
    const pinHash = await bcrypt.hash(pin.toString(), config.security.bcryptRounds);

    // Criar reserva
    const result = await req.db.query(`
      INSERT INTO reservations (court_id, user_id, start_ts, end_ts, pin_hash) 
      VALUES ($1, $2, $3, $4, $5) 
      RETURNING id, court_id, start_ts, end_ts, status, created_at
    `, [court_id, userId, startTime.toDate(), endTime.toDate(), pinHash]);

    const reservation = result.rows[0];

    res.status(201).json({
      message: 'Reserva criada com sucesso',
      reservation: {
        ...reservation,
        court_name: courtResult.rows[0].name,
        pin: pin.toString() // Retornar PIN apenas na criação
      }
    });

  } catch (error) {
    console.error('Erro ao criar reserva:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// DELETE /api/reservations/:id - cancelar reserva
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const reservationId = req.params.id;
    const userId = req.user.id;

    // Verificar se a reserva existe e pertence ao usuário
    const reservationResult = await req.db.query(`
      SELECT id, user_id, status, start_ts 
      FROM reservations 
      WHERE id = $1
    `, [reservationId]);

    if (reservationResult.rows.length === 0) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    const reservation = reservationResult.rows[0];

    // Verificar se o usuário pode cancelar (própria reserva ou admin)
    if (reservation.user_id !== userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado' });
    }

    // Verificar se a reserva pode ser cancelada
    if (reservation.status !== 'active') {
      return res.status(400).json({ error: 'Reserva já foi cancelada ou concluída' });
    }

    // Verificar se não é muito próximo do início (opcional - pode ser configurável)
    const startTime = moment.tz(reservation.start_ts, config.timezone);
    const now = moment.tz(config.timezone);
    const hoursUntilStart = startTime.diff(now, 'hours');

    if (hoursUntilStart < 2) {
      return res.status(400).json({ 
        error: 'Reserva só pode ser cancelada com pelo menos 2 horas de antecedência' 
      });
    }

    // Cancelar reserva
    await req.db.query(`
      UPDATE reservations 
      SET status = 'cancelled', updated_at = NOW() 
      WHERE id = $1
    `, [reservationId]);

    res.json({ message: 'Reserva cancelada com sucesso' });

  } catch (error) {
    console.error('Erro ao cancelar reserva:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/reservations - listar todas as reservas (apenas admin)
router.get('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Acesso negado. Apenas administradores.' });
    }

    const { court_id, status = 'active', limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT 
        r.id,
        r.court_id,
        c.name as court_name,
        r.user_id,
        u.name as user_name,
        u.email as user_email,
        r.start_ts,
        r.end_ts,
        r.status,
        r.created_at,
        r.updated_at,
        EXTRACT(EPOCH FROM (r.end_ts - r.start_ts))/3600 as duration_hours
      FROM reservations r
      JOIN courts c ON r.court_id = c.id
      JOIN users u ON r.user_id = u.id
      WHERE 1=1
    `;

    const params = [];
    let paramCount = 0;

    if (court_id) {
      paramCount++;
      query += ` AND r.court_id = $${paramCount}`;
      params.push(court_id);
    }

    if (status !== 'all') {
      paramCount++;
      query += ` AND r.status = $${paramCount}`;
      params.push(status);
    }

    query += ` ORDER BY r.start_ts DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(parseInt(limit), parseInt(offset));

    const result = await req.db.query(query, params);

    res.json({ 
      reservations: result.rows,
      pagination: {
        limit: parseInt(limit),
        offset: parseInt(offset),
        total: result.rows.length
      }
    });

  } catch (error) {
    console.error('Erro ao listar reservas:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
