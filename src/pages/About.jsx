import React from 'react';
import { Container, Row, Col, Card } from 'react-bootstrap';

const About = () => {
  return (
    <Container className="py-5">
      <Row className="mb-5">
        <Col>
          <h1 className="text-center mb-4">About TournamentHub</h1>
          <p className="lead text-center">
            The ultimate platform for organizing and streaming gaming tournaments
          </p>
        </Col>
      </Row>

      <Row className="mb-5">
        <Col md={6} className="mb-4">
          <h2>Our Mission</h2>
          <p>
            At TournamentHub, we're dedicated to making tournament organization accessible
            to everyone. Whether you're running a local community event or a major
            championship, our platform provides the tools you need to succeed.
          </p>
        </Col>
        <Col md={6} className="mb-4">
          <h2>Why Choose Us</h2>
          <ul className="list-unstyled">
            <li className="mb-2">✓ Easy-to-use tournament management tools</li>
            <li className="mb-2">✓ Professional streaming integration</li>
            <li className="mb-2">✓ Real-time bracket updates</li>
            <li className="mb-2">✓ Community-focused features</li>
          </ul>
        </Col>
      </Row>

      <Row>
        <Col>
          <h2 className="text-center mb-4">Contact Us</h2>
          <Card className="p-4">
            <Row>
              <Col md={6} className="mb-4 mb-md-0">
                <h4>General Inquiries</h4>
                <p>Email: info@tournamenthub.com</p>
                <p>Phone: (555) 123-4567</p>
              </Col>
              <Col md={6}>
                <h4>Support</h4>
                <p>Email: support@tournamenthub.com</p>
                <p>Hours: Monday - Friday, 9AM - 6PM EST</p>
              </Col>
            </Row>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default About;