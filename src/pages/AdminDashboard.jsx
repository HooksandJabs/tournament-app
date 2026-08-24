// src/pages/AdminDashboard.jsx
import React, { useState, useEffect } from 'react';
import {
  Container,
  Card,
  Row,
  Col,
  Button,
  Alert,
  Tab,
  Nav,
  Table,
  Badge,
  Modal,
  Form,
  Spinner,
  InputGroup,
  OverlayTrigger,
  Tooltip,
  Dropdown
} from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';
import { collection, getDocs, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

// ─── Inline Styles ────────────────────────────────────────────────────────────
const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
    color: '#e0e0e0',
    paddingBottom: '3rem'
  },
  headerCard: {
    background: 'linear-gradient(135deg, #1a1a2e 0%, #0f3460 100%)',
    border: '1px solid rgba(0, 212, 255, 0.15)',
    borderRadius: '16px',
    position: 'relative',
    overflow: 'hidden'
  },
  headerGlow: {
    position: 'absolute',
    top: '-50%',
    right: '-10%',
    width: '300px',
    height: '300px',
    background: 'radial-gradient(circle, rgba(0, 212, 255, 0.08) 0%, transparent 70%)',
    pointerEvents: 'none'
  },
  statCard: (accentColor) => ({
    background: 'rgba(26, 26, 46, 0.8)',
    backdropFilter: 'blur(10px)',
    border: `1px solid ${accentColor}22`,
    borderRadius: '14px',
    transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    cursor: 'default',
    position: 'relative',
    overflow: 'hidden'
  }),
  statCardHover: {
    transform: 'translateY(-4px)',
    boxShadow: '0 12px 40px rgba(0,0,0,0.4)'
  },
  statIcon: (color) => ({
    width: '52px',
    height: '52px',
    borderRadius: '12px',
    background: `${color}18`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '1.5rem',
    color: color,
    border: `1px solid ${color}30`
  }),
  statValue: {
    fontSize: '2rem',
    fontWeight: '800',
    letterSpacing: '-0.02em',
    color: '#ffffff',
    lineHeight: 1.1
  },
  statLabel: {
    fontSize: '0.78rem',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: '0.08em',
    color: '#8892b0',
    marginTop: '2px'
  },
  contentCard: {
    background: 'rgba(26, 26, 46, 0.6)',
    backdropFilter: 'blur(10px)',
    border: '1px solid rgba(255,255,255,0.06)',
    borderRadius: '14px'
  },
  tabNav: {
    borderBottom: '2px solid rgba(255,255,255,0.06)',
    gap: '4px',
    padding: '0 8px'
  },
  tabLink: (active) => ({
    color: active ? '#00d4ff' : '#8892b0',
    fontWeight: active ? '700' : '500',
    fontSize: '0.88rem',
    letterSpacing: '0.02em',
    textTransform: 'uppercase',
    background: active ? 'rgba(0, 212, 255, 0.08)' : 'transparent',
    border: 'none',
    borderBottom: active ? '2px solid #00d4ff' : '2px solid transparent',
    borderRadius: '8px 8px 0 0',
    padding: '12px 20px',
    transition: 'all 0.2s ease',
    cursor: 'pointer'
  }),
  tableHeader: {
    background: 'rgba(0,0,0,0.3)',
    borderBottom: '1px solid rgba(255,255,255,0.06)',
    color: '#8892b0',
    fontSize: '0.75rem',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.1em'
  },
  tableRow: {
    borderBottom: '1px solid rgba(255,255,255,0.04)',
    transition: 'background 0.15s ease',
    color: '#ccd6f6'
  },
  statusBadge: (variant) => {
    const colors = {
      upcoming: { bg: '#00d4ff18', color: '#00d4ff', border: '#00d4ff40' },
      in_progress: { bg: '#ffd60a18', color: '#ffd60a', border: '#ffd60a40' },
      completed: { bg: '#00c85318', color: '#00c853', border: '#00c85340' },
      cancelled: { bg: '#ff525218', color: '#ff5252', border: '#ff525240' }
    };
    const c = colors[variant] || colors.upcoming;
    return {
      background: c.bg,
      color: c.color,
      border: `1px solid ${c.border}`,
      borderRadius: '6px',
      padding: '4px 10px',
      fontSize: '0.72rem',
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    };
  },
  roleBadge: (isAdmin) => ({
    background: isAdmin ? '#ff525218' : 'rgba(136, 146, 176, 0.1)',
    color: isAdmin ? '#ff5252' : '#8892b0',
    border: `1px solid ${isAdmin ? '#ff525240' : 'rgba(136,146,176,0.2)'}`,
    borderRadius: '6px',
    padding: '4px 10px',
    fontSize: '0.72rem',
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: '0.05em'
  }),
  actionBtn: (variant) => {
    const colors = {
      manage: { bg: 'transparent', color: '#00d4ff', border: '#00d4ff50' },
      delete: { bg: 'transparent', color: '#ff5252', border: '#ff525250' },
      promote: { bg: 'transparent', color: '#00c853', border: '#00c85350' },
      demote: { bg: 'transparent', color: '#ffd60a', border: '#ffd60a50' }
    };
    const c = colors[variant] || colors.manage;
    return {
      background: c.bg,
      color: c.color,
      border: `1px solid ${c.border}`,
      borderRadius: '8px',
      padding: '5px 14px',
      fontSize: '0.78rem',
      fontWeight: '600',
      transition: 'all 0.2s ease',
      cursor: 'pointer'
    };
  },
  listItem: {
    background: 'rgba(0,0,0,0.2)',
    border: '1px solid rgba(255,255,255,0.04)',
    borderRadius: '10px',
    padding: '14px 18px',
    marginBottom: '8px',
    transition: 'all 0.2s ease',
    cursor: 'pointer'
  },
  settingRow: {
    background: 'rgba(0,0,0,0.2)',
    border: '1px solid rgba(255,255,255,0.04)',
    borderRadius: '10px',
    padding: '18px 22px',
    marginBottom: '10px'
  },
  searchInput: {
    background: 'rgba(0,0,0,0.3)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '10px',
    color: '#ccd6f6',
    padding: '10px 16px',
    fontSize: '0.88rem'
  },
  emptyState: {
    textAlign: 'center',
    padding: '60px 20px',
    color: '#8892b0'
  }
};

// ─── Stat Card Component ──────────────────────────────────────────────────────
const StatCard = ({ icon, value, label, accentColor, trend }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      style={{
        ...styles.statCard(accentColor),
        ...(hovered ? styles.statCardHover : {})
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Accent line at top */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '3px',
        background: `linear-gradient(90deg, ${accentColor}, transparent)`,
        borderRadius: '14px 14px 0 0'
      }} />
      <div style={{ padding: '24px' }}>
        <div className="d-flex justify-content-between align-items-start mb-3">
          <div style={styles.statIcon(accentColor)}>{icon}</div>
          {trend && (
            <span style={{
              fontSize: '0.75rem',
              fontWeight: '700',
              color: trend > 0 ? '#00c853' : '#ff5252',
              background: trend > 0 ? '#00c85310' : '#ff525210',
              padding: '3px 8px',
              borderRadius: '6px'
            }}>
              {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}%
            </span>
          )}
        </div>
        <div style={styles.statValue}>{value}</div>
        <div style={styles.statLabel}>{label}</div>
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────
const AdminDashboard = () => {
  const navigate = useNavigate();
  const { currentUser, isAdmin, makeUserAdmin } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeTab, setActiveTab] = useState('overview');

  const [tournaments, setTournaments] = useState([]);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({
    totalTournaments: 0,
    activeTournaments: 0,
    totalUsers: 0,
    totalParticipants: 0
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [userSearch, setUserSearch] = useState('');

  useEffect(() => {
    if (!isAdmin) {
      setError('Access denied. Admin privileges required.');
      setTimeout(() => navigate('/dashboard'), 3000);
      return;
    }
    loadDashboardData();
  }, [isAdmin, navigate]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const tournamentsData = await tournamentService.getAllTournaments();
      setTournaments(tournamentsData);

      const usersSnapshot = await getDocs(collection(db, 'users'));
      const usersData = [];
      usersSnapshot.forEach((docSnap) => {
        usersData.push({ id: docSnap.id, ...docSnap.data() });
      });
      setUsers(usersData);

      const activeTournaments = tournamentsData.filter(t => t.status === 'in_progress').length;
      const totalParticipants = tournamentsData.reduce((sum, t) =>
        sum + (t.participants?.length || 0), 0
      );

      setStats({
        totalTournaments: tournamentsData.length,
        activeTournaments,
        totalUsers: usersData.length,
        totalParticipants
      });
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setError('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const handleMakeAdmin = async (userId) => {
    if (!window.confirm('Are you sure you want to promote this user to admin?')) return;
    try {
      await makeUserAdmin(userId);
      setSuccess('User promoted to admin successfully');
      await loadDashboardData();
    } catch (err) {
      setError('Failed to promote user to admin');
    }
  };

  const handleRemoveAdmin = async (userId) => {
    if (!window.confirm('Are you sure you want to remove admin privileges from this user?')) return;
    try {
      const userRef = doc(db, 'users', userId);
      await updateDoc(userRef, { role: 'user' });
      setSuccess('Admin privileges removed successfully');
      await loadDashboardData();
    } catch (err) {
      setError('Failed to remove admin privileges');
    }
  };

  const handleDeleteTournament = async (tournamentId) => {
    if (!window.confirm('Delete this tournament permanently? This cannot be undone.')) return;
    try {
      await tournamentService.deleteTournament(tournamentId);
      setSuccess('Tournament deleted successfully');
      await loadDashboardData();
    } catch (err) {
      setError('Failed to delete tournament');
    }
  };

  const filteredTournaments = tournaments.filter(t =>
    t.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    t.game?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredUsers = users.filter(u =>
    u.displayName?.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.email?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const formatDate = (dateValue) => {
    try {
      if (dateValue?.toDate) return dateValue.toDate().toLocaleDateString();
      if (dateValue) return new Date(dateValue).toLocaleDateString();
      return 'N/A';
    } catch {
      return 'N/A';
    }
  };

  if (loading) {
    return (
      <div style={styles.page}>
        <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '80vh' }}>
          <div className="text-center">
            <Spinner animation="border" style={{ color: '#00d4ff', width: '3rem', height: '3rem' }} />
            <p style={{ color: '#8892b0', marginTop: '1rem', fontSize: '0.9rem' }}>Loading dashboard...</p>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <Container fluid className="px-4 py-4">
        {/* ── Header ── */}
        <div style={styles.headerCard} className="mb-4 p-4">
          <div style={styles.headerGlow} />
          <div className="d-flex justify-content-between align-items-center position-relative">
            <div>
              <div className="d-flex align-items-center gap-3 mb-1">
                <div style={{
                  width: '42px', height: '42px', borderRadius: '10px',
                  background: 'linear-gradient(135deg, #00d4ff, #0f3460)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '1.3rem'
                }}>
                  ⚙️
                </div>
                <h2 style={{ margin: 0, fontWeight: '800', color: '#ffffff', fontSize: '1.6rem' }}>
                  Admin Dashboard
                </h2>
              </div>
              <p style={{ margin: 0, color: '#8892b0', fontSize: '0.85rem', paddingLeft: '55px' }}>
                System management & monitoring
              </p>
            </div>
            <div className="d-flex align-items-center gap-3">
              <span style={styles.roleBadge(true)}>Admin</span>
              <span style={{ color: '#ccd6f6', fontSize: '0.88rem', fontWeight: '500' }}>
                {currentUser?.email}
              </span>
            </div>
          </div>
        </div>

        {/* ── Alerts ── */}
        {error && (
          <Alert variant="danger" dismissible onClose={() => setError('')}
            style={{ background: '#ff525218', border: '1px solid #ff525240', color: '#ff8a80', borderRadius: '10px' }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert variant="success" dismissible onClose={() => setSuccess('')}
            style={{ background: '#00c85318', border: '1px solid #00c85340', color: '#69f0ae', borderRadius: '10px' }}>
            {success}
          </Alert>
        )}

        {/* ── Stat Cards ── */}
        <Row className="mb-4 g-3">
          <Col md={3} sm={6}>
            <StatCard icon="🏆" value={stats.totalTournaments} label="Total Tournaments" accentColor="#ffd60a" />
          </Col>
          <Col md={3} sm={6}>
            <StatCard icon="▶" value={stats.activeTournaments} label="Active Tournaments" accentColor="#00c853" />
          </Col>
          <Col md={3} sm={6}>
            <StatCard icon="👥" value={stats.totalUsers} label="Total Users" accentColor="#00d4ff" />
          </Col>
          <Col md={3} sm={6}>
            <StatCard icon="🎮" value={stats.totalParticipants} label="Total Participants" accentColor="#e040fb" />
          </Col>
        </Row>

        {/* ── Main Content ── */}
        <div style={styles.contentCard}>
          {/* Tab Navigation */}
          <div style={styles.tabNav} className="d-flex pt-2">
            {[
              { key: 'overview', label: 'Overview' },
              { key: 'tournaments', label: `Tournaments (${tournaments.length})` },
              { key: 'users', label: `Users (${users.length})` },
              { key: 'settings', label: 'System Settings' }
            ].map(tab => (
              <div
                key={tab.key}
                style={styles.tabLink(activeTab === tab.key)}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.label}
              </div>
            ))}
          </div>

          <div style={{ padding: '28px' }}>
            {/* ── Overview Tab ── */}
            {activeTab === 'overview' && (
              <Row>
                <Col md={6}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 style={{ color: '#ccd6f6', fontWeight: '700', margin: 0, fontSize: '1rem' }}>
                      Recent Tournaments
                    </h5>
                    <span
                      style={{ color: '#00d4ff', fontSize: '0.8rem', cursor: 'pointer', fontWeight: '600' }}
                      onClick={() => setActiveTab('tournaments')}
                    >
                      View All →
                    </span>
                  </div>

                  {tournaments.length === 0 ? (
                    <div style={styles.emptyState}>
                      <p style={{ fontSize: '2rem', marginBottom: '8px' }}>🏆</p>
                      <p style={{ fontWeight: '600' }}>No tournaments yet</p>
                      <p style={{ fontSize: '0.82rem' }}>Create your first tournament to get started</p>
                    </div>
                  ) : (
                    tournaments.slice(0, 5).map(tournament => (
                      <div
                        key={tournament.id}
                        style={styles.listItem}
                        onClick={() => navigate(`/tournament/${tournament.id}/manage`)}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(0, 212, 255, 0.05)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(0,0,0,0.2)'}
                      >
                        <div className="d-flex justify-content-between align-items-center">
                          <div>
                            <div style={{ color: '#e6f1ff', fontWeight: '600', fontSize: '0.92rem' }}>
                              {tournament.name}
                            </div>
                            <div style={{ color: '#8892b0', fontSize: '0.78rem', marginTop: '2px' }}>
                              {tournament.game} • {tournament.participants?.length || 0} players
                            </div>
                          </div>
                          <span style={styles.statusBadge(tournament.status)}>
                            {tournament.status?.replace('_', ' ')}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </Col>

                <Col md={6}>
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h5 style={{ color: '#ccd6f6', fontWeight: '700', margin: 0, fontSize: '1rem' }}>
                      Recent Users
                    </h5>
                    <span
                      style={{ color: '#00d4ff', fontSize: '0.8rem', cursor: 'pointer', fontWeight: '600' }}
                      onClick={() => setActiveTab('users')}
                    >
                      View All →
                    </span>
                  </div>

                  {users.length === 0 ? (
                    <div style={styles.emptyState}>
                      <p style={{ fontSize: '2rem', marginBottom: '8px' }}>👥</p>
                      <p style={{ fontWeight: '600' }}>No users yet</p>
                      <p style={{ fontSize: '0.82rem' }}>Users will appear here as they register</p>
                    </div>
                  ) : (
                    users.slice(0, 5).map(user => (
                      <div key={user.id} style={styles.listItem}>
                        <div className="d-flex justify-content-between align-items-center">
                          <div className="d-flex align-items-center gap-3">
                            <div style={{
                              width: '36px', height: '36px', borderRadius: '8px',
                              background: user.role === 'admin'
                                ? 'linear-gradient(135deg, #ff5252, #ff1744)'
                                : 'linear-gradient(135deg, #1a1a2e, #16213e)',
                              border: '1px solid rgba(255,255,255,0.1)',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              color: '#fff', fontWeight: '700', fontSize: '0.8rem'
                            }}>
                              {(user.displayName || user.email || '?')[0].toUpperCase()}
                            </div>
                            <div>
                              <div style={{ color: '#e6f1ff', fontWeight: '600', fontSize: '0.92rem' }}>
                                {user.displayName || 'Unnamed'}
                              </div>
                              <div style={{ color: '#8892b0', fontSize: '0.75rem' }}>
                                Joined {formatDate(user.createdAt)}
                              </div>
                            </div>
                          </div>
                          <span style={styles.roleBadge(user.role === 'admin')}>
                            {user.role || 'user'}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </Col>
              </Row>
            )}

            {/* ── Tournaments Tab ── */}
            {activeTab === 'tournaments' && (
              <>
                <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-3">
                  <input
                    type="text"
                    placeholder="Search tournaments..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    style={{ ...styles.searchInput, width: '300px' }}
                  />
                  <button
                    onClick={() => navigate('/create')}
                    style={{
                      background: 'linear-gradient(135deg, #00c853, #00e676)',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#0a0a0a',
                      fontWeight: '700',
                      padding: '10px 24px',
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    + Create Tournament
                  </button>
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 4px' }}>
                    <thead>
                      <tr>
                        {['Name', 'Game', 'Creator', 'Status', 'Players', 'Start Date', 'Actions'].map(h => (
                          <th key={h} style={{ ...styles.tableHeader, padding: '12px 16px' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredTournaments.length === 0 ? (
                        <tr>
                          <td colSpan="7" style={styles.emptyState}>
                            {searchTerm ? 'No tournaments match your search' : 'No tournaments created yet'}
                          </td>
                        </tr>
                      ) : (
                        filteredTournaments.map(tournament => (
                          <tr
                            key={tournament.id}
                            style={styles.tableRow}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(0, 212, 255, 0.03)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <td style={{ padding: '14px 16px', fontWeight: '600', color: '#e6f1ff' }}>
                              {tournament.name}
                            </td>
                            <td style={{ padding: '14px 16px', color: '#8892b0' }}>
                              {tournament.game}
                            </td>
                            <td style={{ padding: '14px 16px', color: '#8892b0' }}>
                              {tournament.creatorName || 'Unknown'}
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              <span style={styles.statusBadge(tournament.status)}>
                                {tournament.status?.replace('_', ' ')}
                              </span>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#ccd6f6', fontWeight: '600' }}>
                              {tournament.participants?.length || 0}
                              <span style={{ color: '#8892b0', fontWeight: '400' }}> / {tournament.maxParticipants}</span>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#8892b0', fontSize: '0.85rem' }}>
                              {formatDate(tournament.startDate)}
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              <div className="d-flex gap-2">
                                <button
                                  style={styles.actionBtn('manage')}
                                  onClick={() => navigate(`/tournament/${tournament.id}/manage`)}
                                  onMouseEnter={e => { e.currentTarget.style.background = '#00d4ff18'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                >
                                  Manage
                                </button>
                                <button
                                  style={styles.actionBtn('delete')}
                                  onClick={() => handleDeleteTournament(tournament.id)}
                                  onMouseEnter={e => { e.currentTarget.style.background = '#ff525218'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* ── Users Tab ── */}
            {activeTab === 'users' && (
              <>
                <div className="mb-4">
                  <input
                    type="text"
                    placeholder="Search users by name or email..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    style={{ ...styles.searchInput, width: '350px' }}
                  />
                </div>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 4px' }}>
                    <thead>
                      <tr>
                        {['User', 'Email', 'Role', 'Joined', 'Actions'].map(h => (
                          <th key={h} style={{ ...styles.tableHeader, padding: '12px 16px' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan="5" style={styles.emptyState}>
                            {userSearch ? 'No users match your search' : 'No users registered yet'}
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map(u => (
                          <tr
                            key={u.id}
                            style={styles.tableRow}
                            onMouseEnter={e => e.currentTarget.style.background = 'rgba(0, 212, 255, 0.03)'}
                            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                          >
                            <td style={{ padding: '14px 16px' }}>
                              <div className="d-flex align-items-center gap-3">
                                <div style={{
                                  width: '32px', height: '32px', borderRadius: '8px',
                                  background: u.role === 'admin'
                                    ? 'linear-gradient(135deg, #ff5252, #ff1744)'
                                    : 'linear-gradient(135deg, #00d4ff, #0f3460)',
                                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                                  color: '#fff', fontWeight: '700', fontSize: '0.75rem'
                                }}>
                                  {(u.displayName || u.email || '?')[0].toUpperCase()}
                                </div>
                                <span style={{ color: '#e6f1ff', fontWeight: '600' }}>
                                  {u.displayName || 'Unnamed'}
                                </span>
                              </div>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#8892b0', fontSize: '0.85rem' }}>
                              {u.email}
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              <span style={styles.roleBadge(u.role === 'admin')}>
                                {u.role || 'user'}
                              </span>
                            </td>
                            <td style={{ padding: '14px 16px', color: '#8892b0', fontSize: '0.85rem' }}>
                              {formatDate(u.createdAt)}
                            </td>
                            <td style={{ padding: '14px 16px' }}>
                              {u.role !== 'admin' ? (
                                <button
                                  style={styles.actionBtn('promote')}
                                  onClick={() => handleMakeAdmin(u.id)}
                                  onMouseEnter={e => { e.currentTarget.style.background = '#00c85318'; }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                >
                                  Promote to Admin
                                </button>
                              ) : (
                                <button
                                  style={{
                                    ...styles.actionBtn('demote'),
                                    opacity: u.id === currentUser?.uid ? 0.4 : 1,
                                    cursor: u.id === currentUser?.uid ? 'not-allowed' : 'pointer'
                                  }}
                                  onClick={() => u.id !== currentUser?.uid && handleRemoveAdmin(u.id)}
                                  onMouseEnter={e => {
                                    if (u.id !== currentUser?.uid) e.currentTarget.style.background = '#ffd60a18';
                                  }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                                >
                                  Remove Admin
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* ── Settings Tab ── */}
            {activeTab === 'settings' && (
              <>
                <div style={{
                  background: '#00d4ff10',
                  border: '1px solid #00d4ff30',
                  borderRadius: '10px',
                  padding: '14px 20px',
                  marginBottom: '24px',
                  color: '#8ecae6',
                  fontSize: '0.85rem'
                }}>
                  ℹ️ System settings configuration — changes apply platform-wide.
                </div>

                {[
                  {
                    title: 'Allow Public Tournament Creation',
                    desc: 'Allow all users to create tournaments without admin approval',
                    defaultOn: true
                  },
                  {
                    title: 'Require Email Verification',
                    desc: 'Users must verify their email address before registering for tournaments',
                    defaultOn: false
                  },
                  {
                    title: 'Enable Streaming Integration',
                    desc: 'Allow Twitch and YouTube stream integration for live tournament coverage',
                    defaultOn: true
                  },
                  {
                    title: 'Auto-Advance BYE Matches',
                    desc: 'Automatically advance players when their opponent is a BYE',
                    defaultOn: true
                  },
                  {
                    title: 'Enable Discord Notifications',
                    desc: 'Send tournament updates and match alerts via Discord webhooks',
                    defaultOn: false
                  }
                ].map((setting, i) => (
                  <div key={i} style={styles.settingRow}>
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <div style={{ color: '#e6f1ff', fontWeight: '600', fontSize: '0.92rem' }}>
                          {setting.title}
                        </div>
                        <div style={{ color: '#8892b0', fontSize: '0.8rem', marginTop: '4px' }}>
                          {setting.desc}
                        </div>
                      </div>
                      <Form.Check
                        type="switch"
                        defaultChecked={setting.defaultOn}
                        style={{ transform: 'scale(1.2)' }}
                      />
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </Container>
    </div>
  );
};

export default AdminDashboard;
