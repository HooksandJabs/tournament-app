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
  Nav,
  Form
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
  const [isOnWaitlist, setIsOnWaitlist] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [actionType, setActionType] = useState(''); // 'register' or 'unregister'
  const [registrationStatus, setRegistrationStatus] = useState({ canRegister: false, reason: '' });

  // Registration form fields (preliminary questions)
  const [registrationForm, setRegistrationForm] = useState({
    availableDate: '',
    availableTime: '',
    console: ''
  });
  const [formErrors, setFormErrors] = useState({});

  useEffect(() => {
    loadTournament();
  }, [id, user]);

  const loadTournament = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await tournamentService.getTournament(id);
      setTournament(data);

      // Check if current user is registered or on waitlist
      if (user) {
        const registered = data.registeredUsers?.includes(user.uid) || false;
        const waitlisted = data.waitlist?.some(w => w.userId === user.uid) || false;
        setIsRegistered(registered);
        setIsOnWaitlist(waitlisted);

        // Check registration eligibility
        const status = tournamentService.canRegisterForTournament(data, user.uid);
        setRegistrationStatus(status);
      }
    } catch (err) {
      console.error('Error loading tournament:', err);
      setError('Failed to load tournament details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const validateRegistrationForm = () => {
    const errors = {};

    if (!registrationForm.availableDate) {
      errors.availableDate = 'Please select what date you are available';
    }
    if (!registrationForm.availableTime) {
      errors.availableTime = 'Please select what time you are available';
    }
    if (!registrationForm.console) {
      errors.console = 'Please select your gaming platform';
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleRegistrationFormChange = (e) => {
    const { name, value } = e.target;
    setRegistrationForm(prev => ({
      ...prev,
      [name]: value
    }));
    // Clear error when user starts typing
    if (formErrors[name]) {
      setFormErrors(prev => ({
        ...prev,
        [name]: ''
      }));
    }
  };

  const handleRegister = async () => {
    if (!user) {
      navigate('/login', { state: { returnUrl: `/tournament/${id}` } });
      return;
    }

    // Validate form before proceeding
    if (!validateRegistrationForm()) {
      return;
    }

    setRegistering(true);
    setError('');
    setSuccess('');

    try {
      const userInfo = {
        displayName: user.displayName || user.email?.split('@')[0] || 'Anonymous',
        email: user.email || '',
        photoURL: user.photoURL || '',
        twitchUsername: user.twitchUsername || '',
        // Include registration form data
        availableDate: registrationForm.availableDate,
        availableTime: registrationForm.availableTime,
        console: registrationForm.console
      };

      const result = await tournamentService.registerForTournament(id, user.uid, userInfo);

      if (result.waitlisted) {
        setSuccess('You have been added to the waitlist! You will be moved to the main roster if a spot opens up.');
        setIsOnWaitlist(true);
      } else {
        setSuccess('Successfully registered for the tournament! You are now a participant.');
        setIsRegistered(true);
      }

      // Reset form
      setRegistrationForm({
        availableDate: '',
        availableTime: '',
        console: ''
      });

      // Reload tournament to get updated participant list
      await loadTournament();
    } catch (err) {
      console.error('Registration error:', err);
      setError(err.message || 'Failed to register for tournament. Please try again.');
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
      setSuccess('Successfully unregistered from the tournament.');
      setIsRegistered(false);
      setIsOnWaitlist(false);

      // Reload tournament to get updated participant list
      await loadTournament();
    } catch (err) {
      console.error('Unregistration error:', err);
      setError(err.message || 'Failed to unregister from tournament. Please try again.');
    } finally {
      setRegistering(false);
      setShowConfirmModal(false);
    }
  };

  const handleStartTournament = async () => {
    if (tournament.createdBy !== user?.uid) return;

    try {
      setError('');
      await tournamentService.startTournament(id);
      setSuccess('Tournament started! Bracket has been generated.');
      await loadTournament();

      // Navigate to bracket after a short delay
      setTimeout(() => {
        navigate(`/tournament/${id}/bracket`);
      }, 1500);
    } catch (err) {
      console.error('Error starting tournament:', err);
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

  const isActiveTournament = () => {
    if (!tournament) return false;

    // Check by status
    const activeStatuses = ['upcoming', 'registration_open', 'in_progress'];
    if (activeStatuses.includes(tournament.status)) return true;

    // Check by date - if end date hasn't passed
    if (tournament.endDate) {
      const endDate = new Date(tournament.endDate);
      if (endDate >= new Date()) return true;
    }

    return false;
  };

  const isHistoricalTournament = () => {
    if (!tournament) return false;

    // Check by status
    if (['completed', 'cancelled'].includes(tournament.status)) return true;

    // Check by date
    if (tournament.endDate) {
      const endDate = new Date(tournament.endDate);
      if (endDate < new Date()) return true;
    }

    return false;
  };

  const canRegister = () => {
    if (!tournament) return false;
    if (!user) return false;

    // Can't register if already registered or on waitlist
    if (isRegistered || isOnWaitlist) return false;

    // Check registration deadline
    if (tournament.registrationDeadline) {
      const deadline = new Date(tournament.registrationDeadline);
      if (new Date() > deadline) return false;
    }

    // Can't register for completed/cancelled/in_progress tournaments
    if (['in_progress', 'completed', 'cancelled'].includes(tournament.status)) {
      return false;
    }

    return true;
  };

  const canUnregister = () => {
    if (!tournament) return false;
    if (!user) return false;
    if (!isRegistered && !isOnWaitlist) return false;

    // Can't unregister from in_progress or completed tournaments
    if (['in_progress', 'completed'].includes(tournament.status)) {
      return false;
    }

    return true;
  };

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="text-center">
          <Spinner animation="border" role="status" variant="primary" />
          <p className="mt-3 text-muted">Loading tournament details...</p>
        </div>
      </Container>
    );
  }

  if (!tournament) {
    return (
      <Container className="py-5">
        <Alert variant="danger">
          <Alert.Heading>Tournament Not Found</Alert.Heading>
          <p>The tournament you're looking for doesn't exist or has been removed.</p>
          <hr />
          <Button variant="outline-danger" onClick={() => navigate('/tournaments')}>
            Back to Tournaments
          </Button>
        </Alert>
      </Container>
    );
  }

  const progress = getRegistrationProgress();
  const isCreator = user && tournament.createdBy === user.uid;
  const isHistorical = isHistoricalTournament();

  return (
    <Container className="py-4">
      {/* Historical Tournament Banner */}
      {isHistorical && (
        <Alert variant="secondary" className="mb-4">
          <Alert.Heading>
            <i className="bi bi-archive me-2"></i>
            Historical Tournament
          </Alert.Heading>
          <p className="mb-0">
            This tournament has ended. You can view the results and bracket below.
          </p>
        </Alert>
      )}

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          <i className="bi bi-exclamation-triangle me-2"></i>
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" dismissible onClose={() => setSuccess('')}>
          <i className="bi bi-check-circle me-2"></i>
          {success}
        </Alert>
      )}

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
                    <Badge bg="secondary">{(tournament.format || 'single-elimination').replace('-', ' ').toUpperCase()}</Badge>
                    {' '}
                    <Badge bg="primary">{tournament.game}</Badge>
                    {isHistorical && <Badge bg="dark" className="ms-2">Archived</Badge>}
                  </div>
                </div>
                {isCreator && !isHistorical && (
                  <Button
                    variant="outline-primary"
                    onClick={() => navigate(`/tournament/${id}/edit`)}
                  >
                    <i className="bi bi-pencil me-2"></i>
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
                        <h6 className="text-muted">Schedule</h6>
                        <p>
                          <strong>Start:</strong> {tournament.startDate ?
                            new Date(tournament.startDate).toLocaleString() :
                            'TBA'}
                        </p>
                        {tournament.endDate && (
                          <p>
                            <strong>End:</strong> {new Date(tournament.endDate).toLocaleString()}
                          </p>
                        )}
                        {tournament.registrationDeadline && (
                          <p>
                            <strong>Registration Deadline:</strong>{' '}
                            {new Date(tournament.registrationDeadline).toLocaleString()}
                            {new Date(tournament.registrationDeadline) < new Date() && (
                              <Badge bg="danger" className="ms-2">Closed</Badge>
                            )}
                          </p>
                        )}
                      </Col>
                      <Col md={6}>
                        {(tournament.prizePool || tournament.entryFee > 0) && (
                          <>
                            <h6 className="text-muted">Prize & Entry</h6>
                            {tournament.prizePool && (
                              <p><strong>Prize Pool:</strong> {tournament.prizePool}</p>
                            )}
                            <p>
                              <strong>Entry Fee:</strong>{' '}
                              {tournament.entryFee > 0 ?
                                `$${tournament.entryFee}` :
                                <Badge bg="success">FREE</Badge>}
                            </p>
                          </>
                        )}
                        {tournament.champion && (
                          <>
                            <h6 className="text-muted">Champion</h6>
                            <p>
                              <Badge bg="warning" className="me-2">
                                <i className="bi bi-trophy me-1"></i>
                                Winner
                              </Badge>
                              {tournament.participants?.find(p => p.userId === tournament.champion)?.displayName || 'Unknown'}
                            </p>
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
                    <h5 className="mb-3">
                      Registered Participants ({progress.registered}/{progress.max})
                    </h5>
                    {tournament.participants && tournament.participants.length > 0 ? (
                      <ListGroup>
                        {tournament.participants.map((participant, index) => (
                          <ListGroup.Item key={participant.userId} className="d-flex justify-content-between align-items-center">
                            <div>
                              <strong className="me-2">#{index + 1}</strong>
                              {participant.photoURL && (
                                <img
                                  src={participant.photoURL}
                                  alt=""
                                  style={{ width: 24, height: 24, borderRadius: '50%', marginRight: 8 }}
                                />
                              )}
                              {participant.displayName}
                              {participant.userId === user?.uid && (
                                <Badge bg="primary" className="ms-2">You</Badge>
                              )}
                              {participant.twitchUsername && (
                                <Badge bg="purple" className="ms-2" style={{ backgroundColor: '#9146FF' }}>
                                  <i className="bi bi-twitch me-1"></i>
                                  {participant.twitchUsername}
                                </Badge>
                              )}
                              {participant.console && (
                                <Badge bg="dark" className="ms-2">
                                  <i className="bi bi-controller me-1"></i>
                                  {participant.console}
                                </Badge>
                              )}
                            </div>
                            <div className="text-end">
                              {participant.availableDate && participant.availableTime && (
                                <small className="text-muted d-block">
                                  <i className="bi bi-calendar-check me-1"></i>
                                  Available: {new Date(participant.availableDate).toLocaleDateString()} at {participant.availableTime}
                                </small>
                              )}
                              <small className="text-muted">
                                Registered {new Date(participant.registeredAt).toLocaleDateString()}
                              </small>
                            </div>
                          </ListGroup.Item>
                        ))}
                      </ListGroup>
                    ) : (
                      <Alert variant="info">
                        <i className="bi bi-info-circle me-2"></i>
                        No participants registered yet. Be the first to join!
                      </Alert>
                    )}

                    {tournament.waitlist && tournament.waitlist.length > 0 && (
                      <>
                        <h5 className="mt-4 mb-3">
                          <i className="bi bi-clock me-2"></i>
                          Waitlist ({tournament.waitlist.length})
                        </h5>
                        <ListGroup>
                          {tournament.waitlist.map((participant, index) => (
                            <ListGroup.Item key={participant.userId} className="d-flex justify-content-between align-items-center">
                              <div>
                                <Badge bg="warning" className="me-2">#{index + 1}</Badge>
                                {participant.displayName}
                                {participant.userId === user?.uid && (
                                  <Badge bg="primary" className="ms-2">You</Badge>
                                )}
                              </div>
                              <small className="text-muted">Waiting</small>
                            </ListGroup.Item>
                          ))}
                        </ListGroup>
                      </>
                    )}
                  </Tab.Pane>

                  {tournament.bracket && (
                    <Tab.Pane eventKey="bracket">
                      <div className="text-center py-4">
                        <h5 className="mb-3">Tournament Bracket</h5>
                        <p className="text-muted mb-4">
                          {tournament.bracket.champion ?
                            'Tournament has concluded! View the final results.' :
                            'View live bracket and match results.'}
                        </p>
                        <Button
                          variant="primary"
                          size="lg"
                          onClick={() => navigate(`/tournament/${id}/bracket`)}
                        >
                          <i className="bi bi-diagram-3 me-2"></i>
                          View Full Bracket
                        </Button>
                      </div>
                    </Tab.Pane>
                  )}
                </Tab.Content>
              </Tab.Container>
            </Card.Body>
          </Card>
        </Col>

        <Col lg={4}>
          {/* Registration Card - Only show for active tournaments */}
          {!isHistorical && (
            <Card className="shadow-sm mb-4">
              <Card.Body>
                <h5 className="mb-3">
                  <i className="bi bi-person-plus me-2"></i>
                  Registration
                </h5>

                <div className="mb-3">
                  <div className="d-flex justify-content-between mb-2">
                    <small>Participants</small>
                    <small className={progress.isFull ? 'text-danger fw-bold' : ''}>
                      {progress.registered} / {progress.max}
                    </small>
                  </div>
                  <ProgressBar
                    now={progress.percentage}
                    variant={progress.isFull ? 'danger' : 'success'}
                    label={`${Math.round(progress.percentage)}%`}
                  />
                  {progress.isFull && (
                    <small className="text-danger d-block mt-1">
                      Tournament is full - Join waitlist
                    </small>
                  )}
                </div>

                {user ? (
                  <>
                    {isRegistered ? (
                      <div>
                        <Alert variant="success" className="mb-3">
                          <i className="bi bi-check-circle me-2"></i>
                          You are registered for this tournament!
                        </Alert>
                        {canUnregister() && (
                          <Button
                            variant="outline-danger"
                            className="w-100"
                            onClick={() => {
                              setActionType('unregister');
                              setShowConfirmModal(true);
                            }}
                            disabled={registering}
                          >
                            {registering ? (
                              <>
                                <Spinner size="sm" className="me-2" />
                                Processing...
                              </>
                            ) : (
                              <>
                                <i className="bi bi-x-circle me-2"></i>
                                Unregister
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    ) : isOnWaitlist ? (
                      <div>
                        <Alert variant="warning" className="mb-3">
                          <i className="bi bi-clock me-2"></i>
                          You are on the waitlist
                        </Alert>
                        {canUnregister() && (
                          <Button
                            variant="outline-danger"
                            className="w-100"
                            onClick={() => {
                              setActionType('unregister');
                              setShowConfirmModal(true);
                            }}
                            disabled={registering}
                          >
                            {registering ? 'Processing...' : 'Leave Waitlist'}
                          </Button>
                        )}
                      </div>
                    ) : (
                      <>
                        {canRegister() ? (
                          <Button
                            variant="success"
                            className="w-100"
                            size="lg"
                            onClick={() => {
                              setActionType('register');
                              setShowConfirmModal(true);
                            }}
                            disabled={registering}
                          >
                            {registering ? (
                              <>
                                <Spinner size="sm" className="me-2" />
                                Processing...
                              </>
                            ) : progress.isFull ? (
                              <>
                                <i className="bi bi-clock me-2"></i>
                                Join Waitlist
                              </>
                            ) : (
                              <>
                                <i className="bi bi-person-plus me-2"></i>
                                Register Now
                              </>
                            )}
                          </Button>
                        ) : (
                          <Alert variant="warning">
                            <i className="bi bi-info-circle me-2"></i>
                            {registrationStatus.reason || 'Registration is closed for this tournament'}
                          </Alert>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <div>
                    <Alert variant="info" className="mb-3">
                      Sign in to register for this tournament
                    </Alert>
                    <Button
                      variant="primary"
                      className="w-100"
                      onClick={() => navigate('/login', { state: { returnUrl: `/tournament/${id}` } })}
                    >
                      <i className="bi bi-box-arrow-in-right me-2"></i>
                      Sign in to Register
                    </Button>
                  </div>
                )}

                {isCreator && tournament.status === 'upcoming' && progress.registered >= 2 && (
                  <Button
                    variant="warning"
                    className="w-100 mt-3"
                    onClick={handleStartTournament}
                  >
                    <i className="bi bi-play-fill me-2"></i>
                    Start Tournament ({progress.registered} participants)
                  </Button>
                )}
              </Card.Body>
            </Card>
          )}

          {/* Results Card - Only show for historical tournaments */}
          {isHistorical && tournament.bracket?.champion && (
            <Card className="shadow-sm mb-4 border-warning">
              <Card.Header className="bg-warning text-dark">
                <h5 className="mb-0">
                  <i className="bi bi-trophy me-2"></i>
                  Tournament Results
                </h5>
              </Card.Header>
              <Card.Body>
                <div className="text-center py-3">
                  <div className="display-1 mb-2">🏆</div>
                  <h4>Champion</h4>
                  <p className="lead">
                    {tournament.participants?.find(p => p.userId === tournament.bracket.champion)?.displayName || 'Unknown'}
                  </p>
                </div>
                <Button
                  variant="outline-primary"
                  className="w-100"
                  onClick={() => navigate(`/tournament/${id}/bracket`)}
                >
                  View Final Bracket
                </Button>
              </Card.Body>
            </Card>
          )}

          {/* Organizer Actions */}
          {isCreator && (
            <Card className="shadow-sm">
              <Card.Body>
                <h5 className="mb-3">
                  <i className="bi bi-gear me-2"></i>
                  Organizer Actions
                </h5>
                <div className="d-grid gap-2">
                  <Button
                    variant="outline-primary"
                    onClick={() => navigate(`/tournament/${id}/manage`)}
                  >
                    <i className="bi bi-sliders me-2"></i>
                    Manage Tournament
                  </Button>
                  {tournament.bracket && (
                    <Button
                      variant="outline-success"
                      onClick={() => navigate(`/tournament/${id}/bracket-manage`)}
                    >
                      <i className="bi bi-diagram-3 me-2"></i>
                      Manage Bracket
                    </Button>
                  )}
                  {!isHistorical && (
                    <Button
                      variant="outline-danger"
                      onClick={() => {/* Add cancel tournament logic */}}
                    >
                      <i className="bi bi-x-circle me-2"></i>
                      Cancel Tournament
                    </Button>
                  )}
                </div>
              </Card.Body>
            </Card>
          )}
        </Col>
      </Row>

      {/* Confirmation Modal */}
      <Modal show={showConfirmModal} onHide={() => setShowConfirmModal(false)} centered size="lg">
        <Modal.Header closeButton>
          <Modal.Title>
            {actionType === 'register' ? (
              <>
                <i className="bi bi-person-plus me-2"></i>
                Tournament Registration
              </>
            ) : (
              <>
                <i className="bi bi-person-dash me-2"></i>
                Confirm Unregistration
              </>
            )}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {actionType === 'register' ? (
            <>
              <p className="mb-4">
                You are registering for <strong>{tournament.name}</strong>.
                Please answer the following questions to complete your registration.
              </p>

              {progress.isFull && (
                <Alert variant="warning" className="mb-4">
                  <i className="bi bi-info-circle me-2"></i>
                  The tournament is full. You will be added to the waitlist.
                </Alert>
              )}

              {tournament.entryFee > 0 && (
                <Alert variant="info" className="mb-4">
                  <strong>Entry Fee:</strong> ${tournament.entryFee}
                </Alert>
              )}

              {/* Registration Questions */}
              <Form>
                <Form.Group className="mb-3">
                  <Form.Label>
                    <i className="bi bi-calendar-event me-2"></i>
                    What date are you available to compete? <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="date"
                    name="availableDate"
                    value={registrationForm.availableDate}
                    onChange={handleRegistrationFormChange}
                    isInvalid={!!formErrors.availableDate}
                    min={new Date().toISOString().split('T')[0]}
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.availableDate}
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>
                    <i className="bi bi-clock me-2"></i>
                    What time are you available to compete? <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    type="time"
                    name="availableTime"
                    value={registrationForm.availableTime}
                    onChange={handleRegistrationFormChange}
                    isInvalid={!!formErrors.availableTime}
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.availableTime}
                  </Form.Control.Feedback>
                </Form.Group>

                <Form.Group className="mb-3">
                  <Form.Label>
                    <i className="bi bi-controller me-2"></i>
                    What console/platform are you using to compete? <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Select
                    name="console"
                    value={registrationForm.console}
                    onChange={handleRegistrationFormChange}
                    isInvalid={!!formErrors.console}
                  >
                    <option value="">Select your platform...</option>
                    <option value="PlayStation 5">PlayStation 5</option>
                    <option value="PlayStation 4">PlayStation 4</option>
                    <option value="Xbox Series X|S">Xbox Series X|S</option>
                    <option value="Xbox One">Xbox One</option>
                    <option value="Nintendo Switch">Nintendo Switch</option>
                    <option value="PC">PC</option>
                    <option value="Mobile">Mobile</option>
                    <option value="Other">Other</option>
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {formErrors.console}
                  </Form.Control.Feedback>
                </Form.Group>
              </Form>

              <p className="text-muted small mb-0 mt-4">
                <i className="bi bi-info-circle me-2"></i>
                By registering, you agree to participate in the tournament and follow all rules set by the organizer.
              </p>
            </>
          ) : (
            <>
              <p>Are you sure you want to unregister from <strong>{tournament.name}</strong>?</p>
              {isRegistered && tournament.waitlist?.length > 0 && (
                <Alert variant="info">
                  <i className="bi bi-info-circle me-2"></i>
                  Your spot will be given to the next person on the waitlist.
                </Alert>
              )}
            </>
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
            {registering ? (
              <>
                <Spinner size="sm" className="me-2" />
                Processing...
              </>
            ) : actionType === 'register' ? (
              <>
                <i className="bi bi-check-circle me-2"></i>
                Complete Registration
              </>
            ) : (
              'Confirm'
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
};

export default TournamentDetail;
