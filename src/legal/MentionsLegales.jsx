// Fenêtre « Mentions légales » de l'accueil (lien du pied de page, ou #mentions-legales dans l'adresse).
// Easter egg : un minuscule lien « start », presque invisible en bas de la fenêtre, ouvre le jeu.
import { useEffect } from 'react';
import { ORIGINE } from '../config.js';
import '../shared/fenetre.css';
import './legal.css';

export function MentionsLegales({ open, onClose }) {
  // Échap ferme la fenêtre.
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fen-bg" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fen-dialog legal-dialog" role="dialog" aria-modal="true" aria-labelledby="legal-title">
        <div className="fen-head">
          <div className="fen-titles">
            <span className="fen-kicker">Imperium Urbis</span>
            <h2 id="legal-title" className="fen-title">Mentions légales</h2>
          </div>
          <button type="button" className="fen-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <div className="fen-content legal-content">
          <section>
            <h3>Éditeur du site</h3>
            <p>Alexis Bouvet-Mallet, micro-entreprise<br />Conflans-Sainte-Honorine (78700), France<br />
              Contact : <a href="mailto:alexis_bouvet@icloud.com">alexis_bouvet@icloud.com</a> · 07 81 23 60 41<br />
              Directeur de la publication : Alexis Bouvet-Mallet</p>
          </section>
          <section>
            <h3>Hébergement</h3>
            <p>Render Services, Inc., San Francisco, Californie, États-Unis — <a href="https://render.com" target="_blank" rel="noreferrer">render.com</a></p>
          </section>
          <section>
            <h3>Dons</h3>
            <p>Le jeu est gratuit. Les dons sont facultatifs et traités par Stripe : aucune donnée de carte bancaire n’est reçue ni conservée par ce site.</p>
          </section>
          <section>
            <h3>Cookies et données</h3>
            <p>Un cookie technique (imperium_achat), strictement nécessaire, identifie votre navigateur pour retrouver vos sauvegardes en ligne. Toutes les données de sauvegarde de partie sont utilisées à des fins d’apprentissage de modèles d’IA, dans le but d’améliorer leurs performances de représentation d’arborescences de données.</p>
          </section>
          <section>
            <h3>Propriété intellectuelle</h3>
            <p>{ORIGINE} Caesar est une marque de son propriétaire, sans lien avec ce site. Le jeu Imperium Urbis, ses textes, visuels, vidéos et code sont la propriété de leur auteur. Toute reproduction sans autorisation est interdite.</p>
          </section>
          {/* Easter egg : lien discret qui ouvre le jeu. */}
          <a className="legal-egg" href="./jeu.html" title="start">start</a>
        </div>
      </div>
    </div>
  );
}
