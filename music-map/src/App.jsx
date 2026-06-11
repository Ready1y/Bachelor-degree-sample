import { BrowserRouter, Routes, Route } from 'react-router-dom';
import MapPage from './pages/MapPage';
import ArtistDetailPage from './pages/ArtistDetailPage';
import AlbumPage from './pages/AlbumPage';
import AddPage from './pages/AddPage';
import EditBandPage from './pages/EditBandPage';
import EditTourPage from './pages/EditTourPage';
import AboutPage from './pages/AboutPage';
import StatsPage from './pages/StatsPage';
import './App.css';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MapPage />} />
        <Route path="/artists/:id" element={<ArtistDetailPage />} />
        <Route path="/artists/:id/edit" element={<EditBandPage />} />
        <Route path="/albums/:id" element={<AlbumPage />} />
        <Route path="/add" element={<AddPage />} />
        <Route path="/tours/:id/edit" element={<EditTourPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/stats" element={<StatsPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
