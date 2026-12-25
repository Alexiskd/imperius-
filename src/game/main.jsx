// Entrée de jeu.html. Le jeu est gratuit : il démarre directement, sans achat ni compte.
import { createRoot } from 'react-dom/client';
import { TRANSLATE_EMAIL } from '../config.js';
import { startTranslation } from '../i18n/index.js';
import GameApp from './GameApp.jsx';
import { mountDataBanner } from '../shared/dataBanner.js';
import './game.css';
import './ui/mobile.css'; // interface smartphone : après game.css, pour passer devant ses règles

startTranslation({ email: TRANSLATE_EMAIL });
mountDataBanner(); // bandeau « données utilisées pour l'entraînement d'IA », tout en haut de la page
createRoot(document.getElementById('root')).render(<GameApp />); // sans StrictMode : un seul contexte WebGL
