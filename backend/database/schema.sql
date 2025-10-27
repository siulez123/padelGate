-- PadelGate Database Schema
-- Sistema de Reservas e Controle de Acesso para Court de Padel

-- Criar extensões necessárias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Tabela de usuários
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('admin', 'player')),
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    last_login TIMESTAMP WITH TIME ZONE,
    is_active BOOLEAN DEFAULT TRUE
);

-- Tabela de courts
CREATE TABLE courts (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    device_id INTEGER REFERENCES devices(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de dispositivos (ESP32)
CREATE TABLE devices (
    id SERIAL PRIMARY KEY,
    court_id INTEGER REFERENCES courts(id),
    name VARCHAR(100) NOT NULL,
    api_key_hash VARCHAR(255) NOT NULL,
    last_seen TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'error')),
    firmware_version VARCHAR(50),
    ip_address INET,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Adicionar foreign key de volta para courts.device_id
ALTER TABLE courts ADD CONSTRAINT fk_courts_device 
    FOREIGN KEY (device_id) REFERENCES devices(id);

-- Tabela de reservas
CREATE TABLE reservations (
    id SERIAL PRIMARY KEY,
    court_id INTEGER NOT NULL REFERENCES courts(id),
    user_id INTEGER NOT NULL REFERENCES users(id),
    start_ts TIMESTAMP WITH TIME ZONE NOT NULL,
    end_ts TIMESTAMP WITH TIME ZONE NOT NULL,
    pin_hash VARCHAR(255) NOT NULL,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'completed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    
    -- Constraints de negócio
    CONSTRAINT valid_time_range CHECK (end_ts > start_ts),
    CONSTRAINT future_reservation CHECK (start_ts > NOW())
);

-- Tabela de logs de acesso
CREATE TABLE access_logs (
    id SERIAL PRIMARY KEY,
    court_id INTEGER NOT NULL REFERENCES courts(id),
    reservation_id INTEGER REFERENCES reservations(id),
    device_id INTEGER NOT NULL REFERENCES devices(id),
    event VARCHAR(50) NOT NULL CHECK (event IN ('PIN_VALIDATED', 'ACCESS_GRANTED', 'ACCESS_DENIED', 'DOOR_OPENED', 'DOOR_CLOSED', 'PIN_INVALID', 'RESERVATION_EXPIRED')),
    pin_attempted VARCHAR(6),
    ip_address INET,
    user_agent TEXT,
    additional_data JSONB,
    ts TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabela de tentativas de login (para rate limiting)
CREATE TABLE login_attempts (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    ip_address INET NOT NULL,
    success BOOLEAN NOT NULL,
    attempted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_reservations_court_id ON reservations(court_id);
CREATE INDEX idx_reservations_user_id ON reservations(user_id);
CREATE INDEX idx_reservations_start_ts ON reservations(start_ts);
CREATE INDEX idx_reservations_end_ts ON reservations(end_ts);
CREATE INDEX idx_reservations_status ON reservations(status);
CREATE INDEX idx_reservations_pin_hash ON reservations(pin_hash);
CREATE INDEX idx_access_logs_court_id ON access_logs(court_id);
CREATE INDEX idx_access_logs_reservation_id ON access_logs(reservation_id);
CREATE INDEX idx_access_logs_device_id ON access_logs(device_id);
CREATE INDEX idx_access_logs_ts ON access_logs(ts);
CREATE INDEX idx_access_logs_event ON access_logs(event);
CREATE INDEX idx_devices_court_id ON devices(court_id);
CREATE INDEX idx_devices_status ON devices(status);
CREATE INDEX idx_login_attempts_email ON login_attempts(email);
CREATE INDEX idx_login_attempts_ip ON login_attempts(ip_address);
CREATE INDEX idx_login_attempts_attempted_at ON login_attempts(attempted_at);

-- Função para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_courts_updated_at BEFORE UPDATE ON courts
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_devices_updated_at BEFORE UPDATE ON devices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_reservations_updated_at BEFORE UPDATE ON reservations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Função para gerar PIN único de 6 dígitos
CREATE OR REPLACE FUNCTION generate_unique_pin()
RETURNS VARCHAR(6) AS $$
DECLARE
    new_pin VARCHAR(6);
    pin_exists BOOLEAN;
BEGIN
    LOOP
        -- Gerar PIN de 6 dígitos
        new_pin := LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
        
        -- Verificar se já existe
        SELECT EXISTS(
            SELECT 1 FROM reservations 
            WHERE pin_hash = crypt(new_pin, pin_hash)
        ) INTO pin_exists;
        
        -- Se não existe, retornar
        IF NOT pin_exists THEN
            RETURN new_pin;
        END IF;
    END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Função para verificar conflitos de reserva
CREATE OR REPLACE FUNCTION check_reservation_conflict(
    p_court_id INTEGER,
    p_start_ts TIMESTAMP WITH TIME ZONE,
    p_end_ts TIMESTAMP WITH TIME ZONE,
    p_exclude_id INTEGER DEFAULT NULL
)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS(
        SELECT 1 FROM reservations
        WHERE court_id = p_court_id
        AND status = 'active'
        AND id != COALESCE(p_exclude_id, -1)
        AND (
            (start_ts <= p_start_ts AND end_ts > p_start_ts) OR
            (start_ts < p_end_ts AND end_ts >= p_end_ts) OR
            (start_ts >= p_start_ts AND end_ts <= p_end_ts)
        )
    );
END;
$$ LANGUAGE plpgsql;

-- Trigger para verificar conflitos de reserva
CREATE OR REPLACE FUNCTION validate_reservation_timing()
RETURNS TRIGGER AS $$
BEGIN
    -- Verificar se há conflitos
    IF check_reservation_conflict(NEW.court_id, NEW.start_ts, NEW.end_ts, NEW.id) THEN
        RAISE EXCEPTION 'Conflito de horário: já existe uma reserva ativa neste período';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_reservation_timing_trigger
    BEFORE INSERT OR UPDATE ON reservations
    FOR EACH ROW EXECUTE FUNCTION validate_reservation_timing();

-- View para reservas com informações do usuário e court
CREATE VIEW reservation_details AS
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
JOIN users u ON r.user_id = u.id;

-- View para logs de acesso com detalhes
CREATE VIEW access_log_details AS
SELECT 
    al.id,
    al.court_id,
    c.name as court_name,
    al.reservation_id,
    r.user_id,
    u.name as user_name,
    al.device_id,
    d.name as device_name,
    al.event,
    al.pin_attempted,
    al.ip_address,
    al.additional_data,
    al.ts
FROM access_logs al
LEFT JOIN courts c ON al.court_id = c.id
LEFT JOIN reservations r ON al.reservation_id = r.id
LEFT JOIN users u ON r.user_id = u.id
LEFT JOIN devices d ON al.device_id = d.id;

-- Comentários nas tabelas
COMMENT ON TABLE users IS 'Usuários do sistema (admin e players)';
COMMENT ON TABLE courts IS 'Courts de padel disponíveis';
COMMENT ON TABLE devices IS 'Dispositivos ESP32 para controle de acesso';
COMMENT ON TABLE reservations IS 'Reservas de courts com PIN único';
COMMENT ON TABLE access_logs IS 'Logs de tentativas de acesso e eventos';
COMMENT ON TABLE login_attempts IS 'Tentativas de login para controle de rate limiting';

-- Comentários nas colunas importantes
COMMENT ON COLUMN users.role IS 'Role do usuário: admin ou player';
COMMENT ON COLUMN reservations.pin_hash IS 'Hash do PIN de 6 dígitos para acesso';
COMMENT ON COLUMN reservations.status IS 'Status da reserva: active, cancelled, completed';
COMMENT ON COLUMN access_logs.event IS 'Tipo de evento: PIN_VALIDATED, ACCESS_GRANTED, etc.';
COMMENT ON COLUMN devices.status IS 'Status do dispositivo: online, offline, error';
