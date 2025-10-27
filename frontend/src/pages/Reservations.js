import React, { useState, useEffect } from 'react';
import { Container, Row, Col, Card, Button, Table, Badge, Spinner, Alert } from 'react-bootstrap';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment-timezone';
import { FaTennisBall, FaTrash, FaEye } from 'react-icons/fa';

const Reservations = () => {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchReservations();
  }, []);

  const fetchReservations = async () => {
    try {
      const response = await axios.get('/api/reservations/mine?status=all');
      setReservations(response.data.reservations);
    } catch (error) {
      console.error('Erro ao buscar reservas:', error);
      setError('Erro ao carregar reservas');
      toast.error('Erro ao carregar reservas');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelReservation = async (reservationId) => {
    if (!window.confirm('Tem certeza que deseja cancelar esta reserva?')) {
      return;
    }

    try {
      await axios.delete(`/api/reservations/${reservationId}`);
      toast.success('Reserva cancelada com sucesso');
      fetchReservations();
    } catch (error) {
      const message = error.response?.data?.error || 'Erro ao cancelar reserva';
      toast.error(message);
    }
  };

  const formatDateTime = (dateTime) => {
    return moment.tz(dateTime, 'Europe/Gibraltar').format('DD/MM/YYYY HH:mm');
  };

  const getStatusBadge = (status) => {
    const variants = {
      active: 'success',
      cancelled: 'danger',
      completed: 'secondary'
    };
    
    const labels = {
      active: 'Ativa',
      cancelled: 'Cancelada',
      completed: 'Concluída'
    };

    return (
      <Badge bg={variants[status]}>
        {labels[status]}
      </Badge>
    );
  };

  const canCancelReservation = (reservation) => {
    if (reservation.status !== 'active') return false;
    
    const startTime = moment.tz(reservation.start_ts, 'Europe/Gibraltar');
    const now = moment.tz('Europe/Gibraltar');
    const hoursUntilStart = startTime.diff(now, 'hours');
    
    return hoursUntilStart >= 2;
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
            Minhas Reservas
          </h1>
          <p className="text-muted">Gerencie todas as suas reservas</p>
        </Col>
      </Row>

      {error && (
        <Row className="mb-4">
          <Col>
            <Alert variant="danger">{error}</Alert>
          </Col>
        </Row>
      )}

      <Row>
        <Col>
          <Card>
            <Card.Header>
              <h5 className="mb-0">Lista de Reservas</h5>
            </Card.Header>
            <Card.Body className="p-0">
              {reservations.length === 0 ? (
                <div className="text-center py-5">
                  <FaTennisBall size={48} className="text-muted mb-3" />
                  <h5 className="text-muted">Nenhuma reserva encontrada</h5>
                  <p className="text-muted">
                    Você ainda não possui reservas. Que tal criar uma nova?
                  </p>
                </div>
              ) : (
                <Table responsive hover className="mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Court</th>
                      <th>Data/Hora</th>
                      <th>Duração</th>
                      <th>Status</th>
                      <th>PIN</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map((reservation) => (
                      <tr key={reservation.id}>
                        <td>
                          <strong>{reservation.court_name}</strong>
                        </td>
                        <td>
                          <div>
                            <small className="text-muted">Início:</small>
                            <br />
                            {formatDateTime(reservation.start_ts)}
                          </div>
                          <div className="mt-1">
                            <small className="text-muted">Fim:</small>
                            <br />
                            {formatDateTime(reservation.end_ts)}
                          </div>
                        </td>
                        <td>
                          {reservation.duration_hours}h
                        </td>
                        <td>
                          {getStatusBadge(reservation.status)}
                        </td>
                        <td>
                          {reservation.pin ? (
                            <code className="text-primary">{reservation.pin}</code>
                          ) : (
                            <span className="text-muted">-</span>
                          )}
                        </td>
                        <td>
                          <div className="d-flex gap-1">
                            {canCancelReservation(reservation) && (
                              <Button
                                variant="outline-danger"
                                size="sm"
                                onClick={() => handleCancelReservation(reservation.id)}
                                title="Cancelar reserva"
                              >
                                <FaTrash />
                              </Button>
                            )}
                          </div>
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

export default Reservations;
