#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <NTPClient.h>
#include <WiFiUdp.h>
#include <Keypad.h>
#include <time.h>

// Configurações WiFi
const char* ssid = "SEU_WIFI_SSID";
const char* password = "SUA_SENHA_WIFI";

// Configurações do servidor
const char* serverUrl = "https://seu-servidor.com";
const char* deviceId = "1"; // ID do dispositivo no banco
const char* apiKey = "SUA_API_KEY_AQUI"; // API key do dispositivo

// Configurações de hardware
const int RELAY_PIN = 2;           // Pino do relay (fechadura)
const int DOOR_SENSOR_PIN = 4;     // Pino do sensor de porta (reed switch)
const int LED_STATUS_PIN = 5;      // LED de status
const int BUZZER_PIN = 18;         // Buzzer para feedback

// Configurações do keypad 4x4
const byte ROWS = 4;
const byte COLS = 4;
char keys[ROWS][COLS] = {
  {'1','2','3','A'},
  {'4','5','6','B'},
  {'7','8','9','C'},
  {'*','0','#','D'}
};
byte rowPins[ROWS] = {19, 21, 22, 23};
byte colPins[COLS] = {32, 33, 25, 26};

// Objetos
Keypad keypad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);
WiFiUDP ntpUDP;
NTPClient timeClient(ntpUDP, "pool.ntp.org", 0, 60000);

// Variáveis globais
String currentPin = "";
unsigned long lastHeartbeat = 0;
unsigned long lastDoorEvent = 0;
bool doorUnlocked = false;
bool doorOpen = false;
unsigned long unlockUntil = 0;
int failedAttempts = 0;
const int MAX_FAILED_ATTEMPTS = 3;
unsigned long lockoutUntil = 0;

// Estados do sistema
enum SystemState {
  IDLE,
  ENTERING_PIN,
  VALIDATING_PIN,
  UNLOCKED,
  LOCKED_OUT
};

SystemState currentState = IDLE;

void setup() {
  Serial.begin(115200);
  
  // Configurar pinos
  pinMode(RELAY_PIN, OUTPUT);
  pinMode(DOOR_SENSOR_PIN, INPUT_PULLUP);
  pinMode(LED_STATUS_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);
  
  // Estado inicial
  digitalWrite(RELAY_PIN, LOW);  // Relay desligado (porta fechada)
  digitalWrite(LED_STATUS_PIN, LOW);
  
  // Conectar WiFi
  connectWiFi();
  
  // Configurar NTP
  timeClient.begin();
  timeClient.setTimeOffset(3600); // UTC+1 para Gibraltar
  
  // Aguardar sincronização de tempo
  while (!timeClient.update()) {
    timeClient.forceUpdate();
    delay(1000);
  }
  
  Serial.println("Sistema inicializado");
  Serial.println("Aguardando PIN...");
  
  // Enviar heartbeat inicial
  sendHeartbeat();
}

void loop() {
  // Atualizar cliente NTP
  timeClient.update();
  
  // Verificar timeout de desbloqueio
  checkUnlockTimeout();
  
  // Verificar sensor de porta
  checkDoorSensor();
  
  // Processar entrada do keypad
  char key = keypad.getKey();
  if (key) {
    handleKeyPress(key);
  }
  
  // Enviar heartbeat periódico
  if (millis() - lastHeartbeat > 30000) { // 30 segundos
    sendHeartbeat();
    lastHeartbeat = millis();
  }
  
  // Verificar lockout
  if (currentState == LOCKED_OUT && millis() > lockoutUntil) {
    currentState = IDLE;
    failedAttempts = 0;
    Serial.println("Lockout expirado. Sistema liberado.");
    blinkLED(3, 200); // 3 piscadas para indicar liberação
  }
  
  delay(50);
}

void connectWiFi() {
  Serial.print("Conectando ao WiFi: ");
  Serial.println(ssid);
  
  WiFi.begin(ssid, password);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    Serial.print(".");
    attempts++;
  }
  
  if (WiFi.status() == WL_CONNECTED) {
    Serial.println();
    Serial.println("WiFi conectado!");
    Serial.print("IP: ");
    Serial.println(WiFi.localIP());
    blinkLED(2, 500); // 2 piscadas para indicar conexão
  } else {
    Serial.println();
    Serial.println("Falha na conexão WiFi!");
    blinkLED(10, 100); // 10 piscadas rápidas para indicar erro
  }
}

void handleKeyPress(char key) {
  Serial.print("Tecla pressionada: ");
  Serial.println(key);
  
  // Feedback sonoro
  tone(BUZZER_PIN, 1000, 100);
  
  switch (key) {
    case '*':
      // Cancelar entrada
      currentPin = "";
      currentState = IDLE;
      Serial.println("Entrada cancelada");
      break;
      
    case '#':
      // Confirmar PIN
      if (currentPin.length() == 6) {
        validatePin(currentPin);
      } else {
        Serial.println("PIN deve ter 6 dígitos");
        tone(BUZZER_PIN, 2000, 200); // Som de erro
      }
      break;
      
    case '0':
    case '1':
    case '2':
    case '3':
    case '4':
    case '5':
    case '6':
    case '7':
    case '8':
    case '9':
      // Adicionar dígito ao PIN
      if (currentPin.length() < 6) {
        currentPin += key;
        Serial.print("PIN atual: ");
        Serial.println(currentPin);
        
        // Feedback visual
        digitalWrite(LED_STATUS_PIN, HIGH);
        delay(100);
        digitalWrite(LED_STATUS_PIN, LOW);
      } else {
        Serial.println("PIN já tem 6 dígitos");
        tone(BUZZER_PIN, 2000, 200); // Som de erro
      }
      break;
      
    default:
      Serial.println("Tecla não reconhecida");
      break;
  }
}

void validatePin(String pin) {
  if (currentState == LOCKED_OUT) {
    Serial.println("Sistema em lockout. Aguarde.");
    tone(BUZZER_PIN, 2000, 500);
    return;
  }
  
  currentState = VALIDATING_PIN;
  Serial.print("Validando PIN: ");
  Serial.println(pin);
  
  // Feedback visual
  blinkLED(1, 200);
  
  if (sendPinValidation(pin)) {
    // PIN válido
    unlockDoor();
    failedAttempts = 0;
    currentState = UNLOCKED;
  } else {
    // PIN inválido
    failedAttempts++;
    Serial.print("Tentativas falhadas: ");
    Serial.println(failedAttempts);
    
    if (failedAttempts >= MAX_FAILED_ATTEMPTS) {
      // Ativar lockout
      currentState = LOCKED_OUT;
      lockoutUntil = millis() + 300000; // 5 minutos
      Serial.println("Lockout ativado por 5 minutos");
      tone(BUZZER_PIN, 2000, 1000); // Som longo de erro
    } else {
      tone(BUZZER_PIN, 2000, 300); // Som de erro
    }
  }
  
  currentPin = "";
  currentState = IDLE;
}

bool sendPinValidation(String pin) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi não conectado");
    return false;
  }
  
  HTTPClient http;
  http.begin(String(serverUrl) + "/api/device/access/validate");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-ID", deviceId);
  http.addHeader("X-API-Key", apiKey);
  
  // Gerar timestamp e assinatura HMAC
  unsigned long timestamp = timeClient.getEpochTime();
  String signature = generateHMAC(deviceId + String(timestamp), apiKey);
  
  http.addHeader("X-Timestamp", String(timestamp));
  http.addHeader("X-Signature", signature);
  
  // Criar JSON
  DynamicJsonDocument doc(1024);
  doc["pin"] = pin;
  doc["device_id"] = deviceId;
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.print("Resposta do servidor: ");
    Serial.println(response);
    
    // Parse da resposta
    DynamicJsonDocument responseDoc(1024);
    deserializeJson(responseDoc, response);
    
    String decision = responseDoc["decision"];
    
    if (decision == "ALLOW") {
      // Calcular tempo de desbloqueio
      String unlockUntilStr = responseDoc["unlock_until"];
      unlockUntil = parseISO8601(unlockUntilStr);
      
      Serial.println("Acesso concedido!");
      return true;
    } else {
      Serial.println("Acesso negado");
      return false;
    }
  } else {
    Serial.print("Erro HTTP: ");
    Serial.println(httpResponseCode);
    return false;
  }
  
  http.end();
}

void unlockDoor() {
  Serial.println("Desbloqueando porta...");
  
  digitalWrite(RELAY_PIN, HIGH); // Ativar relay
  doorUnlocked = true;
  
  // Feedback visual e sonoro
  digitalWrite(LED_STATUS_PIN, HIGH);
  tone(BUZZER_PIN, 1500, 200);
  
  Serial.println("Porta desbloqueada!");
}

void lockDoor() {
  Serial.println("Bloqueando porta...");
  
  digitalWrite(RELAY_PIN, LOW); // Desativar relay
  doorUnlocked = false;
  
  // Feedback visual
  digitalWrite(LED_STATUS_PIN, LOW);
  
  Serial.println("Porta bloqueada!");
}

void checkUnlockTimeout() {
  if (doorUnlocked && millis() > unlockUntil) {
    lockDoor();
    Serial.println("Timeout de desbloqueio atingido");
  }
}

void checkDoorSensor() {
  bool currentDoorState = digitalRead(DOOR_SENSOR_PIN);
  
  if (currentDoorState != doorOpen) {
    doorOpen = currentDoorState;
    
    if (doorOpen) {
      Serial.println("Porta aberta");
      sendDoorEvent("DOOR_OPENED");
    } else {
      Serial.println("Porta fechada");
      sendDoorEvent("DOOR_CLOSED");
    }
    
    lastDoorEvent = millis();
  }
}

void sendDoorEvent(String eventType) {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }
  
  HTTPClient http;
  http.begin(String(serverUrl) + "/api/device/door-event");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-ID", deviceId);
  http.addHeader("X-API-Key", apiKey);
  
  // Gerar timestamp e assinatura HMAC
  unsigned long timestamp = timeClient.getEpochTime();
  String signature = generateHMAC(deviceId + String(timestamp), apiKey);
  
  http.addHeader("X-Timestamp", String(timestamp));
  http.addHeader("X-Signature", signature);
  
  // Criar JSON
  DynamicJsonDocument doc(1024);
  doc["event_type"] = eventType;
  doc["additional_data"]["door_open"] = doorOpen;
  doc["additional_data"]["timestamp"] = timestamp;
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    Serial.print("Evento da porta enviado: ");
    Serial.println(eventType);
  } else {
    Serial.print("Erro ao enviar evento da porta: ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
}

void sendHeartbeat() {
  if (WiFi.status() != WL_CONNECTED) {
    return;
  }
  
  HTTPClient http;
  http.begin(String(serverUrl) + "/api/device/heartbeat");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-ID", deviceId);
  http.addHeader("X-API-Key", apiKey);
  
  // Gerar timestamp e assinatura HMAC
  unsigned long timestamp = timeClient.getEpochTime();
  String signature = generateHMAC(deviceId + String(timestamp), apiKey);
  
  http.addHeader("X-Timestamp", String(timestamp));
  http.addHeader("X-Signature", signature);
  
  // Criar JSON
  DynamicJsonDocument doc(1024);
  doc["device_id"] = deviceId;
  doc["status"] = "online";
  doc["firmware_version"] = "1.0.0";
  doc["ip_address"] = WiFi.localIP().toString();
  
  String jsonString;
  serializeJson(doc, jsonString);
  
  int httpResponseCode = http.POST(jsonString);
  
  if (httpResponseCode > 0) {
    Serial.println("Heartbeat enviado");
  } else {
    Serial.print("Erro no heartbeat: ");
    Serial.println(httpResponseCode);
  }
  
  http.end();
}

String generateHMAC(String data, String key) {
  // Implementação simplificada de HMAC-SHA256
  // Em produção, use uma biblioteca adequada
  return "hmac_signature_placeholder"; // Placeholder
}

unsigned long parseISO8601(String isoString) {
  // Implementação simplificada para parse de ISO8601
  // Em produção, use uma biblioteca adequada
  return millis() + 1800000; // 30 minutos a partir de agora
}

void blinkLED(int times, int delayMs) {
  for (int i = 0; i < times; i++) {
    digitalWrite(LED_STATUS_PIN, HIGH);
    delay(delayMs);
    digitalWrite(LED_STATUS_PIN, LOW);
    delay(delayMs);
  }
}
