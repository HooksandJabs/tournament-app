// src/hooks/usePermissions.js
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { permissionsService } from '../services/permissionsService';

export const usePermissions = () => {
  const { currentUser } = useAuth();
  const [permissions, setPermissions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState('guest');
  const [roleLabel, setRoleLabel] = useState('Guest');

  useEffect(() => {
    loadPermissions();
  }, [currentUser]);

  const loadPermissions = async () => {
    if (!currentUser) {
      setPermissions({
        createTournament: false,
        editAnyTournament: false,
        cancelAnyTournament: false,
        deleteAnyTournament: false,
        manageUsers: false,
        manageRoles: false,
        viewAdminPanel: false,
        accessRefereeDashboard: false,
        registerForTournaments: false,
        viewAllTournaments: false
      });
      setRole('guest');
      setRoleLabel('Guest');
      setLoading(false);
      return;
    }

    try {
      const userPerms = await permissionsService.getUserPermissions(currentUser.uid);
      setPermissions(userPerms.permissions);
      setRole(userPerms.role);
      setRoleLabel(userPerms.roleLabel);
    } catch (error) {
      console.error('Error loading permissions:', error);
      // Set default participant permissions on error
      setPermissions({
        createTournament: false,
        editAnyTournament: false,
        cancelAnyTournament: false,
        deleteAnyTournament: false,
        manageUsers: false,
        manageRoles: false,
        viewAdminPanel: false,
        accessRefereeDashboard: false,
        registerForTournaments: true,
        viewAllTournaments: false
      });
      setRole('participant');
      setRoleLabel('Participant');
    } finally {
      setLoading(false);
    }
  };

  // Check if user has a specific permission
  const hasPermission = useCallback((permission) => {
    if (!permissions) return false;
    return permissions[permission] === true;
  }, [permissions]);

  // Check if user can perform action on a tournament
  const canManageTournament = useCallback((tournament) => {
    if (!currentUser || !permissions) return false;
    
    // Admin can manage any tournament
    if (role === 'admin' || permissions.editAnyTournament) {
      return true;
    }
    
    // Check if user is the creator
    return tournament?.createdBy === currentUser.uid;
  }, [currentUser, permissions, role]);

  // Check if user can edit a tournament
  const canEditTournament = useCallback((tournament) => {
    if (!currentUser || !permissions) return false;
    
    if (permissions.editAnyTournament) return true;
    
    return tournament?.createdBy === currentUser.uid;
  }, [currentUser, permissions]);

  // Check if user can cancel a tournament
  const canCancelTournament = useCallback((tournament) => {
    if (!currentUser || !permissions) return false;
    
    // Can't cancel already cancelled or completed
    const status = tournament?.displayStatus || tournament?.status;
    if (['cancelled', 'completed'].includes(status)) return false;
    
    if (permissions.cancelAnyTournament) return true;
    
    return tournament?.createdBy === currentUser.uid;
  }, [currentUser, permissions]);

  // Check if user can delete a tournament
  const canDeleteTournament = useCallback((tournament) => {
    if (!currentUser || !permissions) return false;
    
    const status = tournament?.displayStatus || tournament?.status;
    const participantCount = tournament?.registeredUsers?.length || 0;
    
    // Can only delete if cancelled or no participants
    if (status !== 'cancelled' && participantCount > 0) return false;
    
    if (permissions.deleteAnyTournament) return true;
    
    return tournament?.createdBy === currentUser.uid;
  }, [currentUser, permissions]);

  // Check if user can create tournaments
  const canCreateTournament = useCallback(() => {
    if (!currentUser || !permissions) return false;
    return permissions.createTournament === true;
  }, [currentUser, permissions]);

  // Check if user can register for tournaments
  const canRegisterForTournaments = useCallback(() => {
    if (!currentUser || !permissions) return false;
    return permissions.registerForTournaments === true;
  }, [currentUser, permissions]);

  // Check if user can access referee dashboard
  const canAccessRefereeDashboard = useCallback((tournament) => {
    if (!currentUser || !permissions) return false;
    
    if (permissions.accessRefereeDashboard) {
      // Admins and organizers can access any referee dashboard
      if (role === 'admin' || permissions.editAnyTournament) return true;
      
      // Tournament creator can access
      if (tournament?.createdBy === currentUser.uid) return true;
      
      // Check if user is assigned as referee for this tournament
      if (tournament?.referees?.includes(currentUser.uid)) return true;
    }
    
    return false;
  }, [currentUser, permissions, role]);

  // Check if user can view all tournaments (including full/cancelled)
  const canViewAllTournaments = useCallback(() => {
    if (!permissions) return false;
    return permissions.viewAllTournaments === true;
  }, [permissions]);

  // Check if user can access admin panel
  const canAccessAdminPanel = useCallback(() => {
    if (!currentUser || !permissions) return false;
    return permissions.viewAdminPanel === true || role === 'admin';
  }, [currentUser, permissions, role]);

  // Refresh permissions (useful after role changes)
  const refreshPermissions = useCallback(() => {
    setLoading(true);
    loadPermissions();
  }, [currentUser]);

  return {
    permissions,
    loading,
    role,
    roleLabel,
    hasPermission,
    canManageTournament,
    canEditTournament,
    canCancelTournament,
    canDeleteTournament,
    canCreateTournament,
    canRegisterForTournaments,
    canAccessRefereeDashboard,
    canViewAllTournaments,
    canAccessAdminPanel,
    refreshPermissions,
    isAdmin: role === 'admin',
    isOrganizer: role === 'organizer' || role === 'admin',
    isReferee: role === 'referee' || role === 'organizer' || role === 'admin'
  };
};

export default usePermissions;
