import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Table, Form, Button, Badge, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment-timezone';
import { FaListAlt, FaFilter } from 'react-icons/fa';

const AdminLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    event: '',
    court_id: '',
    device_id: '',
    start_date: '',
    end_date: ''
  });

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    try {
      const params = new URLSearchParams();
      Object.keys(filters).forEach(key => {
        if (filters[key]) {
          params.append(key, filters[key]);
        }
      });

      const response = await axios.get(`/api/admin/logs?${params.toString()}`);
      setLogs(response.data.logs);
    } catch (error) {
      console.error('Erro ao buscar logs:', error);
      setError('Erro ao carregar logs');
      toast.error('Erro ao carregar logs');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (e) => {
    setFilters({
      ...filters,
      [e.target.name]: e.target.value
    });
  };

  const handleApplyFilters = () => {
    setLoading(true);
    fetchLogs();
  };

  const handleClearFilters = () => {
    setFilters({
      event: '',
      court_id: '',
      device_id: '',
      start_date: '',
      end_date: ''
    });
    setLoading(true);
    fetchLogs();
  };

  const formatDateTime = (dateTime) => {
    return moment.tz(dateTime, 'Europe/Gibraltar').format('DD/MM/YYYY HH:mm:ss');
  };

  const getEventBadge = (event) => {
    const variants = {
      'ACCESS_GRANTED': 'success',
      'ACCESS_DENIED': 'danger',
      'PIN_INVALID': 'warning',
      'PIN_VALIDATED': 'info',
      'DOOR_OPENED': 'primary',
      'DOOR_CLOSED': 'secondary',
      'RESERVATION_EXPIRED': 'warning',
      'MANUAL_UNLOCK': 'info',
      'HEARTBEAT': 'light'
    };

    const labels = {
      'ACCESS_GRANTED': 'Acesso Concedido',
      'ACCESS_DENIED': 'Acesso Negado',
      'PIN_INVALID': 'PIN Inválido',
      'PIN_VALIDATED': 'PIN Validado',
      'DOOR_OPENED': 'Porta Aberta',
      'DOOR_CLOSED': 'Porta Fechada',
      'RESERVATION_EXPIRED': 'Reserva Expirada',
      'MANUAL_UNLOCK': 'Desbloqueio Manual',
      'HEARTBEAT': 'Heartbeat'
    };

    return (
      <Badge bg={variants[event] || 'secondary'}>
        {labels[event] || event}
      </Badge>
    );
  };

  if (loading) {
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
            <FaListAlt className="me-2 text-primary" />
            Logs de Acesso
          </h1>
          <p className="text-muted">Visualize logs de acesso e eventos do sistema</p>
        </Col>
      </Row>

      {error && (
        <Row className="mb-4">
          <Col>
            <Alert variant="danger">{error}</Alert>
          </Col>
        </Row>
      )}

      {/* Filtros */}
      <Row className="mb-4">
        <Col>
          <Card>
            <Card.Header>
              <h5 className="mb-0">
                <FaFilter className="me-2" />
                Filtros
              </h5>
            </Card.Header>
            <Card.Body>
              <Row>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Evento</Form.Label>
                    <Form.Select
                      name="event"
                      value={filters.event}
                      onChange={handleFilterChange}
                    >
                      <option value="">Todos os eventos</option>
                      <option value="ACCESS_GRANTED">Acesso Concedido</option>
                      <option value="ACCESS_DENIED">Acesso Negado</option>
                      <option value="PIN_INVALID">PIN Inválido</option>
                      <option value="PIN_VALIDATED">PIN Validado</option>
                      <option value="DOOR_OPENED">Porta Aberta</option>
                      <option value="DOOR_CLOSED">Porta Fechada</option>
                      <option value="RESERVATION_EXPIRED">Reserva Expirada</option>
                      <option value="MANUAL_UNLOCK">Desbloqueio Manual</option>
                      <option value="HEARTBEAT">Heartbeat</option>
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Court ID</Form.Label>
                    <Form.Control
                      type="number"
                      name="court_id"
                      value={filters.court_id}
                      onChange={handleFilterChange}
                      placeholder="ID do court"
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Device ID</Form.Label>
                    <Form.Control
                      type="number"
                      name="device_id"
                      value={filters.device_id}
                      onChange={handleFilterChange}
                      placeholder="ID do dispositivo"
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Data Início</Form.Label>
                    <Form.Control
                      type="datetime-local"
                      name="start_date"
                      value={filters.start_date}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <Row className="mt-3">
                <Col md={3}>
                  <Form.Group>
                    <Form.Label>Data Fim</Form.Label>
                    <Form.Control
                      type="datetime-local"
                      name="end_date"
                      value={filters.end_date}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={9} className="d-flex align-items-end">
                  <div className="d-flex gap-2">
                    <Button variant="primary" onClick={handleApplyFilters}>
                      Aplicar Filtros
                    </Button>
                    <Button variant="outline-secondary" onClick={handleClearFilters}>
                      Limpar Filtros
                    </Button>
                  </div>
                </Col>
              </Row>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Logs */}
      <Row>
        <Col>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Logs de Acesso</h5>
            </Card.Header>
            <Card.Body className="p-0">
              {logs.length === 0 ? (
                <div className="text-center py-5">
                  <FaListAlt size={48} className="text-muted mb-3" />
                  <h5 className="text-muted">Nenhum log encontrado</h5>
                </div>
              ) : (
                <Table responsive hover className="mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Timestamp</th>
                      <th>Evento</th>
                      <th>Court</th>
                      <th>Dispositivo</th>
                      <th>PIN</th>
                      <th>IP</th>
                      <th>Detalhes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id}>
                        <td>
                          <small>{formatDateTime(log.ts)}</small>
                        </td>
                        <td>
                          {getEventBadge(log.event)}
                        </td>
                        <td>
                          {log.court_name || `Court ${log.court_id}`}
                        </td>
                        <td>
                          {log.device_name || `Device ${log.device_id}`}
                        </td>
                        <td>
                          {log.pin_attempted ? (
                            <code>{log.pin_attempted}</code>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td>
                          <small>{log.ip_address}</small>
                        </td>
                        <td>
                          {log.additional_data ? (
                            <Button
                              variant="outline-info"
                              size="sm"
                              onClick={() => {
                                alert(JSON.stringify(log.additional_data, null, 2));
                              }}
                            >
                              Ver
                            </Button>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminLogs;
