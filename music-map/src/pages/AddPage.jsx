import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BandForm from '../components/forms/BandForm';
import TourForm from '../components/forms/TourForm';
import { api } from '../services/api';
import './AddPage.css';

function AddPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('band');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const submitBand = async (payload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const result = await api.createArtist(payload);
      setSuccess(`Band "${result.name}" created!`);
      setTimeout(() => navigate(`/artists/${result.id}`), 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const submitTour = async (payload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.createTour(payload);
      setSuccess('Tour created! Coordinates were resolved automatically.');
      setTimeout(() => navigate(`/?tour=${payload.artist_id}`), 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="add-page">
      <Link to="/" className="back-link">← Back to map</Link>
      <h1>Add data</h1>

      <div className="add-mode-tabs">
        <button
          type="button"
          className={mode === 'band' ? 'active' : ''}
          onClick={() => setMode('band')}
        >
          New band
        </button>
        <button
          type="button"
          className={mode === 'tour' ? 'active' : ''}
          onClick={() => setMode('tour')}
        >
          New tour
        </button>
      </div>

      {error && <div className="add-alert add-alert-error">{error}</div>}
      {success && <div className="add-alert add-alert-success">{success}</div>}

      {mode === 'band' ? (
        <BandForm submitLabel="Create band" onSubmit={submitBand} submitting={submitting} />
      ) : (
        <TourForm submitLabel="Create tour" onSubmit={submitTour} submitting={submitting} />
      )}
    </div>
  );
}

export default AddPage;
