import React from 'react';
import { Container, Spinner } from 'react-bootstrap';

const LoadingSpinner = () => {
  return (
    <Container className="d-flex justify-content-center align-items-center min-vh-100">
      <div className="text-center">
        <Spinner animation="border" variant="primary" size="lg" />
        <div className="mt-3">
          <p className="text-muted">Carregando...</p>
        </div>
      </div>
    </Container>
  );
};

export default LoadingSpinner;
