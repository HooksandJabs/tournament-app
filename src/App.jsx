// src/App.jsx
import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { TwitchProvider } from './context/TwitchContext';
import { AuthProvider } from './context/AuthContext';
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
import AuthCallback from './pages/AuthCallback';

// Protected Pages
import Dashboard from './pages/Dashboard';
import CreateTournament from './pages/CreateTournament';
import ProfileSettings from './pages/ProfileSettings';
import Structure from './pages/Structure';
import BracketManagement from './pages/BracketManagement';
import TournamentManagement from './pages/TournamentManagement';
import StreamSetup from './pages/StreamSetup';
import RefereeInterface from './pages/RefereeInterface';
import AdminPanel from './pages/AdminPanel';

import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <TwitchProvider>
        <Router basename="/tournament-app">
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

                {/* Twitch OAuth Callback */}
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/auth/twitch/callback" element={<AuthCallback />} />

                {/* Protected Routes */}
                <Route path="/dashboard" element={
                  <ProtectedRoute><Dashboard /></ProtectedRoute>
                } />
                <Route path="/create" element={
                  <ProtectedRoute><CreateTournament /></ProtectedRoute>
                } />
                <Route path="/tournament/:id/edit" element={
                  <ProtectedRoute><CreateTournament /></ProtectedRoute>
                } />

                {/* Tournament Management — the real organizer hub */}
                <Route path="/tournament/:id/manage" element={
                  <ProtectedRoute><TournamentManagement /></ProtectedRoute>
                } />

                {/* Bracket Management — standalone demo bracket tool */}
                <Route path="/bracket" element={
                  <ProtectedRoute><BracketManagement /></ProtectedRoute>
                } />

                {/* Referee Dashboard */}
                <Route path="/tournament/:id/referee" element={
                  <ProtectedRoute><RefereeInterface /></ProtectedRoute>
                } />

                <Route path="/ProfileSettings" element={
                  <ProtectedRoute><ProfileSettings /></ProtectedRoute>
                } />
                <Route path="/structure" element={
                  <ProtectedRoute><Structure /></ProtectedRoute>
                } />
                <Route path="/streamsetup" element={
                  <ProtectedRoute><StreamSetup /></ProtectedRoute>
                } />

                {/* Admin Panel */}
                <Route path="/admin" element={
                  <ProtectedRoute><AdminPanel /></ProtectedRoute>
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
