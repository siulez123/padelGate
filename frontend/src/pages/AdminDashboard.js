import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment-timezone';
import { FaTennisBall, FaUsers, FaCalendarAlt, FaDesktop, FaChartLine } from 'react-icons/fa';

const AdminDashboard = () => {
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const response = await axios.get('/api/admin/dashboard');
      setDashboardData(response.data);
    } catch (error) {
      console.error('Erro ao buscar dados do dashboard:', error);
      setError('Erro ao carregar dados do dashboard');
      toast.error('Erro ao carregar dados do dashboard');
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateTime) => {
    return moment.tz(dateTime, 'Europe/Gibraltar').format('DD/MM/YYYY HH:mm');
  };

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center min-vh-100">
        <Spinner animation="border" variant="primary" />
      </Container>
    );
  }

  if (error) {
    return (
      <Container>
        <Alert variant="danger">{error}</Alert>
      </Container>
    );
  }

  return (
    <Container>
      <Row className="mb-4">
        <Col>
          <h1 className="h3 mb-0">
            <FaChartLine className="me-2 text-primary" />
            Dashboard Administrativo
          </h1>
          <p className="text-muted">Visão geral do sistema PadelGate</p>
        </Col>
      </Row>

      {/* Estatísticas Gerais */}
      <Row className="mb-4">
        <Col md={3}>
          <Card className="text-center">
            <Card.Body>
              <FaUsers size={32} className="text-primary mb-2" />
              <h4>{dashboardData.stats.total_users}</h4>
              <p className="text-muted mb-0">Usuários Ativos</p>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center">
            <Card.Body>
              <FaTennisBall size={32} className="text-success mb-2" />
              <h4>{dashboardData.stats.total_courts}</h4>
              <p className="text-muted mb-0">Courts Ativos</p>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center">
            <Card.Body>
              <FaDesktop size={32} className="text-info mb-2" />
              <h4>{dashboardData.stats.online_devices}</h4>
              <p className="text-muted mb-0">Dispositivos Online</p>
            </Card.Body>
          </Card>
        </Col>
        <Col md={3}>
          <Card className="text-center">
            <Card.Body>
              <FaCalendarAlt size={32} className="text-warning mb-2" />
              <h4>{dashboardData.stats.active_reservations}</h4>
              <p className="text-muted mb-0">Reservas Ativas</p>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        {/* Reservas Recentes */}
        <Col md={6}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Reservas Recentes</h5>
            </Card.Header>
            <Card.Body>
              {dashboardData.recent_reservations.length === 0 ? (
                <p className="text-muted text-center">Nenhuma reserva encontrada</p>
              ) : (
                <div className="list-group list-group-flush">
                  {dashboardData.recent_reservations.slice(0, 5).map((reservation) => (
                    <div key={reservation.id} className="list-group-item px-0">
                      <div className="d-flex justify-content-between">
                        <div>
                          <strong>{reservation.court_name}</strong>
                          <br />
                          <small className="text-muted">
                            {reservation.user_name} ({reservation.user_email})
                          </small>
                        </div>
                        <div className="text-end">
                          <small className="text-muted">
                            {formatDateTime(reservation.start_ts)}
                          </small>
                          <br />
                          <span className={`badge bg-${reservation.status === 'active' ? 'success' : 'secondary'}`}>
                            {reservation.status}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>

        {/* Logs Recentes */}
        <Col md={6}>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Logs de Acesso Recentes</h5>
            </Card.Header>
            <Card.Body>
              {dashboardData.recent_logs.length === 0 ? (
                <p className="text-muted text-center">Nenhum log encontrado</p>
              ) : (
                <div className="list-group list-group-flush">
                  {dashboardData.recent_logs.slice(0, 5).map((log) => (
                    <div key={log.id} className="list-group-item px-0">
                      <div className="d-flex justify-content-between">
                        <div>
                          <strong>{log.event}</strong>
                          <br />
                          <small className="text-muted">
                            {log.court_name} - PIN: {log.pin_attempted || 'N/A'}
                          </small>
                        </div>
                        <div className="text-end">
                          <small className="text-muted">
                            {formatDateTime(log.ts)}
                          </small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* Status dos Dispositivos */}
      <Row className="mt-4">
        <Col>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Status dos Dispositivos</h5>
            </Card.Header>
            <Card.Body>
              {dashboardData.devices.length === 0 ? (
                <p className="text-muted text-center">Nenhum dispositivo encontrado</p>
              ) : (
                <div className="row">
                  {dashboardData.devices.map((device) => (
                    <div key={device.id} className="col-md-6 mb-3">
                      <div className="d-flex justify-content-between align-items-center p-3 border rounded">
                        <div>
                          <strong>{device.name}</strong>
                          <br />
                          <small className="text-muted">
                            {device.court_name} - {device.ip_address}
                          </small>
                        </div>
                        <div className="text-end">
                          <span className={`badge bg-${device.status === 'online' ? 'success' : 'danger'}`}>
                            {device.status}
                          </span>
                          <br />
                          <small className="text-muted">
                            {device.last_seen ? formatDateTime(device.last_seen) : 'Nunca'}
                          </small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default AdminDashboard;
