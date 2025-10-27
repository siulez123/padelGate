import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Form, Button, Alert, Spinner } from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment-timezone';
import DatePicker from 'react-datepicker';
import { FaTennisBall, FaCalendarPlus } from 'react-icons/fa';

const NewReservation = () => {
  const [formData, setFormData] = useState({
    court_id: '',
    start_ts: '',
    end_ts: ''
  });
  const [courts, setCourts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [courtsLoading, setCourtsLoading] = useState(true);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchCourts();
  }, []);

  const fetchCourts = async () => {
    try {
      const response = await axios.get('/api/courts');
      setCourts(response.data.courts);
    } catch (error) {
      console.error('Erro ao buscar courts:', error);
      toast.error('Erro ao carregar courts');
    } finally {
      setCourtsLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleDateChange = (field, date) => {
    setFormData({
      ...formData,
      [field]: date
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Validar dados
      if (!formData.court_id) {
        throw new Error('Selecione um court');
      }

      if (!formData.start_ts || !formData.end_ts) {
        throw new Error('Selecione data e hora de início e fim');
      }

      if (formData.end_ts <= formData.start_ts) {
        throw new Error('A data de fim deve ser posterior à data de início');
      }

      // Converter para timezone de Gibraltar
      const startTime = moment.tz(formData.start_ts, 'Europe/Gibraltar');
      const endTime = moment.tz(formData.end_ts, 'Europe/Gibraltar');

      const response = await axios.post('/api/reservations', {
        court_id: parseInt(formData.court_id),
        start_ts: startTime.toISOString(),
        end_ts: endTime.toISOString()
      });

      toast.success('Reserva criada com sucesso!');
      navigate('/reservations');
    } catch (error) {
      const message = error.response?.data?.error || error.message || 'Erro ao criar reserva';
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const getMinDate = () => {
    return moment.tz('Europe/Gibraltar').add(1, 'hour').toDate();
  };

  const getMaxDate = () => {
    return moment.tz('Europe/Gibraltar').add(30, 'days').toDate();
  };

  if (courtsLoading) {
    return (
      <Container className="d-flex justify-content-center align-items-center min-vh-100">
        <Spinner animation="border" variant="primary" />
      </Container>
    );
  }

  return (
    <Container>
      <Row className="mb-4">
        <Col>
          <h1 className="h3 mb-0">
            <FaCalendarPlus className="me-2 text-primary" />
            Nova Reserva
          </h1>
          <p className="text-muted">Crie uma nova reserva para o court de padel</p>
        </Col>
      </Row>

      <Row>
        <Col md={8} lg={6}>
          <Card>
            <Card.Body>
              <Form onSubmit={handleSubmit}>
                {error && (
                  <Alert variant="danger" className="mb-3">
                    {error}
                  </Alert>
                )}

                <Form.Group className="mb-3">
                  <Form.Label>Court</Form.Label>
                  <Form.Select
                    name="court_id"
                    value={formData.court_id}
                    onChange={handleChange}
                    required
                  >
                    <option value="">Selecione um court</option>
                    {courts.map((court) => (
                      <option key={court.id} value={court.id}>
                        {court.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Data e Hora de Início</Form.Label>
                  <DatePicker
                    selected={formData.start_ts}
                    onChange={(date) => handleDateChange('start_ts', date)}
                    showTimeSelect
                    timeFormat="HH:mm"
                    timeIntervals={30}
                    timeCaption="Hora"
                    dateFormat="dd/MM/yyyy HH:mm"
                    minDate={getMinDate()}
                    maxDate={getMaxDate()}
                    className="form-control"
                    placeholderText="Selecione data e hora"
                    required
                  />
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>Data e Hora de Fim</Form.Label>
                  <DatePicker
                    selected={formData.end_ts}
                    onChange={(date) => handleDateChange('end_ts', date)}
                    showTimeSelect
                    timeFormat="HH:mm"
                    timeIntervals={30}
                    timeCaption="Hora"
                    dateFormat="dd/MM/yyyy HH:mm"
                    minDate={formData.start_ts ? moment(formData.start_ts).add(30, 'minutes').toDate() : getMinDate()}
                    maxDate={getMaxDate()}
                    className="form-control"
                    placeholderText="Selecione data e hora"
                    required
                  />
                </Form.Group>

                <div className="d-grid gap-2">
                  <Button type="submit" variant="primary" disabled={loading}>
                    {loading ? 'Criando...' : 'Criar Reserva'}
                  </Button>
                  <Button 
                    type="button" 
                    variant="outline-secondary" 
                    onClick={() => navigate('/reservations')}
                  >
                    Cancelar
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4} lg={6}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Informações Importantes</h5>
            </Card.Header>
            <Card.Body>
              <ul className="list-unstyled mb-0">
                <li className="mb-2">
                  <strong>PIN de Acesso:</strong> Cada reserva gera um PIN único de 6 dígitos
                </li>
                <li className="mb-2">
                  <strong>Horário de Acesso:</strong> O PIN fica válido 15 minutos antes do início da reserva
                </li>
                <li className="mb-2">
                  <strong>Extensão:</strong> O acesso permanece ativo até 30 minutos após o fim da reserva
                </li>
                <li className="mb-2">
                  <strong>Cancelamento:</strong> Reservas podem ser canceladas até 2 horas antes do início
                </li>
                <li className="mb-0">
                  <strong>Timezone:</strong> Todas as datas são em Europe/Gibraltar
                </li>
              </ul>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default NewReservation;
