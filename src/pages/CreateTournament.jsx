// src/pages/CreateTournament.jsx
import React, { useState, useEffect } from 'react';
import { Container, Form, Button, Row, Col, Card, Alert, Spinner } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { db } from '../firebase/config';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { tournamentService } from '../services/tournamentService';

// Converts an ISO date string (or Firestore Timestamp) into the
// "YYYY-MM-DDTHH:mm" format required by datetime-local inputs.
const toDateTimeLocal = (value) => {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const CreateTournament = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(isEditMode);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const [tournamentData, setTournamentData] = useState({
    name: '',
    game: '',
    startDate: '',
    registrationDeadline: '',
    maxParticipants: '',
    format: 'single-elimination',
    description: '',
    prizePool: '',
    streamLink: '',
    rules: '',
    isPublic: true,
    entryFee: '0',
    requiresApproval: false
  });

  const [validated, setValidated] = useState(false);

  // Load existing tournament data when editing
  useEffect(() => {
    if (!isEditMode) return;

    let cancelled = false;

    const loadTournament = async () => {
      setInitialLoading(true);
      setError('');
      try {
        const existing = await tournamentService.getTournament(id);

        if (cancelled) return;

        if (!user || existing.createdBy !== user.uid) {
          setError("You don't have permission to edit this tournament.");
          setTimeout(() => navigate(`/tournament/${id}`), 1500);
          return;
        }

        setTournamentData({
          name: existing.name || '',
          game: existing.game || '',
          startDate: toDateTimeLocal(existing.startDate),
          registrationDeadline: toDateTimeLocal(existing.registrationDeadline),
          maxParticipants: existing.maxParticipants ? String(existing.maxParticipants) : '',
          format: existing.format || 'single-elimination',
          description: existing.description || '',
          prizePool: existing.prizePool || '',
          streamLink: existing.streamLink || '',
          rules: existing.rules || '',
          isPublic: existing.isPublic !== undefined ? existing.isPublic : true,
          entryFee: existing.entryFee !== undefined ? String(existing.entryFee) : '0',
          requiresApproval: existing.requiresApproval || false
        });
      } catch (err) {
        console.error('Error loading tournament:', err);
        if (!cancelled) {
          setError('Failed to load tournament. Please try again.');
        }
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    };

    loadTournament();

    return () => { cancelled = true; };
  }, [id, isEditMode, user, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTournamentData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;

    if (form.checkValidity() === false) {
      e.stopPropagation();
      setValidated(true);
      return;
    }

    setLoading(true);
    setError('');

    try {
      if (isEditMode) {
        // Only touch editable fields — leave participants, bracket,
        // status, currentRound, etc. exactly as they are.
        const updates = {
          ...tournamentData,
          maxParticipants: parseInt(tournamentData.maxParticipants),
          entryFee: parseFloat(tournamentData.entryFee),
          startDate: new Date(tournamentData.startDate).toISOString(),
          registrationDeadline: new Date(tournamentData.registrationDeadline).toISOString()
        };

        await tournamentService.updateTournament(id, updates);

        setSuccess(true);
        setTimeout(() => {
          navigate(`/tournament/${id}`);
        }, 1500);
      } else {
        // Create tournament document in Firestore
        const tournamentDoc = {
          ...tournamentData,
          maxParticipants: parseInt(tournamentData.maxParticipants),
          entryFee: parseFloat(tournamentData.entryFee),
          createdBy: user.uid,
          creatorName: user.displayName || user.email,
          createdAt: serverTimestamp(),
          status: 'upcoming', // upcoming, registration_open, in_progress, completed, cancelled
          participants: [],
          registeredUsers: [],
          waitlist: [],
          currentRound: 0,
          bracket: null,
          startDate: new Date(tournamentData.startDate).toISOString(),
          registrationDeadline: new Date(tournamentData.registrationDeadline).toISOString(),
          updatedAt: serverTimestamp()
        };

        const docRef = await addDoc(collection(db, 'tournaments'), tournamentDoc);

        setSuccess(true);

        // Redirect to tournament page after 2 seconds
        setTimeout(() => {
          navigate(`/tournament/${docRef.id}`);
        }, 2000);
      }
    } catch (err) {
      console.error(isEditMode ? 'Error updating tournament:' : 'Error creating tournament:', err);
      setError(isEditMode ? 'Failed to save changes. Please try again.' : 'Failed to create tournament. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const validateDates = () => {
    if (tournamentData.startDate && tournamentData.registrationDeadline) {
      const start = new Date(tournamentData.startDate);
      const deadline = new Date(tournamentData.registrationDeadline);
      return deadline < start;
    }
    return true;
  };

  if (initialLoading) {
    return (
      <Container className="py-5 text-center">
        <Spinner animation="border" role="status" />
        <p className="mt-3">Loading tournament...</p>
      </Container>
    );
  }

  return (
    <Container className="py-5">
      <Row className="justify-content-center">
        <Col md={10}>
          <Card className="shadow-sm">
            <Card.Body className="p-4">
              <h2 className="text-center mb-4">
                {isEditMode ? 'Edit Tournament' : 'Create New Tournament'}
              </h2>

              {error && <Alert variant="danger">{error}</Alert>}
              {success && (
                <Alert variant="success">
                  {isEditMode
                    ? 'Changes saved successfully! Redirecting...'
                    : 'Tournament created successfully! Redirecting...'}
                </Alert>
              )}

              <Form noValidate validated={validated} onSubmit={handleSubmit}>
                <Row>
                  {/* Basic Information */}
                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Tournament Name</Form.Label>
                      <Form.Control
                        required
                        type="text"
                        name="name"
                        value={tournamentData.name}
                        onChange={handleChange}
                        placeholder="Enter tournament name"
                        disabled={loading}
                      />
                      <Form.Control.Feedback type="invalid">
                        Please provide a tournament name.
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Game</Form.Label>
                      <Form.Select
                        required
                        name="game"
                        value={tournamentData.game}
                        onChange={handleChange}
                        disabled={loading}
                      >
                        <option value="">Select a game...</option>
                        <option value="League of Legends">League of Legends</option>
                        <option value="Valorant">Valorant</option>
                        <option value="CS:GO">CS:GO</option>
                        <option value="Dota 2">Dota 2</option>
                        <option value="Overwatch 2">Overwatch 2</option>
                        <option value="Rocket League">Rocket League</option>
                        <option value="Fortnite">Fortnite</option>
                        <option value="Apex Legends">Apex Legends</option>
                        <option value="Call of Duty">Call of Duty</option>
                        <option value="Street Fighter 6">Street Fighter 6</option>
                        <option value="Tekken 8">Tekken 8</option>
                        <option value="Other">Other</option>
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        Please specify the game.
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Start Date & Time</Form.Label>
                      <Form.Control
                        required
                        type="datetime-local"
                        name="startDate"
                        value={tournamentData.startDate}
                        onChange={handleChange}
                        min={new Date().toISOString().slice(0, 16)}
                        disabled={loading}
                      />
                      <Form.Control.Feedback type="invalid">
                        Please select a start date.
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Registration Deadline</Form.Label>
                      <Form.Control
                        required
                        type="datetime-local"
                        name="registrationDeadline"
                        value={tournamentData.registrationDeadline}
                        onChange={handleChange}
                        min={new Date().toISOString().slice(0, 16)}
                        isInvalid={!validateDates()}
                        disabled={loading}
                      />
                      <Form.Control.Feedback type="invalid">
                        {validateDates()
                          ? 'Please select a registration deadline.'
                          : 'Registration deadline must be before the start date.'}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Maximum Participants</Form.Label>
                      <Form.Select
                        required
                        name="maxParticipants"
                        value={tournamentData.maxParticipants}
                        onChange={handleChange}
                        disabled={loading}
                      >
                        <option value="">Select...</option>
                        <option value="8">8 Players</option>
                        <option value="16">16 Players</option>
                        <option value="32">32 Players</option>
                        <option value="64">64 Players</option>
                        <option value="128">128 Players</option>
                        <option value="256">256 Players</option>
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        Please specify the maximum number of participants.
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>

                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Tournament Format</Form.Label>
                      <Form.Select
                        required
                        name="format"
                        value={tournamentData.format}
                        onChange={handleChange}
                        disabled={loading}
                      >
                        <option value="single-elimination">Single Elimination</option>
                        <option value="double-elimination">Double Elimination</option>
                        <option value="round-robin">Round Robin</option>
                        <option value="swiss">Swiss System</option>
                      </Form.Select>
                    </Form.Group>
                  </Col>

                  <Col md={4}>
                    <Form.Group className="mb-3">
                      <Form.Label>Entry Fee ($)</Form.Label>
                      <Form.Control
                        type="number"
                        name="entryFee"
                        value={tournamentData.entryFee}
                        onChange={handleChange}
                        min="0"
                        step="0.01"
                        placeholder="0 for free"
                        disabled={loading}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Prize Pool</Form.Label>
                      <Form.Control
                        type="text"
                        name="prizePool"
                        value={tournamentData.prizePool}
                        onChange={handleChange}
                        placeholder="e.g., $1000 or Gaming Gear"
                        disabled={loading}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={6}>
                    <Form.Group className="mb-3">
                      <Form.Label>Stream Link</Form.Label>
                      <Form.Control
                        type="url"
                        name="streamLink"
                        value={tournamentData.streamLink}
                        onChange={handleChange}
                        placeholder="https://twitch.tv/yourchannel"
                        disabled={loading}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Tournament Description</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={3}
                        name="description"
                        value={tournamentData.description}
                        onChange={handleChange}
                        placeholder="Describe your tournament, skill level requirements, etc."
                        disabled={loading}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={12}>
                    <Form.Group className="mb-3">
                      <Form.Label>Tournament Rules</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={4}
                        name="rules"
                        value={tournamentData.rules}
                        onChange={handleChange}
                        placeholder="Enter tournament rules, match format, banned items, etc."
                        disabled={loading}
                      />
                    </Form.Group>
                  </Col>

                  <Col md={12}>
                    <div className="mb-4">
                      <Form.Check
                        type="checkbox"
                        label="Make tournament public (visible to all users)"
                        name="isPublic"
                        checked={tournamentData.isPublic}
                        onChange={handleChange}
                        disabled={loading}
                        className="mb-2"
                      />
                      <Form.Check
                        type="checkbox"
                        label="Require approval for registrations"
                        name="requiresApproval"
                        checked={tournamentData.requiresApproval}
                        onChange={handleChange}
                        disabled={loading}
                      />
                    </div>
                  </Col>
                </Row>

                <div className="text-center">
                  <Button
                    variant="secondary"
                    className="me-3"
                    onClick={() => navigate(isEditMode ? `/tournament/${id}` : '/tournaments')}
                    disabled={loading}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    type="submit"
                    size="lg"
                    disabled={loading}
                  >
                    {loading
                      ? (isEditMode ? 'Saving...' : 'Creating...')
                      : (isEditMode ? 'Save Changes' : 'Create Tournament')}
                  </Button>
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>
      </Row>
    </Container>
  );
};

export default CreateTournament;