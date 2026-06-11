import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import TourForm, { tourToFormState } from '../components/forms/TourForm';
import { api } from '../services/api';
import './AddPage.css';

function EditTourPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [artistId, setArtistId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getTour(id)
      .then((tour) => {
        setInitial(tourToFormState(tour));
        setArtistId(tour.artist_id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const submit = async (payload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.updateTour(id, payload);
      setSuccess('Tour updated!');
      setTimeout(() => navigate(`/?tour=${artistId}`), 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="add-page">
      <Link to="/" className="back-link">← Back to map</Link>
      <h1>Edit tour</h1>

      {error && <div className="add-alert add-alert-error">{error}</div>}
      {success && <div className="add-alert add-alert-success">{success}</div>}

      {loading && <p className="add-muted">Loading tour data...</p>}
      {!loading && initial && (
        <TourForm
          initial={initial}
          submitLabel="Save changes"
          onSubmit={submit}
          submitting={submitting}
          lockArtist
        />
      )}
    </div>
  );
}

export default EditTourPage;
