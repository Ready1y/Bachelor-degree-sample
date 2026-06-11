import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import BandForm, { artistToFormState } from '../components/forms/BandForm';
import { api } from '../services/api';
import './AddPage.css';

function EditBandPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    setLoading(true);
    api
      .getArtist(id)
      .then((artist) => setInitial(artistToFormState(artist)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    const name = initial?.band?.name || 'this band';
    if (!window.confirm(`Delete "${name}" permanently? This removes the band, its albums, songs and tours from the database.`)) {
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await api.deleteArtist(id);
      navigate('/');
    } catch (err) {
      setError(err.message);
      setDeleting(false);
    }
  };

  const submit = async (payload) => {
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      await api.updateArtist(id, payload);
      setSuccess('Band updated!');
      setTimeout(() => navigate(`/artists/${id}`), 800);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="add-page">
      <Link to={`/artists/${id}`} className="back-link">← Back to band</Link>
      <div className="add-page-head">
        <h1>Edit band</h1>
        {initial && (
          <button
            type="button"
            className="add-danger-btn"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : '🗑 Delete band'}
          </button>
        )}
      </div>

      {error && <div className="add-alert add-alert-error">{error}</div>}
      {success && <div className="add-alert add-alert-success">{success}</div>}

      {loading && <p className="add-muted">Loading band data...</p>}
      {!loading && initial && (
        <BandForm
          initial={initial}
          submitLabel="Save changes"
          onSubmit={submit}
          submitting={submitting}
        />
      )}
    </div>
  );
}

export default EditBandPage;
