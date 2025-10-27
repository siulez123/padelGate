# PadelGate - Sistema de Reservas e Controle de Acesso

## 🎾 Sobre o Projeto

O PadelGate é um sistema completo de reservas e controle automatizado de acesso para courts de padel. O sistema permite que jogadores façam reservas online e acessem o court usando um PIN único de 6 dígitos inserido em um keypad físico conectado a um ESP32.

## ✨ Funcionalidades Principais

### Para Jogadores
- ✅ Login/logout seguro
- ✅ Criação de reservas com PIN único
- ✅ Cancelamento de reservas (até 2h antes)
- ✅ Visualização de reservas ativas
- ✅ Interface responsiva e intuitiva

### Para Administradores
- ✅ Dashboard completo com estatísticas
- ✅ Gestão de usuários (ativar/desativar)
- ✅ Visualização de logs de acesso
- ✅ Desbloqueio manual de emergência
- ✅ Monitoramento de dispositivos

### Sistema de Acesso
- ✅ Validação de PIN via HTTPS
- ✅ Controle automático de fechadura magnética
- ✅ Detecção de abertura/fechamento da porta
- ✅ Logs completos de eventos
- ✅ Rate limiting e segurança

## 🏗️ Arquitetura do Sistema

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │     Backend      │    │    Hardware      │
│   React App     │◄──►│  Node.js + API   │◄──►│   ESP32 + IoT    │
│                 │    │   PostgreSQL     │    │                 │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 🛠️ Stack Tecnológica

### Backend
- **Node.js** com Express
- **PostgreSQL** para banco de dados
- **JWT** para autenticação
- **bcrypt** para hash de senhas
- **moment-timezone** para gerenciamento de tempo
- **Rate limiting** e segurança

### Frontend
- **React** com hooks
- **React Router** para navegação
- **Bootstrap** para UI
- **Axios** para requisições HTTP
- **React Toastify** para notificações
- **React DatePicker** para seleção de datas

### Firmware
- **ESP32** com Arduino C++
- **WiFi** para conectividade
- **HTTPS** para comunicação segura
- **NTP** para sincronização de tempo
- **Keypad** para entrada de PIN
- **Relay** para controle da fechadura

## 🚀 Instalação Rápida

### 1. Backend
```bash
cd backend
npm install
cp env.example .env
# Editar .env com suas configurações
npm run migrate
npm run seed
npm start
```

### 2. Frontend
```bash
cd frontend
npm install
npm start
```

### 3. Firmware
```bash
cd firmware
# Instalar PlatformIO
pip install platformio
# Editar credenciais no main.cpp
pio run --target upload
```

## 📋 Pré-requisitos

- Node.js 16+
- PostgreSQL 12+
- ESP32 DevKitC
- Keypad 4x4
- Relay 12V/10A
- Fechadura magnética 12V
- Sensor de porta (reed switch)

## 🔧 Configuração

### Variáveis de Ambiente (Backend)
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=padelgate
DB_USER=postgres
DB_PASSWORD=sua_senha
JWT_SECRET=seu_jwt_secret
FRONTEND_URL=http://localhost:3001
```

### Credenciais Padrão
- **Admin**: admin@padelgate.com / admin123
- **Player**: joao@padelgate.com / player123

## 📚 Documentação

- [Guia de Instalação](docs/setup.md)
- [Documentação da API](docs/api.md)
- [Especificações do Hardware](docs/hardware.md)

## 🔒 Segurança

- ✅ HTTPS obrigatório em produção
- ✅ Autenticação HMAC para dispositivos
- ✅ Rate limiting para prevenir ataques
- ✅ Hash seguro de senhas e PINs
- ✅ Logs completos de auditoria
- ✅ Validação de entrada em todas as APIs

## 🌍 Timezone

O sistema está configurado para **Europe/Gibraltar** (UTC+1). Todos os timestamps são convertidos automaticamente.

## 📊 Regras de Negócio

### Reservas
- PIN válido 15 minutos antes do início
- Acesso permanece ativo até 30 minutos após o fim
- Cancelamento permitido até 2 horas antes
- Verificação automática de conflitos

### Segurança
- Máximo 5 tentativas de PIN por 15 minutos
- Lockout automático após tentativas falhadas
- Heartbeat do ESP32 a cada 30 segundos
- Logs de todos os eventos de acesso

## 🧪 Testes

### Teste Backend
```bash
curl http://localhost:3000/api/health
```

### Teste Frontend
1. Acesse http://localhost:3001
2. Faça login com credenciais de teste
3. Crie uma reserva
4. Verifique o PIN gerado

### Teste Hardware
1. Conecte ESP32 à alimentação
2. Verifique conexão WiFi no monitor serial
3. Teste entrada de PIN no keypad
4. Verifique ativação do relay

## 🤝 Contribuição

1. Fork o projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📝 Licença

Este projeto está licenciado sob a Licença MIT - veja o arquivo [LICENSE](LICENSE) para detalhes.

## 📞 Suporte

Para suporte técnico ou dúvidas:

1. Verifique a documentação
2. Consulte os logs do sistema
3. Teste componentes individualmente
4. Abra uma issue no GitHub

## 🎯 Roadmap

### Próximas Funcionalidades
- [ ] Suporte a múltiplos courts
- [ ] Notificações por email/SMS
- [ ] Integração com calendário
- [ ] App mobile nativo
- [ ] Relatórios avançados
- [ ] Sistema de pagamentos
- [ ] Integração com redes sociais

### Melhorias Técnicas
- [ ] Docker containers
- [ ] CI/CD pipeline
- [ ] Testes automatizados
- [ ] Monitoramento com Prometheus
- [ ] Cache Redis
- [ ] CDN para assets estáticos

## 🙏 Agradecimentos

- Comunidade Arduino/ESP32
- Desenvolvedores das bibliotecas utilizadas
- Contribuidores do projeto
- Testadores beta

---

**Desenvolvido com ❤️ para a comunidade de padel**