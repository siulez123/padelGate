# Especificações do Hardware - PadelGate

## Visão Geral

O sistema PadelGate utiliza hardware baseado em ESP32 para controle automatizado de acesso a courts de padel. O sistema é composto por componentes eletrônicos padrão e pode ser montado com conhecimento básico de eletrônica.

## Componentes Principais

### 1. Microcontrolador ESP32 DevKitC

**Especificações:**
- **Chip**: ESP32-WROOM-32
- **CPU**: Dual-core 32-bit LX6
- **Frequência**: 240 MHz
- **Memória Flash**: 4MB
- **RAM**: 520KB
- **WiFi**: 802.11 b/g/n
- **Bluetooth**: 4.2 BR/EDR e BLE
- **GPIOs**: 30 pinos disponíveis
- **Tensão**: 3.3V (alimentação 5V via USB)

**Função no Sistema:**
- Processamento do firmware
- Comunicação WiFi com backend
- Controle do relay e sensores
- Interface com keypad

### 2. Keypad Matricial 4x4

**Especificações:**
- **Tipo**: Membrana ou mecânico
- **Layout**: 4 linhas x 4 colunas
- **Teclas**: 0-9, A-D, *, #
- **Tensão**: 5V
- **Corrente**: < 1mA por tecla
- **Durabilidade**: > 1 milhão de pressionamentos

**Função no Sistema:**
- Entrada do PIN de 6 dígitos
- Interface principal do usuário
- Feedback tátil e visual

### 3. Relay 12V/10A

**Especificações:**
- **Tipo**: Relay eletromecânico
- **Tensão de Coil**: 12V DC
- **Corrente Máxima**: 10A
- **Contato**: Normalmente Aberto (NO)
- **Isolamento**: Galvânico
- **Dimensões**: ~30x20x15mm

**Função no Sistema:**
- Controle da fechadura magnética
- Isolamento elétrico entre ESP32 e circuito 12V
- Interface segura para alta corrente

### 4. Fechadura Magnética 12V

**Especificações:**
- **Tipo**: Fechadura magnética (maglock)
- **Tensão**: 12V DC
- **Corrente**: 500mA (hold), 1.2A (pull)
- **Força de Retenção**: 300-600 lbs
- **Dimensões**: ~150x30x20mm
- **Material**: Aço inoxidável

**Função no Sistema:**
- Bloqueio físico da porta
- Liberação controlada eletricamente
- Segurança quando energizada

### 5. Sensor de Porta (Reed Switch)

**Especificações:**
- **Tipo**: Reed switch magnético
- **Tensão**: 3.3V-5V
- **Corrente**: < 1mA
- **Tipo de Contato**: Normalmente Fechado (NC)
- **Distância de Ativação**: 10-15mm
- **Durabilidade**: > 10 milhões de operações

**Função no Sistema:**
- Detecção de abertura/fechamento da porta
- Monitoramento de status da porta
- Log de eventos de acesso

### 6. Fonte de Alimentação

**Especificações:**
- **Tensão de Entrada**: 110V-240V AC
- **Tensão de Saída**: 12V DC
- **Corrente**: 2A mínimo
- **Eficiência**: > 80%
- **Proteções**: Sobrecarga, curto-circuito
- **Certificação**: CE, FCC

**Função no Sistema:**
- Alimentação da fechadura magnética
- Alimentação do relay
- Fonte principal do sistema

### 7. Conversor de Tensão 12V-5V

**Especificações:**
- **Tipo**: Buck converter
- **Entrada**: 12V DC
- **Saída**: 5V DC
- **Corrente**: 1A
- **Eficiência**: > 90%
- **Regulação**: ±2%

**Função no Sistema:**
- Conversão de 12V para 5V
- Alimentação do ESP32 via USB
- Alimentação do keypad

## Esquema de Conexões

### Pinout ESP32 DevKitC

```
ESP32 DevKitC Pinout:
┌─────────────────────────────────┐
│ 3V3  [EN]  [GPIO23] [GND]      │
│ 5V   [VP]  [GPIO22] [GND]      │
│ GND  [VN]  [GPIO1]  [3V3]      │
│ GND  [D0]  [GPIO3]  [D1]       │
│ GND  [D2]  [GPIO21] [D3]       │
│ GND  [D4]  [GPIO19] [D5]       │
│ GND  [D6]  [GPIO18] [D7]       │
│ GND  [D8]  [GPIO5]  [D9]       │
│ GND  [D10] [GPIO4]  [D11]      │
│ GND  [D12] [GPIO2]  [D13]      │
│ GND  [D14] [GPIO15] [D15]      │
│ GND  [D16] [GPIO32] [D17]      │
│ GND  [D18] [GPIO33] [D19]      │
│ GND  [D20] [GPIO25] [D21]      │
│ GND  [D22] [GPIO26] [D23]      │
│ GND  [D24] [GPIO27] [D25]      │
│ GND  [D26] [GPIO14] [D27]      │
│ GND  [D28] [GPIO12] [D29]      │
│ GND  [D30] [GPIO13] [D31]      │
└─────────────────────────────────┘
```

### Conexões do Sistema

```
ESP32 DevKitC:
├── GPIO 2  → Relay Coil (+)
├── GPIO 4  → Reed Switch (com GND)
├── GPIO 5  → LED Status (com resistor 220Ω)
├── GPIO 18 → Buzzer (+)
├── GPIO 19 → Keypad Row 1
├── GPIO 21 → Keypad Row 2
├── GPIO 22 → Keypad Row 3
├── GPIO 23 → Keypad Row 4
├── GPIO 32 → Keypad Col 1
├── GPIO 33 → Keypad Col 2
├── GPIO 25 → Keypad Col 3
├── GPIO 26 → Keypad Col 4
├── 3V3     → Keypad VCC
├── GND     → Relay Coil (-), Reed Switch (-), LED (-), Buzzer (-), Keypad GND

Relay:
├── Coil +  → GPIO 2 (ESP32)
├── Coil -  → GND (ESP32)
├── NO      → Fechadura Magnética (+)
├── COM     → Fonte 12V (+)

Fechadura Magnética:
├── +       → Relay NO
├── -       → Fonte 12V (-)

Fonte 12V:
├── +       → Relay COM
├── -       → Fechadura Magnética (-)

Conversor 12V-5V:
├── IN +    → Fonte 12V (+)
├── IN -    → Fonte 12V (-)
├── OUT +   → ESP32 5V (USB)
├── OUT -   → GND
```

## Diagrama de Blocos

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Keypad    │───▶│    ESP32    │───▶│   Backend    │
│   4x4       │    │  DevKitC    │    │   Server     │
└─────────────┘    └─────────────┘    └─────────────┘
                         │
                         ▼
                  ┌─────────────┐
                  │   Relay     │
                  │   12V/10A   │
                  └─────────────┘
                         │
                         ▼
                  ┌─────────────┐
                  │ Fechadura   │
                  │ Magnética   │
                  │    12V      │
                  └─────────────┘
                         │
                         ▼
                  ┌─────────────┐
                  │   Sensor    │
                  │ Reed Switch │
                  └─────────────┘
```

## Especificações de Alimentação

### Consumo de Energia

| Componente | Tensão | Corrente | Potência |
|------------|--------|----------|----------|
| ESP32 | 3.3V | 240mA | 792mW |
| Keypad | 5V | 1mA | 5mW |
| Relay | 12V | 30mA | 360mW |
| Fechadura | 12V | 500mA | 6W |
| LED Status | 3.3V | 20mA | 66mW |
| Buzzer | 3.3V | 30mA | 99mW |
| **Total** | - | - | **~7.3W** |

### Dimensionamento da Fonte

- **Fonte Principal**: 12V/2A (24W) - margem de segurança
- **Conversor**: 12V-5V/1A (5W) - para ESP32 e periféricos
- **Backup**: Bateria 12V/7Ah para funcionamento offline

## Montagem Física

### 1. Caixa de Proteção

**Especificações:**
- **Material**: Plástico ABS ou metal
- **Proteção**: IP65 (à prova d'água)
- **Dimensões**: 200x150x80mm
- **Fixação**: Parafusos ou fita dupla face
- **Ventilação**: Furos para dissipação de calor

### 2. Instalação da Fechadura

**Localização:**
- Moldura da porta (lado da fechadura)
- Altura: 1.2m do chão
- Distância da borda: 50mm
- Orientação: Vertical

**Fixação:**
- Parafusos M6x20mm
- Buchas de expansão
- Selante à prova d'água

### 3. Instalação do Keypad

**Localização:**
- Lado externo da porta
- Altura: 1.5m do chão
- Distância da borda: 100mm
- Orientação: Vertical

**Fixação:**
- Parafusos M4x15mm
- Suporte de parede
- Proteção contra vandalismo

### 4. Instalação do Sensor

**Localização:**
- Moldura da porta (lado oposto à fechadura)
- Alinhado com a fechadura
- Distância: 10-15mm da fechadura

**Fixação:**
- Parafusos M4x10mm
- Imã na porta (lado móvel)
- Sensor na moldura (lado fixo)

## Testes e Validação

### 1. Teste de Conectividade

```cpp
// Teste WiFi
void testWiFi() {
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println("WiFi OK");
  } else {
    Serial.println("WiFi FAIL");
  }
}

// Teste de ping
void testPing() {
  HTTPClient http;
  http.begin("https://seu-servidor.com/api/health");
  int code = http.GET();
  if (code == 200) {
    Serial.println("Server OK");
  } else {
    Serial.println("Server FAIL");
  }
}
```

### 2. Teste de Hardware

```cpp
// Teste do relay
void testRelay() {
  digitalWrite(RELAY_PIN, HIGH);
  delay(1000);
  digitalWrite(RELAY_PIN, LOW);
  Serial.println("Relay testado");
}

// Teste do sensor
void testSensor() {
  bool state = digitalRead(DOOR_SENSOR_PIN);
  Serial.print("Sensor: ");
  Serial.println(state ? "ABERTO" : "FECHADO");
}

// Teste do keypad
void testKeypad() {
  char key = keypad.getKey();
  if (key) {
    Serial.print("Tecla: ");
    Serial.println(key);
  }
}
```

### 3. Teste de Integração

1. **Conectividade**: WiFi e servidor
2. **Autenticação**: API key e HMAC
3. **Validação**: PIN e resposta
4. **Controle**: Relay e fechadura
5. **Monitoramento**: Sensor e logs

## Manutenção

### 1. Limpeza Regular

- **Keypad**: Limpar mensalmente com álcool isopropílico
- **Fechadura**: Limpar trimestralmente com lubrificante
- **Sensor**: Verificar trimestralmente o alinhamento
- **Caixa**: Limpar semestralmente o interior

### 2. Verificações Periódicas

- **Conexões**: Verificar mensalmente
- **Alimentação**: Testar semestralmente
- **Firmware**: Atualizar conforme necessário
- **Logs**: Monitorar diariamente

### 3. Substituição de Componentes

| Componente | Vida Útil | Substituição |
|------------|-----------|---------------|
| ESP32 | 5+ anos | Conforme necessário |
| Keypad | 2-3 anos | Desgaste das teclas |
| Relay | 5+ anos | Falha mecânica |
| Fechadura | 10+ anos | Desgaste mecânico |
| Sensor | 10+ anos | Falha magnética |
| Fonte | 3-5 anos | Capacitores |

## Segurança

### 1. Proteções Elétricas

- **Fusível**: 2A na entrada da fonte
- **Diodo**: Proteção contra corrente reversa
- **TVS**: Proteção contra surtos
- **Isolamento**: Galvânico entre circuitos

### 2. Proteções Físicas

- **Caixa**: Resistente a vandalismo
- **Cabo**: Blindado e enterrado
- **Fixação**: Anti-arrombamento
- **Backup**: Sistema redundante

### 3. Proteções de Software

- **Autenticação**: HMAC e timestamp
- **Criptografia**: HTTPS obrigatório
- **Rate Limiting**: Proteção contra ataques
- **Logs**: Auditoria completa

## Troubleshooting

### Problemas Comuns

1. **ESP32 não conecta**: Verificar WiFi e credenciais
2. **Keypad não responde**: Verificar conexões e alimentação
3. **Relay não ativa**: Verificar alimentação 12V
4. **Fechadura não trava**: Verificar alimentação e conexões
5. **Sensor não detecta**: Verificar alinhamento e imã

### Ferramentas de Diagnóstico

- **Multímetro**: Medição de tensão e corrente
- **Osciloscópio**: Análise de sinais digitais
- **Testador de Continuidade**: Verificação de conexões
- **Monitor Serial**: Debug do firmware
