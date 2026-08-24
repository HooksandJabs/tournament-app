// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { TwitchProvider } from './context/TwitchContext';
import { AuthProvider } from './context/AuthContext';
import TwitchEmbed from './components/TwitchEmbed';
import NavigationBar from './components/layout/Navbar';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import About from './pages/About';
import Tournaments from './pages/Tournaments';
import TournamentDetail from './pages/TournamentDetail';
import TournamentBracket from './pages/TournamentBracket';

// Protected Pages
import Dashboard from './pages/Dashboard';
import CreateTournament from './pages/CreateTournament';
import ProfileSettings from './pages/ProfileSettings';
import Structure from './pages/Structure';
import BracketManagement from './pages/BracketManagement';
import StreamSetup from './pages/StreamSetup';
import TournamentManagement from './pages/TournamentManagement';
import AdminDashboard from './pages/AdminDashboard';

import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <TwitchProvider>
        <Router basename="/tournament-app">
          <TwitchEmbed />
          <div className="min-vh-100 d-flex flex-column">
            <NavigationBar />
            <main className="flex-grow-1">
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Home />} />
                <Route path="/tournaments" element={<Tournaments />} />
                <Route path="/tournament/:id" element={<TournamentDetail />} />
                <Route path="/tournament/:id/bracket" element={<TournamentBracket />} />
                <Route path="/about" element={<About />} />
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                
                {/* Protected Routes - Require Authentication */}
                <Route path="/dashboard" element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                } />
                
                {/* Tournament Creation and Management */}
                <Route path="/create" element={
                  <ProtectedRoute>
                    <CreateTournament />
                  </ProtectedRoute>
                } />
                <Route path="/tournament/:id/edit" element={
                  <ProtectedRoute>
                    <CreateTournament />
                  </ProtectedRoute>
                } />
                <Route path="/tournament/:id/manage" element={
                  <ProtectedRoute>
                    <TournamentManagement />
                  </ProtectedRoute>
                } />
                <Route path="/tournament/:id/bracket-manage" element={
                  <ProtectedRoute>
                    <TournamentBracket />
                  </ProtectedRoute>
                } />
                
                {/* User Profile */}
                <Route path="/profile" element={
                  <ProtectedRoute>
                    <ProfileSettings />
                  </ProtectedRoute>
                } />
                <Route path="/ProfileSettings" element={
                  <ProtectedRoute>
                    <ProfileSettings />
                  </ProtectedRoute>
                } />
                
                {/* Admin Routes */}
                <Route path="/admin" element={
                  <ProtectedRoute>
                    <AdminDashboard />
                  </ProtectedRoute>
                } />
                
                {/* Tournament Tools */}
                <Route path="/structure" element={
                  <ProtectedRoute>
                    <Structure />
                  </ProtectedRoute>
                } />
                <Route path="/bracket" element={
                  <ProtectedRoute>
                    <BracketManagement />
                  </ProtectedRoute>
                } />
                <Route path="/streamsetup" element={
                  <ProtectedRoute>
                    <StreamSetup />
                  </ProtectedRoute>
                } />
                <Route path="/referee" element={
                  <ProtectedRoute>
                    <StreamSetup />
                  </ProtectedRoute>
                } />
              </Routes>
            </main>
          </div>
        </Router>
      </TwitchProvider>
    </AuthProvider>
  );
}

export default App;
