const { body, validationResult } = require('express-validator');

// Middleware para validar resultados de validação
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Dados inválidos',
      details: errors.array()
    });
  }
  next();
};

// Validações para login
const validateLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Email inválido'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Senha deve ter pelo menos 6 caracteres'),
  handleValidationErrors
];

// Validações para criação de reserva
const validateReservation = [
  body('court_id')
    .isInt({ min: 1 })
    .withMessage('ID do court deve ser um número inteiro positivo'),
  body('start_ts')
    .isISO8601()
    .withMessage('Data de início deve estar no formato ISO 8601'),
  body('end_ts')
    .isISO8601()
    .withMessage('Data de fim deve estar no formato ISO 8601')
    .custom((value, { req }) => {
      const startTime = new Date(req.body.start_ts);
      const endTime = new Date(value);
      if (endTime <= startTime) {
        throw new Error('Data de fim deve ser posterior à data de início');
      }
      return true;
    }),
  handleValidationErrors
];

// Validações para validação de PIN
const validatePinAccess = [
  body('pin')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('PIN deve ter exatamente 6 dígitos numéricos'),
  body('device_id')
    .isInt({ min: 1 })
    .withMessage('ID do dispositivo deve ser um número inteiro positivo'),
  handleValidationErrors
];

// Validações para heartbeat do dispositivo
const validateHeartbeat = [
  body('device_id')
    .isInt({ min: 1 })
    .withMessage('ID do dispositivo deve ser um número inteiro positivo'),
  body('status')
    .isIn(['online', 'offline', 'error'])
    .withMessage('Status deve ser online, offline ou error'),
  handleValidationErrors
];

module.exports = {
  validateLogin,
  validateReservation,
  validatePinAccess,
  validateHeartbeat,
  handleValidationErrors
};
