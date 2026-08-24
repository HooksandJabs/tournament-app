// src/pages/Structure.jsx
import React from 'react';
import { Container, Card } from 'react-bootstrap';

const Structure = () => {
  return (
    <Container className="py-4">
      <Card>
        <Card.Header>
          <h2 className="mb-0">Project Structure</h2>
        </Card.Header>
        <Card.Body>
          <pre className="bg-light p-3 rounded" style={{ fontFamily: 'monospace' }}>
{`tournament-app/
├── node_modules/
├── public/
│   └── vite.svg
├── src/
│   ├── components/
│   │   ├── layout/
│   │   │   └── Navbar.jsx
│   │   ├── tournament/
│   │   │   ├── TournamentCard.jsx
│   │   │   └── TournamentList.jsx
│   │   ├── auth/
│   │   │   └── LoginForm.jsx
│   │   └── common/
│   │       ├── Button.jsx
│   │       └── Card.jsx
│   ├── pages/
│   │   ├── Home.jsx
│   │   ├── About.jsx
│   │   ├── Login.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Structure.jsx
│   │   ├── Tournaments.jsx
│   │   └── CreateTournament.jsx
│   ├── assets/
│   │   └── images/
│   ├── styles/
│   │   └── globals.css
│   ├── utils/
│   │   └── helpers.js
│   ├── services/
│   │   ├── authService.js
│   │   └── tournamentService.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
└── vite.config.js`}
          </pre>

          <div className="mt-4">
            <h4>Directory Explanations</h4>
            <ul className="list-group">
              <li className="list-group-item">
                <strong>components/</strong> - Reusable UI components organized by feature
                <ul className="mt-2">
                  <li><strong>layout/</strong> - Layout components like Navbar</li>
                  <li><strong>tournament/</strong> - Tournament-specific components</li>
                  <li><strong>auth/</strong> - Authentication-related components</li>
                  <li><strong>common/</strong> - Shared components used across the app</li>
                </ul>
              </li>
              <li className="list-group-item">
                <strong>pages/</strong> - Main page components for each route
              </li>
              <li className="list-group-item">
                <strong>assets/</strong> - Static files like images and icons
              </li>
              <li className="list-group-item">
                <strong>styles/</strong> - Global CSS and theme configurations
              </li>
              <li className="list-group-item">
                <strong>utils/</strong> - Helper functions and utilities
              </li>
              <li className="list-group-item">
                <strong>services/</strong> - API calls and data management services
              </li>
            </ul>
          </div>

          <div className="mt-4">
            <h4>Key Files</h4>
            <ul className="list-group">
              <li className="list-group-item">
                <strong>App.jsx</strong> - Main application component with routing
              </li>
              <li className="list-group-item">
                <strong>main.jsx</strong> - Application entry point
              </li>
              <li className="list-group-item">
                <strong>vite.config.js</strong> - Vite configuration settings
              </li>
              <li className="list-group-item">
                <strong>index.html</strong> - HTML template file
              </li>
            </ul>
          </div>
        </Card.Body>
      </Card>
    </Container>
  );
};

export default Structure;