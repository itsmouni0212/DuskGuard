import { useState } from 'react';
import Home from './pages/home.jsx';
import CreateJourney from './pages/CreateJourney.jsx';
import Assessment from './pages/Assessment.jsx';
import TravellerDashboard from './pages/TravellerDashboard.jsx';
import ContactDashboard from './pages/ContactDashboard.jsx';

export default function App() {
  const [currentPage, setCurrentPage] = useState('home');
  const [journey, setJourney] = useState(null);
  const [assessment, setAssessment] = useState(null);

  const handleJourneyCreated = (newJourney) => {
    setJourney(newJourney);
    setCurrentPage('assessment');
  };

  const handleProceedToDashboard = (assessmentData) => {
    setAssessment(assessmentData);
    setCurrentPage('traveller');
  };

  return (
    <div className="app-container">
      <nav className="navbar">
        <div className="brand" onClick={() => setCurrentPage('home')}>
          DuskGuard
        </div>
        <div className="nav-links">
          <button className="btn btn-ghost" onClick={() => setCurrentPage('home')}>
            Home
          </button>
          <button className="btn btn-ghost" onClick={() => setCurrentPage('create')}>
            Plan Journey
          </button>
          <button className="btn btn-ghost" onClick={() => setCurrentPage('traveller')}>
            Traveller
          </button>
          <button className="btn btn-ghost" onClick={() => setCurrentPage('contact')}>
            Trusted Contact
          </button>
        </div>
      </nav>

      {currentPage === 'home' && <Home onNavigate={setCurrentPage} />}
      {currentPage === 'create' && (
        <CreateJourney onJourneyCreated={handleJourneyCreated} />
      )}
      {currentPage === 'assessment' && (
        <Assessment
          journey={journey}
          onProceedToDashboard={handleProceedToDashboard}
          onBack={() => setCurrentPage('create')}
        />
      )}
      {currentPage === 'traveller' && (
        <TravellerDashboard
          journey={journey}
          assessment={assessment}
          onUpdateJourney={setJourney}
          onNavigate={setCurrentPage}
        />
      )}
      {currentPage === 'contact' && (
        <ContactDashboard
          journey={journey}
          assessment={assessment}
          onUpdateJourney={setJourney}
          onNavigate={setCurrentPage}
        />
      )}
    </div>
  );
}