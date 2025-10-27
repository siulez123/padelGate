module.exports = {
  // Configurações do banco de dados
  database: {
    user: process.env.DB_USER || 'postgres',
    host: process.env.DB_HOST || 'localhost',
    database: process.env.DB_NAME || 'padelgate',
    password: process.env.DB_PASSWORD || 'password',
    port: process.env.DB_PORT || 5432,
  },

  // Configurações JWT
  jwt: {
    secret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h',
  },

  // Configurações de PIN
  pin: {
    length: 6,
    validMinutesBefore: 15,
    validMinutesAfter: 30,
  },

  // Configurações de dispositivo
  device: {
    heartbeatInterval: 30, // segundos
    maxMissedHeartbeats: 3,
  },

  // Timezone
  timezone: 'Europe/Gibraltar',

  // Configurações de segurança
  security: {
    bcryptRounds: 12,
    maxLoginAttempts: 5,
    lockoutDuration: 15, // minutos
  }
};
