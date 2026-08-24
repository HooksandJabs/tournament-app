// src/pages/Dashboard.jsx
import React from 'react';
import { Container, Card, Row, Col, Button, Alert } from 'react-bootstrap';
import { useAuth } from '../auth/useAuth';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <Container className="mt-4">
      <h1 className="mb-4">Dashboard</h1>

      <Alert variant="success">
        Welcome back, {user?.displayName || user?.email || 'User'}!
      </Alert>

      <Row className="mb-4">
        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>Profile Information</Card.Title>
              <Card.Text>
                <strong>Email:</strong> {user?.email}<br />
                <strong>Name:</strong> {user?.displayName || 'Not set'}<br />
                <strong>User ID:</strong> {user?.uid?.substring(0, 8)}...<br />
                <strong>Email Verified:</strong> {user?.emailVerified ? 'Yes' : 'No'}
              </Card.Text>
              <Button
                variant="primary"
                onClick={() => navigate('/ProfileSettings')}
              >
                Edit Profile
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>My Tournaments</Card.Title>
              <Card.Text>
                You haven't created any tournaments yet.
              </Card.Text>
              <Button
                variant="success"
                onClick={() => navigate('/create')}
              >
                Create Tournament
              </Button>
            </Card.Body>
          </Card>
        </Col>

        <Col md={4}>
          <Card>
            <Card.Body>
              <Card.Title>Quick Actions</Card.Title>
              <div className="d-grid gap-2">
                <Button
                  variant="outline-primary"
                  onClick={() => navigate('/tournaments')}
                >
                  Browse Tournaments
                </Button>
                <Button
                  variant="outline-secondary"
                  onClick={() => navigate('/structure')}
                >
                  Tournament Structure
                </Button>
                <Button
                  variant="outline-info"
                  onClick={() => navigate('/streamsetup')}
                >
                  Stream Setup
                </Button>
              </div>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      <Row>
        <Col>
          <Card>
            <Card.Body>
              <Card.Title>Recent Activity</Card.Title>
              <Card.Text className="text-muted">
                No recent activity to display. Start by creating or joining a tournament!
              </Card.Text>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
