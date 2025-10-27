const express = require('express');
const bcrypt = require('bcrypt');
const moment = require('moment-timezone');
const { authenticateDevice } = require('../middleware/auth');
const { validatePinAccess, validateHeartbeat } = require('../middleware/validation');
const config = require('../config');

const router = express.Router();

// POST /api/device/access/validate - validar PIN para acesso
router.post('/access/validate', validatePinAccess, async (req, res) => {
  try {
    const { pin, device_id } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent') || 'Unknown';

    // Buscar dispositivo
    const deviceResult = await req.db.query(`
      SELECT d.*, c.name as court_name 
      FROM devices d
      LEFT JOIN courts c ON d.court_id = c.id
      WHERE d.id = $1
    `, [device_id]);

    if (deviceResult.rows.length === 0) {
      // Log de tentativa com dispositivo inválido
      await req.db.query(`
        INSERT INTO access_logs (court_id, device_id, event, pin_attempted, ip_address, user_agent) 
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [null, device_id, 'PIN_INVALID', pin, clientIp, userAgent]);

      return res.status(400).json({ 
        decision: 'DENY', 
        reason: 'Dispositivo não encontrado' 
      });
    }

    const device = deviceResult.rows[0];
    const courtId = device.court_id;

    // Buscar reserva ativa com PIN válido
    const reservationResult = await req.db.query(`
      SELECT r.*, u.name as user_name 
      FROM reservations r
      JOIN users u ON r.user_id = u.id
      WHERE r.court_id = $1 
      AND r.status = 'active'
      AND r.pin_hash = crypt($2, r.pin_hash)
    `, [courtId, pin]);

    if (reservationResult.rows.length === 0) {
      // Log de PIN inválido
      await req.db.query(`
        INSERT INTO access_logs (court_id, device_id, event, pin_attempted, ip_address, user_agent) 
        VALUES ($1, $2, $3, $4, $5, $6)
      `, [courtId, device_id, 'PIN_INVALID', pin, clientIp, userAgent]);

      return res.json({ 
        decision: 'DENY', 
        reason: 'PIN inválido ou reserva não encontrada' 
      });
    }

    const reservation = reservationResult.rows[0];
    const now = moment.tz(config.timezone);

    // Verificar se está dentro do período válido
    const validStart = moment.tz(reservation.start_ts, config.timezone)
      .subtract(config.pin.validMinutesBefore, 'minutes');
    const validEnd = moment.tz(reservation.end_ts, config.timezone)
      .add(config.pin.validMinutesAfter, 'minutes');

    if (now.isBefore(validStart) || now.isAfter(validEnd)) {
      // Log de acesso fora do horário
      await req.db.query(`
        INSERT INTO access_logs (court_id, device_id, reservation_id, event, pin_attempted, ip_address, user_agent, additional_data) 
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [
        courtId, 
        device_id, 
        reservation.id, 
        'RESERVATION_EXPIRED', 
        pin, 
        clientIp, 
        userAgent,
        JSON.stringify({
          reservation_start: reservation.start_ts,
          reservation_end: reservation.end_ts,
          current_time: now.toISOString(),
          valid_start: validStart.toISOString(),
          valid_end: validEnd.toISOString()
        })
      ]);

      return res.json({ 
        decision: 'DENY', 
        reason: 'PIN fora do período válido',
        valid_start: validStart.toISOString(),
        valid_end: validEnd.toISOString()
      });
    }

    // Calcular tempo de desbloqueio
    const unlockUntil = validEnd.toDate();

    // Log de acesso concedido
    await req.db.query(`
      INSERT INTO access_logs (court_id, device_id, reservation_id, event, pin_attempted, ip_address, user_agent, additional_data) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      courtId, 
      device_id, 
      reservation.id, 
      'ACCESS_GRANTED', 
      pin, 
      clientIp, 
      userAgent,
      JSON.stringify({
        user_name: reservation.user_name,
        reservation_start: reservation.start_ts,
        reservation_end: reservation.end_ts,
        unlock_until: unlockUntil
      })
    ]);

    res.json({
      decision: 'ALLOW',
      unlock_until: unlockUntil,
      reservation: {
        id: reservation.id,
        user_name: reservation.user_name,
        start_ts: reservation.start_ts,
        end_ts: reservation.end_ts
      }
    });

  } catch (error) {
    console.error('Erro na validação de PIN:', error);
    res.status(500).json({ 
      decision: 'DENY', 
      reason: 'Erro interno do servidor' 
    });
  }
});

// POST /api/device/heartbeat - heartbeat do ESP32
router.post('/heartbeat', validateHeartbeat, async (req, res) => {
  try {
    const { device_id, status = 'online', firmware_version, ip_address } = req.body;
    const clientIp = req.ip || req.connection.remoteAddress;

    // Atualizar status do dispositivo
    const result = await req.db.query(`
      UPDATE devices 
      SET 
        last_seen = NOW(),
        status = $1,
        firmware_version = COALESCE($2, firmware_version),
        ip_address = COALESCE($3, ip_address),
        updated_at = NOW()
      WHERE id = $4
      RETURNING id, name, court_id, status, last_seen
    `, [status, firmware_version, clientIp, device_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Dispositivo não encontrado' });
    }

    const device = result.rows[0];

    // Log do heartbeat
    await req.db.query(`
      INSERT INTO access_logs (court_id, device_id, event, ip_address, additional_data) 
      VALUES ($1, $2, $3, $4, $5)
    `, [
      device.court_id,
      device_id,
      'HEARTBEAT',
      clientIp,
      JSON.stringify({
        status,
        firmware_version,
        ip_address: clientIp,
        last_seen: device.last_seen
      })
    ]);

    res.json({
      message: 'Heartbeat recebido',
      device: {
        id: device.id,
        name: device.name,
        status: device.status,
        last_seen: device.last_seen
      },
      server_time: moment.tz(config.timezone).toISOString()
    });

  } catch (error) {
    console.error('Erro no heartbeat:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// POST /api/device/door-event - evento de porta (aberta/fechada)
router.post('/door-event', authenticateDevice, async (req, res) => {
  try {
    const { event_type, additional_data } = req.body;
    const device = req.device;
    const clientIp = req.ip || req.connection.remoteAddress;

    if (!['DOOR_OPENED', 'DOOR_CLOSED'].includes(event_type)) {
      return res.status(400).json({ error: 'Tipo de evento inválido' });
    }

    // Log do evento da porta
    await req.db.query(`
      INSERT INTO access_logs (court_id, device_id, event, ip_address, additional_data) 
      VALUES ($1, $2, $3, $4, $5)
    `, [
      device.court_id,
      device.id,
      event_type,
      clientIp,
      JSON.stringify(additional_data || {})
    ]);

    res.json({
      message: 'Evento da porta registrado',
      event: event_type,
      timestamp: moment.tz(config.timezone).toISOString()
    });

  } catch (error) {
    console.error('Erro no evento da porta:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// GET /api/device/status - status do dispositivo
router.get('/status/:device_id', authenticateDevice, async (req, res) => {
  try {
    const deviceId = req.params.device_id;
    const device = req.device;

    // Buscar informações do dispositivo
    const deviceResult = await req.db.query(`
      SELECT 
        d.*,
        c.name as court_name,
        COUNT(al.id) as total_access_attempts,
        COUNT(CASE WHEN al.event = 'ACCESS_GRANTED' THEN 1 END) as successful_accesses,
        COUNT(CASE WHEN al.event = 'PIN_INVALID' THEN 1 END) as failed_attempts
      FROM devices d
      LEFT JOIN courts c ON d.court_id = c.id
      LEFT JOIN access_logs al ON d.id = al.device_id AND al.ts > NOW() - INTERVAL '24 hours'
      WHERE d.id = $1
      GROUP BY d.id, c.name
    `, [deviceId]);

    if (deviceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Dispositivo não encontrado' });
    }

    const deviceInfo = deviceResult.rows[0];

    res.json({
      device: {
        id: deviceInfo.id,
        name: deviceInfo.name,
        court_name: deviceInfo.court_name,
        status: deviceInfo.status,
        last_seen: deviceInfo.last_seen,
        firmware_version: deviceInfo.firmware_version,
        ip_address: deviceInfo.ip_address,
        created_at: deviceInfo.created_at
      },
      stats_24h: {
        total_access_attempts: parseInt(deviceInfo.total_access_attempts),
        successful_accesses: parseInt(deviceInfo.successful_accesses),
        failed_attempts: parseInt(deviceInfo.failed_attempts)
      },
      server_time: moment.tz(config.timezone).toISOString()
    });

  } catch (error) {
    console.error('Erro ao obter status do dispositivo:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

module.exports = router;
