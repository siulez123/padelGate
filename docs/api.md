# Documentação da API - PadelGate

## Visão Geral

A API do PadelGate fornece endpoints para autenticação, gestão de reservas, controle de dispositivos e administração do sistema.

**Base URL:** `https://seu-servidor.com/api`

**Autenticação:** JWT Bearer Token (exceto para endpoints de dispositivo)

## Autenticação

### POST /auth/login
Faz login de usuário e retorna JWT token.

**Request:**
```json
{
  "email": "admin@padelgate.com",
  "password": "admin123"
}
```

**Response (200):**
```json
{
  "message": "Login realizado com sucesso",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "name": "Administrador",
    "email": "admin@padelgate.com",
    "role": "admin"
  }
}
```

### POST /auth/register
Cria novo usuário (apenas desenvolvimento).

**Request:**
```json
{
  "name": "João Silva",
  "email": "joao@email.com",
  "password": "senha123",
  "role": "player"
}
```

### GET /auth/me
Retorna dados do usuário autenticado.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "user": {
    "id": 1,
    "name": "Administrador",
    "email": "admin@padelgate.com",
    "role": "admin",
    "created_at": "2023-12-01T10:00:00Z",
    "last_login": "2023-12-01T15:30:00Z"
  }
}
```

## Reservas

### GET /reservations/mine
Lista reservas do usuário autenticado.

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `status` (opcional): `active`, `cancelled`, `completed`, `all`

**Response (200):**
```json
{
  "reservations": [
    {
      "id": 1,
      "court_id": 1,
      "court_name": "Court Principal",
      "start_ts": "2023-12-02T14:00:00Z",
      "end_ts": "2023-12-02T16:00:00Z",
      "status": "active",
      "duration_hours": 2,
      "pin": "123456"
    }
  ]
}
```

### POST /reservations
Cria nova reserva.

**Headers:** `Authorization: Bearer <token>`

**Request:**
```json
{
  "court_id": 1,
  "start_ts": "2023-12-02T14:00:00Z",
  "end_ts": "2023-12-02T16:00:00Z"
}
```

**Response (201):**
```json
{
  "message": "Reserva criada com sucesso",
  "reservation": {
    "id": 1,
    "court_id": 1,
    "court_name": "Court Principal",
    "start_ts": "2023-12-02T14:00:00Z",
    "end_ts": "2023-12-02T16:00:00Z",
    "status": "active",
    "pin": "123456"
  }
}
```

### DELETE /reservations/:id
Cancela reserva própria.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "message": "Reserva cancelada com sucesso"
}
```

### GET /reservations
Lista todas as reservas (apenas admin).

**Headers:** `Authorization: Bearer <token>`

**Query Parameters:**
- `court_id` (opcional): ID do court
- `status` (opcional): Status da reserva
- `limit` (opcional): Limite de resultados (padrão: 50)
- `offset` (opcional): Offset para paginação (padrão: 0)

## Dispositivos

### POST /device/access/validate
Valida PIN para acesso (usado pelo ESP32).

**Headers:**
- `X-Device-ID`: ID do dispositivo
- `X-API-Key`: API key do dispositivo
- `X-Timestamp`: Timestamp da requisição
- `X-Signature`: Assinatura HMAC

**Request:**
```json
{
  "pin": "123456",
  "device_id": 1
}
```

**Response (200):**
```json
{
  "decision": "ALLOW",
  "unlock_until": "2023-12-02T16:30:00Z",
  "reservation": {
    "id": 1,
    "user_name": "João Silva",
    "start_ts": "2023-12-02T14:00:00Z",
    "end_ts": "2023-12-02T16:00:00Z"
  }
}
```

**Response (200) - Acesso Negado:**
```json
{
  "decision": "DENY",
  "reason": "PIN inválido ou reserva não encontrada"
}
```

### POST /device/heartbeat
Heartbeat do ESP32.

**Headers:**
- `X-Device-ID`: ID do dispositivo
- `X-API-Key`: API key do dispositivo
- `X-Timestamp`: Timestamp da requisição
- `X-Signature`: Assinatura HMAC

**Request:**
```json
{
  "device_id": 1,
  "status": "online",
  "firmware_version": "1.0.0",
  "ip_address": "192.168.1.100"
}
```

**Response (200):**
```json
{
  "message": "Heartbeat recebido",
  "device": {
    "id": 1,
    "name": "ESP32-Court-Principal",
    "status": "online",
    "last_seen": "2023-12-01T15:30:00Z"
  },
  "server_time": "2023-12-01T15:30:00Z"
}
```

### POST /device/door-event
Evento de porta (aberta/fechada).

**Headers:**
- `X-Device-ID`: ID do dispositivo
- `X-API-Key`: API key do dispositivo
- `X-Timestamp`: Timestamp da requisição
- `X-Signature`: Assinatura HMAC

**Request:**
```json
{
  "event_type": "DOOR_OPENED",
  "additional_data": {
    "door_open": true,
    "timestamp": 1701435000
  }
}
```

## Administração

### GET /admin/dashboard
Dashboard administrativo.

**Headers:** `Authorization: Bearer <token>` (admin)

**Response (200):**
```json
{
  "stats": {
    "total_users": 10,
    "total_courts": 1,
    "online_devices": 1,
    "active_reservations": 5,
    "reservations_today": 3,
    "total_access_logs": 150
  },
  "recent_reservations": [...],
  "recent_logs": [...],
  "daily_stats": [...],
  "devices": [...]
}
```

### GET /admin/users
Lista usuários (apenas admin).

**Headers:** `Authorization: Bearer <token>` (admin)

**Query Parameters:**
- `role` (opcional): `admin`, `player`
- `limit` (opcional): Limite de resultados
- `offset` (opcional): Offset para paginação

### PUT /admin/users/:id/toggle-status
Ativa/desativa usuário.

**Headers:** `Authorization: Bearer <token>` (admin)

**Response (200):**
```json
{
  "message": "Usuário ativado com sucesso",
  "user": {
    "id": 1,
    "name": "João Silva",
    "email": "joao@email.com",
    "is_active": true
  }
}
```

### POST /admin/unlock-now
Desbloqueio manual (apenas admin).

**Headers:** `Authorization: Bearer <token>` (admin)

**Request:**
```json
{
  "device_id": 1,
  "duration_minutes": 30,
  "reason": "Manutenção"
}
```

**Response (200):**
```json
{
  "message": "Desbloqueio manual ativado",
  "device": {
    "id": 1,
    "name": "ESP32-Court-Principal",
    "court_name": "Court Principal"
  },
  "unlock_until": "2023-12-01T16:00:00Z",
  "duration_minutes": 30
}
```

### GET /admin/logs
Logs de acesso com filtros.

**Headers:** `Authorization: Bearer <token>` (admin)

**Query Parameters:**
- `court_id` (opcional): ID do court
- `device_id` (opcional): ID do dispositivo
- `event` (opcional): Tipo de evento
- `start_date` (opcional): Data início
- `end_date` (opcional): Data fim
- `limit` (opcional): Limite de resultados
- `offset` (opcional): Offset para paginação

## Códigos de Status HTTP

- **200**: Sucesso
- **201**: Criado com sucesso
- **400**: Dados inválidos
- **401**: Não autorizado
- **403**: Acesso negado
- **404**: Não encontrado
- **429**: Muitas tentativas
- **500**: Erro interno do servidor

## Rate Limiting

- **Endpoints gerais**: 100 requests por 15 minutos por IP
- **Validação de PIN**: 5 tentativas por 15 minutos por IP
- **Login**: 5 tentativas por 15 minutos por IP

## Timezone

Todos os timestamps são em **Europe/Gibraltar** (UTC+1).

## Eventos de Log

### Tipos de Eventos

- `PIN_VALIDATED`: PIN foi validado
- `ACCESS_GRANTED`: Acesso concedido
- `ACCESS_DENIED`: Acesso negado
- `DOOR_OPENED`: Porta foi aberta
- `DOOR_CLOSED`: Porta foi fechada
- `PIN_INVALID`: PIN inválido
- `RESERVATION_EXPIRED`: Reserva expirada
- `MANUAL_UNLOCK`: Desbloqueio manual
- `HEARTBEAT`: Heartbeat do dispositivo

## Autenticação de Dispositivo

Os dispositivos ESP32 usam autenticação HMAC com os seguintes headers:

1. `X-Device-ID`: ID do dispositivo
2. `X-API-Key`: API key do dispositivo
3. `X-Timestamp`: Timestamp Unix da requisição
4. `X-Signature`: HMAC-SHA256 de `deviceId + timestamp` usando a API key

## Exemplo de Implementação

### JavaScript (Frontend)

```javascript
// Login
const response = await fetch('/api/auth/login', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    email: 'admin@padelgate.com',
    password: 'admin123'
  })
});

const data = await response.json();
localStorage.setItem('token', data.token);

// Criar reserva
const reservationResponse = await fetch('/api/reservations', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${localStorage.getItem('token')}`
  },
  body: JSON.stringify({
    court_id: 1,
    start_ts: '2023-12-02T14:00:00Z',
    end_ts: '2023-12-02T16:00:00Z'
  })
});
```

### Python (Teste)

```python
import requests
import json

# Login
response = requests.post('http://localhost:3000/api/auth/login', json={
    'email': 'admin@padelgate.com',
    'password': 'admin123'
})

token = response.json()['token']

# Criar reserva
headers = {'Authorization': f'Bearer {token}'}
reservation = requests.post('http://localhost:3000/api/reservations', 
    json={
        'court_id': 1,
        'start_ts': '2023-12-02T14:00:00Z',
        'end_ts': '2023-12-02T16:00:00Z'
    },
    headers=headers
)

print(reservation.json())
```

## Troubleshooting

### Problemas Comuns

1. **401 Unauthorized**: Verificar token JWT válido
2. **403 Forbidden**: Verificar permissões de usuário
3. **429 Too Many Requests**: Aguardar e reduzir frequência de requests
4. **500 Internal Server Error**: Verificar logs do servidor

### Debug

Ative logs detalhados definindo `NODE_ENV=development` no arquivo `.env`.
