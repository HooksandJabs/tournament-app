// src/pages/Tournaments.jsx
import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Card, 
  Row, 
  Col, 
  Button, 
  Badge, 
  Form, 
  InputGroup,
  Spinner,
  Alert,
  Nav,
  Tab
} from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { tournamentService } from '../services/tournamentService';

const Tournaments = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [activeTournaments, setActiveTournaments] = useState([]);
  const [historicalTournaments, setHistoricalTournaments] = useState([]);
  const [myTournaments, setMyTournaments] = useState([]);
  const [registeredTournaments, setRegisteredTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGame, setFilterGame] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [activeTab, setActiveTab] = useState('active');

  useEffect(() => {
    loadTournaments();
  }, [user]);

  const loadTournaments = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Load all tournaments and categorize them
      const allTournaments = await tournamentService.getAllTournaments(100);
      
      const now = new Date();
      const active = [];
      const historical = [];
      
      allTournaments.forEach(tournament => {
        const endDate = tournament.endDate ? new Date(tournament.endDate) : null;
        const isCompletedStatus = ['completed', 'cancelled'].includes(tournament.status);
        const isPastEndDate = endDate && endDate < now;
        
        if (isCompletedStatus || isPastEndDate) {
          historical.push(tournament);
        } else {
          active.push(tournament);
        }
      });
      
      // Sort active by start date (upcoming first)
      active.sort((a, b) => {
        const dateA = new Date(a.startDate || 0);
        const dateB = new Date(b.startDate || 0);
        return dateA - dateB;
      });
      
      // Sort historical by end date (most recent first)
      historical.sort((a, b) => {
        const dateA = new Date(a.endDate || a.createdAt?.toDate?.() || 0);
        const dateB = new Date(b.endDate || b.createdAt?.toDate?.() || 0);
        return dateB - dateA;
      });
      
      setActiveTournaments(active);
      setHistoricalTournaments(historical);
      
      // Load user-specific tournaments if logged in
      if (user) {
        try {
          const [created, registered] = await Promise.all([
            tournamentService.getUserTournaments(user.uid),
            tournamentService.getUserRegistrations(user.uid)
          ]);
          setMyTournaments(created);
          setRegisteredTournaments(registered);
        } catch (userError) {
          console.warn('Error loading user tournaments:', userError);
        }
      }
    } catch (err) {
      console.error('Error loading tournaments:', err);
      setError('Failed to load tournaments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getFilteredTournaments = () => {
    let filtered = [];
    
    // Select tournaments based on active tab
    switch (activeTab) {
      case 'active':
        filtered = activeTournaments;
        break;
      case 'historical':
        filtered = historicalTournaments;
        break;
      case 'my':
        filtered = myTournaments;
        break;
      case 'registered':
        filtered = registeredTournaments;
        break;
      default:
        filtered = activeTournaments;
    }
    
    // Apply search filter
    if (searchTerm) {
      const search = searchTerm.toLowerCase();
      filtered = filtered.filter(t => 
        t.name?.toLowerCase().includes(search) ||
        t.game?.toLowerCase().includes(search) ||
        t.description?.toLowerCase().includes(search)
      );
    }
    
    // Apply game filter
    if (filterGame !== 'all') {
      filtered = filtered.filter(t => t.game === filterGame);
    }
    
    // Apply status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter(t => t.status === filterStatus);
    }
    
    return filtered;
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

  const getUniqueGames = () => {
    const games = new Set();
    [...activeTournaments, ...historicalTournaments].forEach(t => {
      if (t.game) games.add(t.game);
    });
    return Array.from(games).sort();
  };

  const TournamentCard = ({ tournament, isHistorical = false }) => {
    const participantCount = tournament.registeredUsers?.length || 0;
    const maxParticipants = tournament.maxParticipants || 0;
    const isFull = participantCount >= maxParticipants;
    const hasChampion = tournament.bracket?.champion;
    
    // Check if user is registered
    const isUserRegistered = user && tournament.registeredUsers?.includes(user.uid);
    
    return (
      <Card 
        className={`h-100 shadow-sm tournament-card ${isHistorical ? 'border-secondary' : ''}`} 
        style={{ cursor: 'pointer', opacity: isHistorical ? 0.9 : 1 }}
      >
        <Card.Body onClick={() => navigate(`/tournament/${tournament.id}`)}>
          <div className="d-flex justify-content-between align-items-start mb-2">
            <h5 className="card-title mb-1" style={{ flex: 1 }}>{tournament.name}</h5>
            <div className="ms-2">
              {getStatusBadge(tournament.status)}
            </div>
          </div>
          
          <div className="mb-3">
            <Badge bg="primary" className="me-2">{tournament.game}</Badge>
            <Badge bg="secondary">{(tournament.format || 'single-elimination').replace('-', ' ').toUpperCase()}</Badge>
            {isUserRegistered && <Badge bg="success" className="ms-2">Registered</Badge>}
          </div>
          
          <p className="text-muted small mb-2">
            {tournament.description ? 
              (tournament.description.length > 100 ? 
                tournament.description.substring(0, 100) + '...' : 
                tournament.description) : 
              'No description available'}
          </p>
          
          <div className="mt-auto">
            <div className="d-flex justify-content-between mb-2">
              <small className="text-muted">
                <i className="bi bi-calendar me-1"></i>
                {tournament.startDate ? 
                  new Date(tournament.startDate).toLocaleDateString() : 
                  'TBA'}
              </small>
              <small className={isFull ? 'text-danger' : 'text-success'}>
                <i className="bi bi-people me-1"></i>
                {participantCount}/{maxParticipants || '∞'}
              </small>
            </div>
            
            {hasChampion && (
              <div className="mb-2">
                <Badge bg="warning" className="w-100 py-2">
                  <i className="bi bi-trophy me-1"></i>
                  Champion: {tournament.participants?.find(p => p.userId === tournament.bracket.champion)?.displayName || 'Unknown'}
                </Badge>
              </div>
            )}
            
            {tournament.prizePool && (
              <div className="mb-2">
                <small className="text-muted">
                  <i className="bi bi-trophy me-1"></i>
                  Prize: {tournament.prizePool}
                </small>
              </div>
            )}
            
            <div className="d-flex justify-content-between align-items-center">
              <small className="text-muted">
                By: {tournament.creatorName || 'Unknown'}
              </small>
              {tournament.entryFee > 0 ? (
                <Badge bg="warning" text="dark">Entry: ${tournament.entryFee}</Badge>
              ) : (
                <Badge bg="success">FREE</Badge>
              )}
            </div>
          </div>
        </Card.Body>
      </Card>
    );
  };

  if (loading) {
    return (
      <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="text-center">
          <Spinner animation="border" role="status" variant="primary" />
          <p className="mt-3 text-muted">Loading tournaments...</p>
        </div>
      </Container>
    );
  }

  const filteredTournaments = getFilteredTournaments();

  return (
    <Container className="py-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="mb-1">Tournaments</h1>
          <p className="text-muted mb-0">
            {activeTournaments.length} active • {historicalTournaments.length} completed
          </p>
        </div>
        {user && (
          <Button 
            variant="success" 
            size="lg"
            onClick={() => navigate('/create')}
          >
            <i className="bi bi-plus-circle me-2"></i>
            Create Tournament
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')}>
          <i className="bi bi-exclamation-triangle me-2"></i>
          {error}
        </Alert>
      )}

      <Card className="shadow-sm">
        {/* Main Navigation Tabs */}
        <Card.Header className="bg-white">
          <Tab.Container activeKey={activeTab} onSelect={(k) => setActiveTab(k)}>
            <Nav variant="tabs" className="border-bottom-0">
              <Nav.Item>
                <Nav.Link eventKey="active" className="d-flex align-items-center">
                  <i className="bi bi-lightning-charge me-2"></i>
                  Active Tournaments
                  <Badge bg="primary" className="ms-2">{activeTournaments.length}</Badge>
                </Nav.Link>
              </Nav.Item>
              <Nav.Item>
                <Nav.Link eventKey="historical" className="d-flex align-items-center">
                  <i className="bi bi-archive me-2"></i>
                  Historical
                  <Badge bg="secondary" className="ms-2">{historicalTournaments.length}</Badge>
                </Nav.Link>
              </Nav.Item>
              {user && (
                <>
                  <Nav.Item>
                    <Nav.Link eventKey="registered" className="d-flex align-items-center">
                      <i className="bi bi-person-check me-2"></i>
                      My Registrations
                      <Badge bg="success" className="ms-2">{registeredTournaments.length}</Badge>
                    </Nav.Link>
                  </Nav.Item>
                  <Nav.Item>
                    <Nav.Link eventKey="my" className="d-flex align-items-center">
                      <i className="bi bi-person-gear me-2"></i>
                      Created by Me
                      <Badge bg="info" className="ms-2">{myTournaments.length}</Badge>
                    </Nav.Link>
                  </Nav.Item>
                </>
              )}
            </Nav>
          </Tab.Container>
        </Card.Header>
        
        <Card.Body>
          {/* Filters */}
          <Row className="mb-4 g-3">
            <Col md={5}>
              <InputGroup>
                <InputGroup.Text>
                  <i className="bi bi-search"></i>
                </InputGroup.Text>
                <Form.Control
                  type="text"
                  placeholder="Search tournaments by name, game, or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
                {searchTerm && (
                  <Button 
                    variant="outline-secondary" 
                    onClick={() => setSearchTerm('')}
                  >
                    <i className="bi bi-x"></i>
                  </Button>
                )}
              </InputGroup>
            </Col>
            <Col md={3}>
              <Form.Select 
                value={filterGame} 
                onChange={(e) => setFilterGame(e.target.value)}
              >
                <option value="all">All Games</option>
                {getUniqueGames().map(game => (
                  <option key={game} value={game}>{game}</option>
                ))}
              </Form.Select>
            </Col>
            <Col md={3}>
              <Form.Select 
                value={filterStatus} 
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="all">All Status</option>
                <option value="upcoming">Upcoming</option>
                <option value="registration_open">Registration Open</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Form.Select>
            </Col>
            <Col md={1}>
              <Button 
                variant="outline-secondary" 
                className="w-100"
                onClick={() => {
                  setSearchTerm('');
                  setFilterGame('all');
                  setFilterStatus('all');
                }}
                title="Clear filters"
              >
                <i className="bi bi-x-lg"></i>
              </Button>
            </Col>
          </Row>

          {/* Tab Description */}
          {activeTab === 'active' && (
            <Alert variant="info" className="mb-4">
              <i className="bi bi-info-circle me-2"></i>
              Showing tournaments that are upcoming, open for registration, or currently in progress.
            </Alert>
          )}
          {activeTab === 'historical' && (
            <Alert variant="secondary" className="mb-4">
              <i className="bi bi-archive me-2"></i>
              Showing completed and past tournaments. View brackets and results from previous competitions.
            </Alert>
          )}

          {/* Tournament Grid */}
          {filteredTournaments.length > 0 ? (
            <Row className="g-4">
              {filteredTournaments.map(tournament => (
                <Col key={tournament.id} xl={4} lg={6}>
                  <TournamentCard 
                    tournament={tournament} 
                    isHistorical={activeTab === 'historical' || ['completed', 'cancelled'].includes(tournament.status)}
                  />
                </Col>
              ))}
            </Row>
          ) : (
            <Alert variant="light" className="text-center py-5">
              <div className="display-1 mb-3">
                {activeTab === 'active' && '🎮'}
                {activeTab === 'historical' && '📚'}
                {activeTab === 'registered' && '📋'}
                {activeTab === 'my' && '⚙️'}
              </div>
              <h4>
                {searchTerm || filterGame !== 'all' || filterStatus !== 'all' ? 
                  'No tournaments found with the selected filters' : 
                  activeTab === 'registered' ? 
                    "You haven't registered for any tournaments yet" :
                    activeTab === 'my' ?
                      "You haven't created any tournaments yet" :
                      activeTab === 'historical' ?
                        'No completed tournaments yet' :
                        'No active tournaments at the moment'}
              </h4>
              <p className="text-muted mb-4">
                {activeTab === 'active' && !searchTerm && "Check back later or create your own tournament!"}
                {activeTab === 'registered' && "Browse active tournaments and join one!"}
                {activeTab === 'my' && user && "Click 'Create Tournament' to get started!"}
              </p>
              {activeTab !== 'active' && (
                <Button 
                  variant="primary" 
                  onClick={() => setActiveTab('active')}
                >
                  Browse Active Tournaments
                </Button>
              )}
              {activeTab === 'active' && user && (
                <Button 
                  variant="success" 
                  onClick={() => navigate('/create')}
                >
                  <i className="bi bi-plus-circle me-2"></i>
                  Create Tournament
                </Button>
              )}
            </Alert>
          )}
        </Card.Body>
      </Card>

      {/* Quick Stats */}
      {user && (
        <Row className="mt-4 g-3">
          <Col md={3}>
            <Card className="text-center h-100">
              <Card.Body>
                <div className="display-6 text-primary">{registeredTournaments.length}</div>
                <small className="text-muted">Tournaments Joined</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center h-100">
              <Card.Body>
                <div className="display-6 text-success">{myTournaments.length}</div>
                <small className="text-muted">Tournaments Created</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center h-100">
              <Card.Body>
                <div className="display-6 text-info">{activeTournaments.length}</div>
                <small className="text-muted">Active Tournaments</small>
              </Card.Body>
            </Card>
          </Col>
          <Col md={3}>
            <Card className="text-center h-100">
              <Card.Body>
                <div className="display-6 text-secondary">{historicalTournaments.length}</div>
                <small className="text-muted">Completed Tournaments</small>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      )}
    </Container>
  );
};

export default Tournaments;
