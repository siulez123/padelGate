import React from 'react';
import { Navbar as BSNavbar, Nav, Container, Dropdown } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { FaTennisBall, FaUser, FaSignOutAlt, FaCog } from 'react-icons/fa';

const Navbar = () => {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <BSNavbar bg="primary" variant="dark" expand="lg" className="mb-4">
      <Container>
        <BSNavbar.Brand as={Link} to="/dashboard" className="d-flex align-items-center">
          <FaTennisBall className="me-2" />
          PadelGate
        </BSNavbar.Brand>

        <BSNavbar.Toggle aria-controls="basic-navbar-nav" />
        <BSNavbar.Collapse id="basic-navbar-nav">
          <Nav className="me-auto">
            <Nav.Link as={Link} to="/dashboard">
              Dashboard
            </Nav.Link>
            <Nav.Link as={Link} to="/reservations">
              Minhas Reservas
            </Nav.Link>
            <Nav.Link as={Link} to="/reservations/new">
              Nova Reserva
            </Nav.Link>
            {isAdmin && (
              <>
                <Nav.Link as={Link} to="/admin">
                  Admin
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/users">
                  Usuários
                </Nav.Link>
                <Nav.Link as={Link} to="/admin/logs">
                  Logs
                </Nav.Link>
              </>
            )}
          </Nav>

          <Nav>
            <Dropdown>
              <Dropdown.Toggle variant="outline-light" id="dropdown-basic">
                <FaUser className="me-1" />
                {user?.name}
              </Dropdown.Toggle>

              <Dropdown.Menu>
                <Dropdown.Header>
                  <small className="text-muted">{user?.email}</small>
                  <br />
                  <small className="text-muted">
                    {user?.role === 'admin' ? 'Administrador' : 'Jogador'}
                  </small>
                </Dropdown.Header>
                <Dropdown.Divider />
                <Dropdown.Item onClick={handleLogout}>
                  <FaSignOutAlt className="me-2" />
                  Sair
                </Dropdown.Item>
              </Dropdown.Menu>
            </Dropdown>
          </Nav>
        </BSNavbar.Collapse>
      </Container>
    </BSNavbar>
  );
};

export default Navbar;
