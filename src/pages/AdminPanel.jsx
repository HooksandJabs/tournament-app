// src/pages/AdminPanel.jsx
import React, { useState, useEffect } from 'react';
import { 
  Container, Card, Tab, Nav, Table, Badge, Button, Form, Alert,
  Spinner, Modal, Row, Col
} from 'react-bootstrap';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { permissionsService, PERMISSION_LABELS } from '../services/permissionsService';

const AdminPanel = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [users, setUsers] = useState([]);
  const [rolePermissions, setRolePermissions] = useState({});
  const [userPermissions, setUserPermissions] = useState(null);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState('');

  useEffect(() => { loadData(); }, [currentUser]);

  const loadData = async () => {
    if (!currentUser) { navigate('/login'); return; }
    try {
      setLoading(true); setError('');
      const perms = await permissionsService.getUserPermissions(currentUser.uid);
      setUserPermissions(perms);
      if (perms.role !== 'admin' && !perms.permissions?.viewAdminPanel) {
        setError('You do not have permission to access this page.');
        setLoading(false); return;
      }
      const [usersData, rolesData] = await Promise.all([
        permissionsService.getAllUsers(),
        permissionsService.getRolePermissions()
      ]);
      setUsers(usersData);
      setRolePermissions(rolesData);
    } catch (err) {
      console.error('Error loading admin data:', err);
      setError(`Failed to load admin data: ${err.message}`);
    } finally { setLoading(false); }
  };

  const handleRolePermissionChange = async (role, permission, value) => {
    try {
      setSaving(true); setError('');
      await permissionsService.updateRolePermissions(role, { [permission]: value });
      setRolePermissions(prev => ({
        ...prev, [role]: { ...prev[role], permissions: { ...prev[role].permissions, [permission]: value } }
      }));
      setSuccess('Permission updated'); setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError('Failed to update permission'); }
    finally { setSaving(false); }
  };

  const handleUpdateUserRole = async () => {
    if (!selectedUser || !selectedRole) return;
    try {
      setSaving(true); setError('');
      await permissionsService.updateUserRole(selectedUser.id, selectedRole);
      setUsers(prev => prev.map(u => u.id === selectedUser.id ? { ...u, role: selectedRole } : u));
      setSuccess(`Role updated to ${rolePermissions[selectedRole]?.label || selectedRole}`);
      setShowEditUserModal(false); setSelectedUser(null); setSelectedRole('');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) { setError('Failed to update role'); }
    finally { setSaving(false); }
  };

  const roleBadgeColor = (role) => {
    const m = { admin: '#ff3e3e', organizer: '#00d4ff', referee: '#ffc940', participant: '#34d058', guest: '#666' };
    return m[role] || '#666';
  };

  if (loading) return (
    <div className="ap-page d-flex justify-content-center align-items-center"><Spinner animation="border" variant="info" /></div>
  );

  if (error && userPermissions?.role !== 'admin' && !userPermissions?.permissions?.viewAdminPanel) return (
    <div className="ap-page">
      <Container className="py-5">
        <Alert variant="danger"><Alert.Heading>Access Denied</Alert.Heading><p>{error}</p>
          <Button variant="outline-light" onClick={() => navigate('/')}>Return Home</Button>
        </Alert>
      </Container>
    </div>
  );

  return (
    <div className="ap-page">
      <Container fluid className="px-4">
        {/* Header */}
        <div className="ap-header">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-3">
            <div>
              <div className="ap-label"><span className="ap-label-dot"></span> ADMIN PANEL</div>
              <h2 className="ap-title">System Administration</h2>
            </div>
            <Badge className="ap-admin-badge">{userPermissions?.roleLabel || 'Admin'}</Badge>
          </div>
        </div>

        {error && <Alert variant="danger" dismissible onClose={() => setError('')} className="mt-3">{error}</Alert>}
        {success && <Alert variant="success" dismissible onClose={() => setSuccess('')} className="mt-3">{success}</Alert>}

        <Tab.Container defaultActiveKey="users">
          <Nav className="ap-nav mt-4 mb-4">
            <Nav.Item><Nav.Link eventKey="users" className="ap-nav-link"><i className="bi bi-people me-2"></i>Users ({users.length})</Nav.Link></Nav.Item>
            <Nav.Item><Nav.Link eventKey="roles" className="ap-nav-link"><i className="bi bi-shield-lock me-2"></i>Role Permissions</Nav.Link></Nav.Item>
            <Nav.Item><Nav.Link eventKey="overview" className="ap-nav-link"><i className="bi bi-grid me-2"></i>Permission Matrix</Nav.Link></Nav.Item>
          </Nav>

          <Tab.Content>
            {/* ═══ USERS TAB ═══ */}
            <Tab.Pane eventKey="users">
              <div className="ap-card">
                <div className="table-responsive">
                  <table className="ap-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Email</th>
                        <th>Role</th>
                        <th>Joined</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.length === 0 ? (
                        <tr><td colSpan="5" className="text-center" style={{ padding: '2rem', color: '#555' }}>No users found</td></tr>
                      ) : users.map((user, idx) => (
                        <tr key={user.id}>
                          <td>
                            <div className="d-flex align-items-center gap-3">
                              <div className="ap-avatar" style={{ background: roleBadgeColor(user.role) }}>
                                {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <div className="ap-user-name">{user.displayName || 'No Name'}</div>
                                {user.twitchUsername && <div className="ap-twitch"><i className="bi bi-twitch me-1"></i>{user.twitchUsername}</div>}
                              </div>
                            </div>
                          </td>
                          <td className="ap-email">{user.email || 'N/A'}</td>
                          <td>
                            <span className="ap-role-badge" style={{ color: roleBadgeColor(user.role || 'participant'), borderColor: roleBadgeColor(user.role || 'participant') + '50', background: roleBadgeColor(user.role || 'participant') + '15' }}>
                              {rolePermissions[user.role]?.label || 'Participant'}
                            </span>
                          </td>
                          <td className="ap-date">{user.createdAt?.toDate ? user.createdAt.toDate().toLocaleDateString() : 'N/A'}</td>
                          <td>
                            <button className="ap-edit-btn" onClick={() => { setSelectedUser(user); setSelectedRole(user.role || 'participant'); setShowEditUserModal(true); }}
                              disabled={user.id === currentUser?.uid && userPermissions?.role !== 'admin'}>
                              Edit Role
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Tab.Pane>

            {/* ═══ ROLE PERMISSIONS TAB ═══ */}
            <Tab.Pane eventKey="roles">
              <Row className="g-4">
                {Object.entries(rolePermissions).map(([roleKey, roleData]) => (
                  <Col lg={6} key={roleKey}>
                    <div className="ap-card" style={{ borderColor: roleBadgeColor(roleKey) + '30' }}>
                      <div className="ap-role-header" style={{ borderBottomColor: roleBadgeColor(roleKey) + '20' }}>
                        <div className="d-flex justify-content-between align-items-center">
                          <h5 style={{ margin: 0, fontFamily: "'Rajdhani', sans-serif", fontWeight: 700, color: roleBadgeColor(roleKey) }}>{roleData.label}</h5>
                          <span className="ap-key-badge">{roleKey}</span>
                        </div>
                        <small style={{ color: '#888' }}>{roleData.description}</small>
                      </div>
                      <div style={{ padding: '16px 20px' }}>
                        {Object.entries(PERMISSION_LABELS).map(([permKey, permLabel]) => (
                          <div key={permKey} className="ap-perm-row">
                            <Form.Check type="switch" id={`${roleKey}-${permKey}`} label={permLabel}
                              checked={roleData.permissions?.[permKey] || false}
                              onChange={(e) => handleRolePermissionChange(roleKey, permKey, e.target.checked)}
                              disabled={saving || roleKey === 'admin'} />
                          </div>
                        ))}
                        {roleKey === 'admin' && (
                          <div className="ap-info-note">
                            <i className="bi bi-info-circle me-2"></i>Admin permissions cannot be modified
                          </div>
                        )}
                      </div>
                    </div>
                  </Col>
                ))}
              </Row>
            </Tab.Pane>

            {/* ═══ PERMISSION MATRIX TAB ═══ */}
            <Tab.Pane eventKey="overview">
              <div className="ap-card">
                <div className="table-responsive">
                  <table className="ap-table ap-matrix">
                    <thead>
                      <tr>
                        <th>Permission</th>
                        {Object.entries(rolePermissions).map(([roleKey, roleData]) => (
                          <th key={roleKey} style={{ textAlign: 'center', color: roleBadgeColor(roleKey) }}>{roleData.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(PERMISSION_LABELS).map(([permKey, permLabel]) => (
                        <tr key={permKey}>
                          <td style={{ fontWeight: 600 }}>{permLabel}</td>
                          {Object.entries(rolePermissions).map(([roleKey, roleData]) => (
                            <td key={roleKey} style={{ textAlign: 'center' }}>
                              {roleData.permissions?.[permKey] ? (
                                <i className="bi bi-check-circle-fill" style={{ color: '#34d058', fontSize: '1.1rem' }}></i>
                              ) : (
                                <i className="bi bi-x-circle" style={{ color: '#ff3e3e', fontSize: '1.1rem', opacity: 0.5 }}></i>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Tab.Pane>
          </Tab.Content>
        </Tab.Container>

        {/* ═══ EDIT USER ROLE MODAL ═══ */}
        <Modal show={showEditUserModal} onHide={() => setShowEditUserModal(false)} centered className="ap-modal">
          <Modal.Header closeButton>
            <Modal.Title style={{ fontFamily: "'Rajdhani', sans-serif", fontWeight: 700 }}>Edit User Role</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {selectedUser && (
              <>
                <div className="ap-modal-user">
                  <div className="ap-avatar" style={{ background: '#00d4ff', width: 42, height: 42 }}>
                    {(selectedUser.displayName || selectedUser.email || 'U').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, color: '#f0f0f0' }}>{selectedUser.displayName || 'No Name'}</div>
                    <small style={{ color: '#666' }}>{selectedUser.email}</small>
                  </div>
                </div>
                <Form.Label style={{ fontWeight: 600, color: '#aaa', fontSize: '0.85rem' }}>Select Role</Form.Label>
                <div className="d-grid gap-2">
                  {Object.entries(rolePermissions).map(([roleKey, roleData]) => (
                    <button key={roleKey} className={`ap-role-option ${selectedRole === roleKey ? 'active' : ''}`}
                      style={{ '--role-color': roleBadgeColor(roleKey) }}
                      onClick={() => setSelectedRole(roleKey)}>
                      <div className="d-flex justify-content-between align-items-center">
                        <div>
                          <strong>{roleData.label}</strong><br />
                          <small style={{ opacity: 0.6 }}>{roleData.description}</small>
                        </div>
                        {selectedRole === roleKey && <i className="bi bi-check-circle-fill" style={{ fontSize: '1.2rem', color: roleBadgeColor(roleKey) }}></i>}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowEditUserModal(false)}>Cancel</Button>
            <button className="ap-save-btn" onClick={handleUpdateUserRole} disabled={saving || !selectedRole}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </Modal.Footer>
        </Modal>
      </Container>

      {/* ═══ SCOPED CSS — kills Bootstrap defaults ═══ */}
      <style>{`
        .ap-page {
          background: #0a0a0a;
          min-height: 100vh;
          color: #e0e0e0;
          font-family: 'Outfit', sans-serif;
          padding: 24px 0;
        }

        /* Header */
        .ap-header { background: #111; border: 1px solid #1e1e1e; border-radius: 12px; padding: 28px 32px; }
        .ap-label { display: inline-flex; align-items: center; gap: 8px; font-family: 'Rajdhani', sans-serif; font-size: 0.75rem; font-weight: 700; letter-spacing: 2px; color: #ff3e3e; text-transform: uppercase; margin-bottom: 8px; }
        .ap-label-dot { width: 8px; height: 8px; border-radius: 50%; background: #ff3e3e; display: inline-block; }
        .ap-title { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 1.75rem; color: #f0f0f0; margin: 0; }
        .ap-admin-badge { background: #ff3e3e !important; padding: 8px 16px; font-family: 'Rajdhani', sans-serif; font-weight: 700; letter-spacing: 1px; font-size: 0.8rem; }

        /* Nav */
        .ap-nav { display: flex; gap: 4px; border-bottom: 1px solid #1e1e1e; }
        .ap-nav-link { font-family: 'Rajdhani', sans-serif !important; font-weight: 600 !important; font-size: 0.9rem !important; color: #555 !important; padding: 10px 18px !important; border: 1px solid transparent !important; border-bottom: none !important; border-radius: 6px 6px 0 0 !important; background: transparent !important; }
        .ap-nav-link:hover { color: #aaa !important; }
        .ap-nav-link.active, .nav-link.active.ap-nav-link { color: #00d4ff !important; background: #111 !important; border-color: #1e1e1e !important; border-bottom-color: #111 !important; }

        /* Cards */
        .ap-card { background: #111; border: 1px solid #1e1e1e; border-radius: 12px; overflow: hidden; }

        /* ═══ TABLE — fully dark, no Bootstrap white ═══ */
        .ap-table { width: 100%; border-collapse: collapse; }
        .ap-table th {
          background: #0e0e0e;
          color: #00d4ff;
          font-family: 'Rajdhani', sans-serif;
          font-weight: 700;
          font-size: 0.7rem;
          letter-spacing: 1.5px;
          text-transform: uppercase;
          padding: 14px 16px;
          border-bottom: 1px solid #1e1e1e;
        }
        .ap-table td {
          padding: 14px 16px;
          border-bottom: 1px solid #151515;
          color: #d0d0d0;
          vertical-align: middle;
        }
        .ap-table tbody tr { background: #0d0d0d; transition: background 0.15s; }
        .ap-table tbody tr:nth-child(even) { background: #111; }
        .ap-table tbody tr:hover { background: #161616; }
        .ap-matrix td { padding: 10px 14px; }

        /* User cells */
        .ap-avatar { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #000; font-weight: 700; font-size: 0.85rem; flex-shrink: 0; }
        .ap-user-name { font-weight: 600; color: #f0f0f0; font-size: 0.95rem; }
        .ap-twitch { font-size: 0.75rem; color: #b388ff; }
        .ap-email { color: #999; }
        .ap-date { color: #666; font-size: 0.85rem; }
        .ap-role-badge { font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.7rem; letter-spacing: 0.5px; padding: 4px 10px; border-radius: 4px; border: 1px solid; display: inline-block; }
        .ap-edit-btn { background: rgba(0,212,255,0.1); border: 1px solid rgba(0,212,255,0.25); color: #00d4ff; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.75rem; border-radius: 6px; padding: 6px 14px; cursor: pointer; letter-spacing: 0.5px; transition: all 0.2s; }
        .ap-edit-btn:hover { background: rgba(0,212,255,0.2); }
        .ap-edit-btn:disabled { opacity: 0.4; cursor: not-allowed; }

        /* Role Permissions Cards */
        .ap-role-header { padding: 16px 20px; border-bottom: 1px solid #1e1e1e; }
        .ap-key-badge { background: rgba(255,255,255,0.04); color: #666; border: 1px solid #222; font-family: 'Rajdhani', sans-serif; font-size: 0.65rem; padding: 2px 8px; border-radius: 4px; }
        .ap-perm-row { padding: 6px 0; }
        .ap-perm-row .form-check-label { color: #ccc !important; font-size: 0.88rem; }
        .ap-perm-row .form-check-input { background-color: #1a1a1a !important; border-color: #333 !important; }
        .ap-perm-row .form-check-input:checked { background-color: #00d4ff !important; border-color: #00d4ff !important; }
        .ap-info-note { background: rgba(0,212,255,0.04); border: 1px solid rgba(0,212,255,0.12); border-radius: 6px; padding: 8px 12px; margin-top: 12px; color: #00d4ff; font-size: 0.8rem; }

        /* Modal — dark */
        .ap-modal .modal-content { background: #111 !important; border: 1px solid #1e1e1e !important; color: #e0e0e0 !important; }
        .ap-modal .modal-header { background: #0e0e0e !important; border-bottom: 1px solid #1e1e1e !important; color: #f0f0f0 !important; }
        .ap-modal .modal-body { background: #111 !important; padding: 24px !important; }
        .ap-modal .modal-footer { background: #0e0e0e !important; border-top: 1px solid #1e1e1e !important; }
        .ap-modal .btn-close { filter: invert(1); }
        .ap-modal-user { background: #0e0e0e; border-radius: 8px; padding: 12px 16px; margin-bottom: 16px; display: flex; align-items: center; gap: 12px; }
        .ap-role-option { width: 100%; background: #0e0e0e; border: 1px solid #1e1e1e; color: #ccc; text-align: left; padding: 12px 16px; border-radius: 8px; cursor: pointer; transition: all 0.2s; font-size: 0.9rem; }
        .ap-role-option:hover { border-color: #333; }
        .ap-role-option.active { border-color: var(--role-color); background: color-mix(in srgb, var(--role-color) 8%, #0e0e0e); color: var(--role-color); }
        .ap-save-btn { background: linear-gradient(135deg, #00d4ff, #0099cc); border: none; color: #000; font-family: 'Rajdhani', sans-serif; font-weight: 700; font-size: 0.9rem; letter-spacing: 0.5px; text-transform: uppercase; padding: 8px 20px; border-radius: 6px; cursor: pointer; }
        .ap-save-btn:disabled { opacity: 0.5; cursor: not-allowed; }
      `}</style>
    </div>
  );
};

export default AdminPanel;
