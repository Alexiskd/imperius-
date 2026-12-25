// Configuration du site côté navigateur.

// Variables d'environnement (objet vide hors Vite, par exemple dans les tests Node).
const env = import.meta.env || {};

// Adresse e-mail facultative transmise à MyMemory (moteur de traduction) : relève son quota gratuit de 5 000 à 50 000 caractères par jour.
export const TRANSLATE_EMAIL = env.VITE_TRADUCTION_EMAIL || '';
