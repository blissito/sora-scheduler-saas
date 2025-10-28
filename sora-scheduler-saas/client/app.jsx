import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import Router from 'preact-router';
import { useAuth } from './hooks/useAuth.js';

// Styles
import './styles.css';

// Components
import { Navbar } from './components/Layout/Navbar.jsx';
import { Login } from './components/Auth/Login.jsx';
import { Register } from './components/Auth/Register.jsx';
import { Dashboard } from './components/Dashboard/Dashboard.jsx';
import { VideoLibrary } from './components/Library/VideoLibrary.jsx';
import { Channels } from './components/Channels/Channels.jsx';
import { Billing } from './components/Billing/Billing.jsx';
import { VideoGenerator } from './components/VideoGenerator/VideoGenerator.jsx';
import Referrals from './components/Referrals/Referrals.jsx';

function App() {
  const { isAuthenticated, isLoading, init } = useAuth();

  useEffect(() => {
    init();
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Router>
        <Register path="/register" />
        <Login default />
      </Router>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Router>
          <Dashboard path="/" />
          <VideoGenerator path="/generate" />
          <VideoLibrary path="/library" />
          <Channels path="/channels" />
          <Billing path="/billing" />
          <Referrals path="/referrals" />
        </Router>
      </main>
    </div>
  );
}

render(<App />, document.getElementById('app'));
