// src/pages/TournamentDetail.jsx
import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Container, 
  Card, 
  Button, 
  Alert, 
  Row, 
  Col, 
  Badge, 
  ListGroup,
  ProgressBar,
  Spinner,
  Modal,
  Tab,
  Nav
} from 'react-bootstrap';
import { useAuth } from '../auth/useAuth';
import { tournamentService } from '../services/tournamentService';

const TournamentDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [tournament, setTournament] = useState(null);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isRegistered, setIsRegistered] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [actionType, setActionType] = useState(''); // 'register' or 'unregister'

  useEffect(() => {
    loadTournament();
  }, [id, user]);

  const loadTournament = async () => {
    try {
      setLoading(true);
      const data = await tournamentService.getTournament(id);
      setTournament(data);
      
      // Check if current user is registered
      if (user && data.registeredUsers) {
        setIsRegistered(data.registeredUsers.includes(user.uid));
      }
    } catch (err) {
      console.error('Error loading tournament:', err);
      setError('Failed to load tournament details');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    setRegistering(true);
    setError('');
    setSuccess('');

    try {
      const userInfo = {
        displayName: user.displayName || user.email,
        email: user.email,
        photoURL: user.photoURL
      };
      
      const result = await tournamentService.registerForTournament(id, user.uid, userInfo);
      
      if (result.waitlisted) {
        setSuccess('You have been added to the waitlist. You will be notified if a spot opens up.');
      } else {
        setSuccess('Successfully registered for the tournament!');
        setIsRegistered(true);
      }
      
      await loadTournament();
    } catch (err) {
      setError(err.message || 'Failed to register for tournament');
    } finally {
      setRegistering(false);
      setShowConfirmModal(false);
    }
  };

  const handleUnregister = async () => {
    setRegistering(true);
    setError('');
    setSuccess('');

    try {
      await tournamentService.unregisterFromTournament(id, user.uid);
      setSuccess('Successfully unregistered from the tournament');
      setIsRegistered(false);
      await loadTournament();
    } catch (err) {
      setError(err.message || 'Failed to unregister from tournament');
    } finally {
      setRegistering(false);
      setShowConfirmModal(false);
    }
  };

  const handleStartTournament = async () => {
    if (tournament.createdBy !== user?.uid) return;
    
    try {
      await tournamentService.startTournament(id);
      navigate(`/tournament/${id}/bracket`);
    } catch (err) {
      setError(err.message || 'Failed to start tournament');
    }
  };

  const getStatusBadge = (status) => {
    const statusConfig = {
      upcoming: { variant: 'info', label: 'Upcoming' },
      registration_open: { variant: 'success', label: 'Registration Open' },
      in_progress: { variant: 'warning', label: 'In Progress' },
      completed: { variant: 'secondary', label: 'Completed' },
      cancelled: { variant: 'danger', label: 'Cancelled' }
    };
    
    const config = statusConfig[status] || statusConfig.upcoming;
    return <Badge bg={config.variant}>{config.label}</Badge>;
  };

  const getRegistrationProgress = () => {
    const registered = tournament.registeredUsers?.length || 0;
    const max = tournament.maxParticipants || 0;
    const percentage = max > 0 ? (registered / max) * 100 : 0;
    
    return {
      registered,
      max,
      percentage,
      isFull: registered >= max
    };
  };

  const canRegister = () => {
    if (!tournament) return false;
    const deadline = new Date(tournament.registrationDeadline);
    const now = new Date();
    return deadline > now && tournament.status !== 'in_progress' && tournament.status !== 'completed';
  };

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <Spinner animation="border" role="status">
          <span className="visually-hidden">Loading...</span>
        </Spinner>
      </Container>
    );
  }

  if (!tournament) {
    return (
      <Container className="py-5">
        <Alert variant="danger">Tournament not found</Alert>
      </Container>
    );
  }

  const progress = getRegistrationProgress();
  const isCreator = user && tournament.createdBy === user.uid;

  return (
    <Container className="py-4">
      {error && <Alert variant="danger" dismissible onClose={() => setError('')}>{error}</Alert>}
      {success && <Alert variant="success" dismissible onClose={() => setSuccess('')}>{success}</Alert>}

      <Row>
        <Col lg={8}>
          <Card className="shadow-sm mb-4">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start mb-3">
                <div>
                  <h1 className="mb-2">{tournament.name}</h1>
                  <div className="mb-3">
                    {getStatusBadge(tournament.status)}
                    {' '}
                    <Badge bg="secondary">{tournament.format.replace('-', ' ').toUpperCase()}</Badge>
                    {' '}
                    <Badge bg="primary">{tournament.game}</Badge>
                  </div>
                </div>
                {isCreator && (
                  <Button 
                    variant="outline-primary" 
                    onClick={() => navigate(`/tournament/${id}/edit`)}
                  >
                    Edit Tournament
                  </Button>
                )}
              </div>

              <Tab.Container defaultActiveKey="details">
                <Nav variant="tabs" className="mb-3">
                  <Nav.Item>
                    <Nav.Link eventKey="details">Details</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="rules">Rules</Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="participants">
                      Participants ({progress.registered})
                    </Nav.Link>
                  </Nav.Item>
                  {tournament.bracket && (
                    <Nav.Item>
                      <Nav.Link eventKey="bracket">Bracket</Nav.Link>
                    </Nav.Item>
                  )}
                </Nav>

                <Tab.Content>
                  <Tab.Pane eventKey="details">
                    <Row className="mb-3">
                      <Col md={6}>
                        <h5>Tournament Information</h5>
                        <ListGroup variant="flush">
                          <ListGroup.Item className="px-0">
                            <strong>Start Date:</strong> {new Date(tournament.startDate).toLocaleString()}
                          </ListGroup.Item>
                          <ListGroup.Item className="px-0">
                            <strong>Registration Deadline:</strong> {new Date(tournament.registrationDeadline).toLocaleString()}
                          </ListGroup.Item>
                          <ListGroup.Item className="px-0">
                            <strong>Entry Fee:</strong> {tournament.entryFee > 0 ? `$${tournament.entryFee}` : 'Free'}
                          </ListGroup.Item>
                          {tournament.prizePool && (
                            <ListGroup.Item className="px-0">
                              <strong>Prize Pool:</strong> {tournament.prizePool}
                            </ListGroup.Item>
                          )}
                        </ListGroup>
                      </Col>
                      <Col md={6}>
                        <h5>Created By</h5>
                        <p>{tournament.creatorName}</p>
                        {tournament.streamLink && (
                          <>
                            <h5>Stream</h5>
                            <a href={tournament.streamLink} target="_blank" rel="noopener noreferrer">
                              {tournament.streamLink}
                            </a>
                          </>
                        )}
                      </Col>
                    </Row>
                    
                    {tournament.description && (
                      <>
                        <h5>Description</h5>
                        <p className="text-muted">{tournament.description}</p>
                      </>
                    )}
                  </Tab.Pane>

                  <Tab.Pane eventKey="rules">
                    <h5>Tournament Rules</h5>
                    <p className="text-muted" style={{ whiteSpace: 'pre-wrap' }}>
                      {tournament.rules || 'No specific rules have been set for this tournament.'}
                    </p>
                  </Tab.Pane>

                  <Tab.Pane eventKey="participants">
                    <h5 className="mb-3">Registered Participants</h5>
                    {tournament.participants && tournament.participants.length > 0 ? (
                      <ListGroup>
                        {tournament.participants.map((participant, index) => (
                          <ListGroup.Item key={participant.userId}>
                            <div className="d-flex justify-content-between align-items-center">
                              <div>
                                <strong>#{index + 1}</strong> {participant.displayName}
                              </div>
                              <small className="text-muted">
                                Registered {new Date(participant.registeredAt).toLocaleDateString()}
                              </small>
                            </div>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    ) : (
                      <Alert variant="info">No participants registered yet</Alert>
                    )}
                    
                    {tournament.waitlist && tournament.waitlist.length > 0 && (
                      <>
                        <h5 className="mt-4 mb-3">Waitlist</h5>
                        <ListGroup>
                          {tournament.waitlist.map((participant, index) => (
                            <ListGroup.Item key={participant.userId}>
                              <div className="d-flex justify-content-between align-items-center">
                                <div>
                                  <Badge bg="warning" className="me-2">Waitlist #{index + 1}</Badge>
                                  {participant.displayName}
                                </div>
                              </div>
                            </ListGroup.Item>
                          ))}
                        </ListGroup>
                      </>
                    )}
                  </Tab.Pane>

                  {tournament.bracket && (
                    <Tab.Pane eventKey="bracket">
                      <Button 
                        variant="primary" 
                        onClick={() => navigate(`/tournament/${id}/bracket`)}
                      >
                        View Full Bracket
                      </Button>
                    </Tab.Pane>
                  )}
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          <Card className="shadow-sm mb-4">
            <Card.Body>
              <h5 className="mb-3">Registration</h5>
              
              <div className="mb-3">
                <div className="d-flex justify-content-between mb-2">
                  <small>Participants</small>
                  <small>{progress.registered} / {progress.max}</small>
                </div>
                <ProgressBar 
                  now={progress.percentage} 
                  variant={progress.isFull ? 'danger' : 'success'}
                  label={`${Math.round(progress.percentage)}%`}
                />
              </div>

              {user ? (
                <>
                  {isRegistered ? (
                    <div>
                      <Alert variant="success" className="mb-3">
                        You are registered for this tournament
                      </Alert>
                      {canRegister() && (
                        <Button 
                          variant="danger" 
                          className="w-100"
                          onClick={() => {
                            setActionType('unregister');
                            setShowConfirmModal(true);
                          }}
                          disabled={registering}
                        >
                          {registering ? 'Processing...' : 'Unregister'}
                        </Button>
                      )}
                    </div>
                  ) : (
                    <>
                      {canRegister() ? (
                        <Button 
                          variant="success" 
                          className="w-100"
                          onClick={() => {
                            setActionType('register');
                            setShowConfirmModal(true);
                          }}
                          disabled={registering || progress.isFull}
                        >
                          {registering ? 'Processing...' : progress.isFull ? 'Tournament Full' : 'Register Now'}
                        </Button>
                      ) : (
                        <Alert variant="warning">
                          Registration is closed for this tournament
                        </Alert>
                      )}
                    </>
                  )}
                </>
              ) : (
                <Button 
                  variant="primary" 
                  className="w-100"
                  onClick={() => navigate('/login')}
                >
                  Sign in to Register
                </Button>
              )}

              {isCreator && tournament.status === 'upcoming' && progress.registered >= 2 && (
                <Button 
                  variant="warning" 
                  className="w-100 mt-3"
                  onClick={handleStartTournament}
                >
                  Start Tournament
                </Button>
              )}
            </Card.Body>
          </Card>

          {isCreator && (
            <Card className="shadow-sm">
              <Card.Body>
                <h5 className="mb-3">Organizer Actions</h5>
                <div className="d-grid gap-2">
                  <Button 
                    variant="outline-primary"
                    onClick={() => navigate(`/tournament/${id}/manage`)}
                  >
                    Manage Tournament
                  </Button>
                  {tournament.bracket && (
                    <>
                      <Button 
                        variant="outline-success"
                        onClick={() => navigate(`/tournament/${id}/bracket-manage`)}
                      >
                        Manage Bracket
                      </Button>
                      <Button 
                        variant="outline-warning"
                        onClick={() => navigate(`/tournament/${id}/referee`)}
                      >
                        🎮 Referee Dashboard
                      </Button>
                    </>
                  )}
                  <Button 
                    variant="outline-danger"
                    onClick={() => {/* Add cancel tournament logic */}}
                  >
                    Cancel Tournament
                  </Button>
                </div>
              </Card.Body>
            </Card>
          )}
        </Col>
      </Row>

      {/* Confirmation Modal */}
      <Modal show={showConfirmModal} onHide={() => setShowConfirmModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>
            {actionType === 'register' ? 'Confirm Registration' : 'Confirm Unregistration'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {actionType === 'register' ? (
            <>
              <p>Are you sure you want to register for <strong>{tournament.name}</strong>?</p>
              {tournament.entryFee > 0 && (
                <Alert variant="warning">
                  Entry Fee: ${tournament.entryFee}
                </Alert>
              )}
            </>
          ) : (
            <p>Are you sure you want to unregister from <strong>{tournament.name}</strong>? Your spot will be given to someone on the waitlist.</p>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowConfirmModal(false)}>
            Cancel
          </Button>
          <Button 
            variant={actionType === 'register' ? 'success' : 'danger'}
            onClick={actionType === 'register' ? handleRegister : handleUnregister}
            disabled={registering}
          >
            {registering ? 'Processing...' : 'Confirm'}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default TournamentDetail;
