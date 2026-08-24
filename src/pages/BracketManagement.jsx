// src/pages/BracketManagement.jsx
import React, { useState, useEffect } from 'react';
import { Container, Form, Button, Card, Row, Col, Alert, Badge } from 'react-bootstrap';
import Bracket from '../components/tournament/Bracket';

const BracketManagement = () => {
  const [participants, setParticipants] = useState([]);
  const [participantInput, setParticipantInput] = useState('');
  const [isStarted, setIsStarted] = useState(false);
  const [tournamentName, setTournamentName] = useState('New Tournament');
  const [error, setError] = useState('');
  const [isReset, setIsReset] = useState(false);

  // This will force the Bracket component to remount when reset
  useEffect(() => {
    if (isReset) {
      setIsReset(false);
    }
  }, [isReset]);

  const handleAddParticipant = (e) => {
    e.preventDefault();
    if (participantInput.trim()) {
      // Check for duplicate name
      if (participants.includes(participantInput.trim())) {
        setError('Participant names must be unique');
        return;
      }

      setParticipants([...participants, participantInput.trim()]);
      setParticipantInput('');
      setError('');
    }
  };

  const handleRemoveParticipant = (index) => {
    setParticipants(participants.filter((_, i) => i !== index));
  };

  const startTournament = () => {
    if (participants.length >= 4) {
      setIsStarted(true);
    }
  };

  const resetTournament = () => {
    if (window.confirm('Are you sure you want to reset the tournament? All progress will be lost.')) {
      setIsStarted(false);
      setIsReset(true);
    }
  };

  const generateRandomParticipants = () => {
    const sampleNames = [
      'Alex', 'Jordan', 'Taylor', 'Morgan', 'Casey',
      'Riley', 'Jamie', 'Avery', 'Quinn', 'Cameron',
      'Sam', 'Pat', 'Chris', 'Dylan', 'Jesse'
    ];

    // Get random names without duplicates
    const randomNames = [...sampleNames]
      .sort(() => 0.5 - Math.random())
      .slice(0, 8);

    setParticipants(randomNames);
  };

  // Get participants from URL if present (for sharing)
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const urlParticipants = urlParams.get('participants');

      if (urlParticipants) {
        const decodedParticipants = decodeURIComponent(urlParticipants).split(',');
        if (decodedParticipants.length >= 4) {
          setParticipants(decodedParticipants);
          // Auto-start if participants from URL
          setIsStarted(true);
        }
      }
    } catch (error) {
      console.error("Error parsing URL parameters", error);
    }
  }, []);

  // Generate shareable URL for the current tournament
  const getShareableURL = () => {
    if (participants.length < 4) return null;

    const baseURL = window.location.origin + window.location.pathname;
    const urlParams = new URLSearchParams();
    urlParams.set('participants', encodeURIComponent(participants.join(',')));

    return `${baseURL}?${urlParams.toString()}`;
  };

  const copyShareableURL = () => {
    const url = getShareableURL();
    if (url) {
      navigator.clipboard.writeText(url);
      alert('Tournament URL copied to clipboard! You can share this with others.');
    }
  };

  return (
    <Container className="py-4">
      {!isStarted ? (
        <Card className="shadow">
          <Card.Header className="bg-primary text-white">
            <h2 className="mb-0">Tournament Setup</h2>
          </Card.Header>
          <Card.Body>
            <Form>
              <Form.Group className="mb-3">
                <Form.Label>Tournament Name</Form.Label>
                <Form.Control
                  type="text"
                  value={tournamentName}
                  onChange={(e) => setTournamentName(e.target.value)}
                  placeholder="Enter tournament name"
                />
              </Form.Group>
            </Form>

            <Form onSubmit={handleAddParticipant}>
              <Row className="align-items-end mb-3">
                <Col md={6}>
                  <Form.Group>
                    <Form.Label>Add Participant</Form.Label>
                    <Form.Control
                      type="text"
                      value={participantInput}
                      onChange={(e) => setParticipantInput(e.target.value)}
                      placeholder="Enter participant name"
                      isInvalid={!!error}
                    />
                    <Form.Control.Feedback type="invalid">
                      {error}
                    </Form.Control.Feedback>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Button type="submit" variant="primary">
                    Add Participant
                  </Button>
                </Col>
                <Col md={3}>
                  <Button
                    type="button"
                    variant="outline-secondary"
                    onClick={generateRandomParticipants}
                  >
                    Generate Random
                  </Button>
                </Col>
              </Row>
            </Form>

            <Card className="mb-4">
              <Card.Header>
                <div className="d-flex justify-content-between align-items-center">
                  <h5 className="mb-0">Participants</h5>
                  <Badge bg="primary" pill>
                    {participants.length}
                  </Badge>
                </div>
              </Card.Header>
              <Card.Body>
                {participants.length === 0 ? (
                  <div className="text-center text-muted py-4">
                    <p>No participants added yet</p>
                    <small>Add participants using the form above</small>
                  </div>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {participants.map((participant, index) => (
                      <Card key={index} className="participant-card" style={{
                        borderLeft: '3px solid #007bff'
                      }}>
                        <Card.Body className="p-2">
                          <div className="d-flex align-items-center">
                            <span className="me-3">{index + 1}. {participant}</span>
                            <Button
                              variant="link"
                              className="text-danger p-0"
                              onClick={() => handleRemoveParticipant(index)}
                            >
                              ×
                            </Button>
                          </div>
                        </Card.Body>
                      </Card>
                    ))}
                  </div>
                )}
              </Card.Body>
              <Card.Footer className="bg-white">
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    {participants.length < 4 && (
                      <span className="text-danger">
                        <i className="bi bi-exclamation-triangle me-1"></i>
                        Need at least 4 participants
                      </span>
                    )}
                    {participants.length >= 4 && (
                      <span className="text-success">
                        <i className="bi bi-check-circle me-1"></i>
                        Ready to start
                      </span>
                    )}
                  </div>
                  <div>
                    <Button
                      variant="danger"
                      className="me-2"
                      onClick={() => setParticipants([])}
                      disabled={participants.length === 0}
                    >
                      Clear All
                    </Button>
                    <Button
                      variant="success"
                      onClick={startTournament}
                      disabled={participants.length < 4}
                    >
                      Start Tournament
                    </Button>
                  </div>
                </div>
              </Card.Footer>
            </Card>

            <Alert variant="info">
              <Alert.Heading>Tournament Format</Alert.Heading>
              <p>
                This tournament uses a double elimination format. Each participant can lose up to two matches before being eliminated.
              </p>
              <hr />
              <ul className="mb-0">
                <li>Winners bracket: Participants who haven't lost any matches</li>
                <li>Losers bracket: Participants who have lost one match</li>
                <li>Finals: Winners bracket champion vs. Losers bracket champion</li>
                <li>Grand Finals: Championship match</li>
              </ul>
            </Alert>
          </Card.Body>
        </Card>
      ) : (
        <div>
          <Card className="mb-4 shadow">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <h2 className="mb-1">{tournamentName}</h2>
                  <div>
                    <Badge bg="primary" className="me-2">{participants.length} Participants</Badge>
                    <Badge bg="secondary">Double Elimination</Badge>
                  </div>
                </div>
                <div>
                  <Button
                    variant="outline-secondary"
                    className="me-2"
                    onClick={copyShareableURL}
                    disabled={!getShareableURL()}
                  >
                    Share Tournament
                  </Button>
                  <Button variant="outline-danger" className="me-2" onClick={resetTournament}>
                    Reset Tournament
                  </Button>
                  <Button variant="outline-primary" onClick={() => setIsStarted(false)}>
                    Edit Participants
                  </Button>
                </div>
              </div>
            </Card.Body>
          </Card>

          {!isReset && <Bracket participants={participants} />}
        </div>
      )}
    </Container>
  );
};

export default BracketManagement;