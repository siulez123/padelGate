# Guia de Instalação e Configuração - PadelGate

## Visão Geral

O PadelGate é um sistema completo de reservas e controle de acesso para courts de padel, composto por:

- **Backend**: API Node.js com Express, PostgreSQL e autenticação JWT
- **Frontend**: Aplicação React para gestão de reservas
- **Firmware**: Código ESP32 para controle físico do acesso
- **Hardware**: ESP32, keypad, relay e fechadura magnética

## Pré-requisitos

### Software
- Node.js 16+ e npm
- PostgreSQL 12+
- Git
- PlatformIO (para firmware ESP32)

### Hardware
- ESP32 DevKitC
- Keypad 4x4
- Relay 12V/10A
- Fechadura magnética 12V
- Sensor de porta (reed switch)
- Fonte 12V + conversor 5V
- Protoboard e cabos

## Instalação do Backend

### 1. Configurar PostgreSQL

```bash
# Instalar PostgreSQL (Ubuntu/Debian)
sudo apt update
sudo apt install postgresql postgresql-contrib

# Criar usuário e banco
sudo -u postgres psql
CREATE USER padelgate WITH PASSWORD 'sua_senha_aqui';
CREATE DATABASE padelgate OWNER padelgate;
GRANT ALL PRIVILEGES ON DATABASE padelgate TO padelgate;
\q
```

### 2. Configurar Backend

```bash
# Navegar para o diretório do backend
cd backend

# Instalar dependências
npm install

# Copiar arquivo de configuração
cp env.example .env

# Editar configurações
nano .env
```

### 3. Configurar Variáveis de Ambiente

Edite o arquivo `.env`:

```env
# Banco de Dados
DB_HOST=localhost
DB_PORT=5432
DB_NAME=padelgate
DB_USER=padelgate
DB_PASSWORD=sua_senha_aqui

# JWT
JWT_SECRET=seu_jwt_secret_super_seguro_aqui
JWT_EXPIRES_IN=24h

# Servidor
PORT=3000
NODE_ENV=production
FRONTEND_URL=https://seu-dominio.com

# Segurança
BCRYPT_ROUNDS=12
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_DURATION=15

# PIN
PIN_LENGTH=6
PIN_VALID_MINUTES_BEFORE=15
PIN_VALID_MINUTES_AFTER=30

# Dispositivo
DEVICE_HEARTBEAT_INTERVAL=30
DEVICE_MAX_MISSED_HEARTBEATS=3

# Timezone
TIMEZONE=Europe/Gibraltar
```

### 4. Executar Migrações

```bash
# Criar schema do banco
npm run migrate

# Popular com dados iniciais
npm run seed
```

### 5. Iniciar Servidor

```bash
# Desenvolvimento
npm run dev

# Produção
npm start
```

## Instalação do Frontend

### 1. Configurar Frontend

```bash
# Navegar para o diretório do frontend
cd frontend

# Instalar dependências
npm install
```

### 2. Configurar Proxy

O arquivo `package.json` já está configurado com proxy para o backend:

```json
{
  "proxy": "http://localhost:3000"
}
```

### 3. Iniciar Aplicação

```bash
# Desenvolvimento
npm start

# Build para produção
npm run build
```

## Configuração do Hardware

### 1. Esquema de Conexões

```
ESP32 DevKitC:
├── GPIO 2  → Relay (fechadura)
├── GPIO 4  → Sensor de porta (reed switch)
├── GPIO 5  → LED de status
├── GPIO 18 → Buzzer
├── GPIO 19 → Keypad Row 1
├── GPIO 21 → Keypad Row 2
├── GPIO 22 → Keypad Row 3
├── GPIO 23 → Keypad Row 4
├── GPIO 32 → Keypad Col 1
├── GPIO 33 → Keypad Col 2
├── GPIO 25 → Keypad Col 3
└── GPIO 26 → Keypad Col 4
```

### 2. Alimentação

- **ESP32**: 5V via USB ou conversor
- **Relay**: 12V da fonte principal
- **Fechadura**: 12V da fonte principal
- **Keypad**: 5V do ESP32

### 3. Montagem

1. Conectar ESP32 ao keypad conforme esquema
2. Conectar relay ao GPIO 2 do ESP32
3. Conectar fonte 12V ao relay e fechadura
4. Instalar sensor de porta na moldura
5. Conectar sensor ao GPIO 4 do ESP32

## Configuração do Firmware

### 1. Instalar PlatformIO

```bash
# Via pip
pip install platformio

# Ou via VS Code extension
# Instalar "PlatformIO IDE"
```

### 2. Configurar Firmware

```bash
# Navegar para o diretório do firmware
cd firmware

# Editar configurações no main.cpp
nano src/main.cpp
```

### 3. Configurar Credenciais

Edite as seguintes variáveis no `main.cpp`:

```cpp
// WiFi
const char* ssid = "SEU_WIFI_SSID";
const char* password = "SUA_SENHA_WIFI";

// Servidor
const char* serverUrl = "https://seu-servidor.com";
const char* deviceId = "1"; // ID do dispositivo no banco
const char* apiKey = "SUA_API_KEY_AQUI"; // API key do dispositivo
```

### 4. Compilar e Upload

```bash
# Compilar
pio run

# Upload para ESP32
pio run --target upload

# Monitor serial
pio device monitor
```

## Configuração de Produção

### 1. HTTPS (Recomendado)

Para produção, configure HTTPS no servidor:

```bash
# Usar nginx como proxy reverso
sudo apt install nginx

# Configurar SSL com Let's Encrypt
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d seu-dominio.com
```

### 2. Configuração Nginx

```nginx
server {
    listen 80;
    server_name seu-dominio.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl;
    server_name seu-dominio.com;

    ssl_certificate /etc/letsencrypt/live/seu-dominio.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/seu-dominio.com/privkey.pem;

    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location / {
        root /caminho/para/frontend/build;
        try_files $uri $uri/ /index.html;
    }
}
```

### 3. Process Manager

```bash
# Instalar PM2
npm install -g pm2

# Configurar PM2
pm2 start backend/src/server.js --name "padelgate-backend"
pm2 startup
pm2 save
```

## Teste do Sistema

### 1. Teste Backend

```bash
# Verificar saúde da API
curl http://localhost:3000/api/health

# Testar login
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@padelgate.com","password":"admin123"}'
```

### 2. Teste Frontend

1. Acesse `http://localhost:3001`
2. Faça login com as credenciais de teste
3. Crie uma nova reserva
4. Verifique se o PIN foi gerado

### 3. Teste Hardware

1. Conecte o ESP32 à alimentação
2. Verifique conexão WiFi no monitor serial
3. Teste entrada de PIN no keypad
4. Verifique resposta do relay

## Solução de Problemas

### Backend

**Erro de conexão com banco:**
```bash
# Verificar se PostgreSQL está rodando
sudo systemctl status postgresql

# Verificar configurações de conexão
psql -h localhost -U padelgate -d padelgate
```

**Erro de porta em uso:**
```bash
# Verificar processos na porta 3000
sudo lsof -i :3000

# Matar processo se necessário
sudo kill -9 PID_DO_PROCESSO
```

### Frontend

**Erro de proxy:**
- Verificar se o backend está rodando
- Verificar configuração de proxy no package.json
- Verificar CORS no backend

### Firmware

**ESP32 não conecta ao WiFi:**
- Verificar credenciais WiFi
- Verificar força do sinal
- Verificar configuração de antena

**Keypad não responde:**
- Verificar conexões físicas
- Verificar configuração de pinos
- Testar com multímetro

**Relay não ativa:**
- Verificar alimentação 12V
- Verificar conexão ao GPIO 2
- Verificar se relay está funcionando

## Manutenção

### Backup do Banco

```bash
# Backup completo
pg_dump -h localhost -U padelgate padelgate > backup_$(date +%Y%m%d).sql

# Restaurar backup
psql -h localhost -U padelgate padelgate < backup_20231201.sql
```

### Logs

```bash
# Logs do backend
pm2 logs padelgate-backend

# Logs do nginx
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Atualizações

```bash
# Atualizar backend
cd backend
git pull
npm install
pm2 restart padelgate-backend

# Atualizar frontend
cd frontend
git pull
npm install
npm run build
```

## Suporte

Para suporte técnico ou dúvidas:

1. Verifique os logs do sistema
2. Consulte a documentação da API
3. Teste componentes individualmente
4. Verifique configurações de rede

## Segurança

### Recomendações Importantes

1. **Altere todas as senhas padrão**
2. **Use HTTPS em produção**
3. **Configure firewall adequadamente**
4. **Mantenha o sistema atualizado**
5. **Monitore logs regularmente**
6. **Faça backups regulares**
7. **Use senhas fortes para JWT e API keys**
