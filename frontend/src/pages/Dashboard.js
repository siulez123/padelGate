import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment-timezone';
import { FaTennisBall, FaCalendarPlus, FaClock, FaMapMarkerAlt } from 'react-icons/fa';

const Dashboard = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchReservations();
  }, []);

  const fetchReservations = async () => {
    try {
      const response = await axios.get('/api/reservations/mine?status=active');
      setReservations(response.data.reservations);
    } catch (error) {
      console.error('Erro ao buscar reservas:', error);
      setError('Erro ao carregar reservas');
      toast.error('Erro ao carregar reservas');
    } finally {
      setLoading(false);
    }
  };

  const formatDateTime = (dateTime) => {
    return moment.tz(dateTime, 'Europe/Gibraltar').format('DD/MM/YYYY HH:mm');
  };

  const getReservationStatus = (reservation) => {
    const now = moment.tz('Europe/Gibraltar');
    const start = moment.tz(reservation.start_ts, 'Europe/Gibraltar');
    const end = moment.tz(reservation.end_ts, 'Europe/Gibraltar');

    if (now.isBefore(start)) {
      return { status: 'upcoming', text: 'Próxima', variant: 'info' };
    } else if (now.isBetween(start, end)) {
      return { status: 'current', text: 'Em andamento', variant: 'success' };
    } else {
      return { status: 'past', text: 'Finalizada', variant: 'secondary' };
    }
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
            <FaTennisBall className="me-2 text-primary" />
            Dashboard
          </h1>
          <p className="text-muted">Gerencie suas reservas de court de padel</p>
        </Col>
      </Row>

      {error && (
        <Row className="mb-4">
          <Col>
            <Alert variant="danger">{error}</Alert>
          </Col>
        </Row>
      )}

      <Row className="mb-4">
        <Col>
          <Card>
            <Card.Body className="text-center">
              <FaCalendarPlus size={48} className="text-primary mb-3" />
              <h5>Nova Reserva</h5>
              <p className="text-muted mb-3">
                Crie uma nova reserva para o court de padel
              </p>
              <Button as={Link} to="/reservations/new" variant="primary">
                Criar Reserva
              </Button>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col>
          <h4 className="mb-3">Suas Reservas Ativas</h4>
          
          {reservations.length === 0 ? (
            <Card>
              <Card.Body className="text-center py-5">
                <FaTennisBall size={48} className="text-muted mb-3" />
                <h5 className="text-muted">Nenhuma reserva ativa</h5>
                <p className="text-muted">
                  Você ainda não possui reservas ativas. Que tal criar uma nova?
                </p>
                <Button as={Link} to="/reservations/new" variant="primary">
                  Criar Primeira Reserva
                </Button>
              </Card.Body>
            </Card>
          ) : (
            <Row>
              {reservations.map((reservation) => {
                const statusInfo = getReservationStatus(reservation);
                return (
                  <Col md={6} lg={4} key={reservation.id} className="mb-3">
                    <Card className="h-100">
                      <Card.Body>
                        <div className="d-flex justify-content-between align-items-start mb-2">
                          <h6 className="mb-0">{reservation.court_name}</h6>
                          <span className={`badge bg-${statusInfo.variant}`}>
                            {statusInfo.text}
                          </span>
                        </div>
                        
                        <div className="mb-2">
                          <small className="text-muted d-flex align-items-center">
                            <FaClock className="me-1" />
                            {formatDateTime(reservation.start_ts)} - {formatDateTime(reservation.end_ts)}
                          </small>
                        </div>

                        <div className="mb-3">
                          <small className="text-muted">
                            Duração: {reservation.duration_hours}h
                          </small>
                        </div>

                        {reservation.pin && (
                          <div className="mb-3">
                            <small className="text-muted">PIN de acesso:</small>
                            <div className="h5 text-primary font-monospace mb-0">
                              {reservation.pin}
                            </div>
                          </div>
                        )}

                        <div className="d-flex gap-2">
                          <Button 
                            as={Link} 
                            to="/reservations" 
                            variant="outline-primary" 
                            size="sm"
                            className="flex-fill"
                          >
                            Ver Detalhes
                          </Button>
                        </div>
                      </Card.Body>
                    </Card>
                  </Col>
                );
              })}
            </Row>
          )}
        </Col>
      </Row>
    </Container>
  );
};

export default Dashboard;
