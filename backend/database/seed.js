const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'padelgate',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
});

async function seed() {
  try {
    console.log('🌱 Iniciando seed do banco de dados...');
    
    // Criar usuário admin padrão
    const adminPassword = await bcrypt.hash('admin123', 12);
    const adminResult = await pool.query(`
      INSERT INTO users (name, email, role, password_hash) 
      VALUES ($1, $2, $3, $4) 
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `, ['Administrador', 'admin@padelgate.com', 'admin', adminPassword]);
    
    console.log('👤 Usuário admin criado: admin@padelgate.com / admin123');
    
    // Criar usuário player de exemplo
    const playerPassword = await bcrypt.hash('player123', 12);
    const playerResult = await pool.query(`
      INSERT INTO users (name, email, role, password_hash) 
      VALUES ($1, $2, $3, $4) 
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `, ['João Silva', 'joao@padelgate.com', 'player', playerPassword]);
    
    console.log('👤 Usuário player criado: joao@padelgate.com / player123');
    
    // Criar court padrão
    const courtResult = await pool.query(`
      INSERT INTO courts (name) 
      VALUES ($1) 
      RETURNING id
    `, ['Court Principal']);
    
    const courtId = courtResult.rows[0].id;
    console.log('🏟️ Court criado: Court Principal');
    
    // Criar dispositivo ESP32 padrão
    const apiKey = crypto.randomBytes(32).toString('hex');
    const apiKeyHash = await bcrypt.hash(apiKey, 12);
    
    const deviceResult = await pool.query(`
      INSERT INTO devices (court_id, name, api_key_hash) 
      VALUES ($1, $2, $3) 
      RETURNING id
    `, [courtId, 'ESP32-Court-Principal', apiKeyHash]);
    
    const deviceId = deviceResult.rows[0].id;
    console.log('🔧 Dispositivo ESP32 criado');
    console.log(`🔑 API Key para ESP32: ${apiKey}`);
    
    // Atualizar court com device_id
    await pool.query(`
      UPDATE courts 
      SET device_id = $1 
      WHERE id = $2
    `, [deviceId, courtId]);
    
    // Criar algumas reservas de exemplo (se o admin foi criado)
    if (adminResult.rows.length > 0) {
      const adminId = adminResult.rows[0].id;
      
      // Reserva para hoje à tarde
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const startTime = new Date(tomorrow);
      startTime.setHours(14, 0, 0, 0); // 14:00
      
      const endTime = new Date(tomorrow);
      endTime.setHours(16, 0, 0, 0); // 16:00
      
      const pin = Math.floor(Math.random() * 900000) + 100000; // PIN de 6 dígitos
      const pinHash = await bcrypt.hash(pin.toString(), 12);
      
      await pool.query(`
        INSERT INTO reservations (court_id, user_id, start_ts, end_ts, pin_hash) 
        VALUES ($1, $2, $3, $4, $5)
      `, [courtId, adminId, startTime, endTime, pinHash]);
      
      console.log(`📅 Reserva de exemplo criada para amanhã 14:00-16:00`);
      console.log(`🔢 PIN da reserva: ${pin}`);
    }
    
    console.log('✅ Seed concluído com sucesso!');
    console.log('\n📋 Credenciais de acesso:');
    console.log('Admin: admin@padelgate.com / admin123');
    console.log('Player: joao@padelgate.com / player123');
    console.log(`\n🔑 API Key ESP32: ${apiKey}`);
    
  } catch (error) {
    console.error('❌ Erro no seed:', error.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Executar se chamado diretamente
if (require.main === module) {
  seed();
}

module.exports = { seed };
