// Fenêtre de dons, sur le modèle de la composante Don de GobaiWebService : montants rapides ou montant libre,
// paiement par carte bancaire sur la page sécurisée de Stripe, puis retour ici (remerciement, ou annulation
// sans prélèvement). Ni objectif, ni limite, ni total collecté. Le don est facultatif : le jeu reste gratuit.
import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelDonation, captureDonation, createDonationOrder, fetchDonationConfig } from './api.js';
import { rememberDonation, takeDonationReturn } from './retour.js';
import '../shared/fenetre.css';
import './dons.css';

// Montants rapides proposés, en euros.
const PRESETS = [5, 10, 20, 50, 100];
// Montant maximal : même borne que l'API.
const MAX_AMOUNT = 100000;

// money : met un montant en forme, en français, en euros, avec des décimales seulement si besoin.
const money = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export function Dons({ open, onClose }) {
  // Configuration des dons (ouverture, mode test, montant minimum) ; null pendant le chargement.
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState('');
  // Montant saisi, « 10 » au départ.
  const [amountText, setAmountText] = useState('10');
  const [error, setError] = useState('');
  // Montant du don confirmé, pour le remerciement.
  const [thanks, setThanks] = useState(null);
  const [notice, setNotice] = useState('');
  // Paiement en cours d'ouverture.
  const [busy, setBusy] = useState(false);
  // Référence : le composant est-il encore monté.
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // À l'ouverture : remet les messages à zéro, traite le retour de Stripe, charge la configuration.
  useEffect(() => {
    if (!open) return undefined;
    const ctrl = new AbortController();
    setLoadError(''); setError(''); setThanks(null); setNotice(''); setBusy(false);
    // Retour de la page de paiement : on confirme le don auprès du serveur, ou on ferme la page abandonnée.
    const back = takeDonationReturn();
    if (back?.kind === 'paid') {
      captureDonation(back.id).then((r) => { if (alive.current) setThanks(r.amount); }, (e) => { if (alive.current) setError(e.message); });
    } else if (back?.kind === 'cancelled') {
      setNotice('Don annulé : rien n’a été prélevé.');
      if (back.id) cancelDonation(back.id).catch(() => {});
    }
    fetchDonationConfig(ctrl.signal).then(setConfig, (e) => { if (e.name !== 'AbortError') setLoadError(e.message); });
    // Échap ferme ; retour arrière depuis Stripe (page remise du cache) : libère le bouton.
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    const show = (e) => { if (e.persisted) setBusy(false); };
    window.addEventListener('keydown', key);
    window.addEventListener('pageshow', show);
    return () => { ctrl.abort(); window.removeEventListener('keydown', key); window.removeEventListener('pageshow', show); };
  }, [open, onClose]);

  // Montant saisi, en nombre ; la virgule vaut un point.
  const amount = Number(amountText.replace(',', '.'));

  // validate : le message d'erreur du montant, ou une chaîne vide s'il est valable.
  const validate = useCallback(() => {
    if (!config) return 'Chargement…';
    if (!amountText.trim() || !Number.isFinite(amount) || amount < config.minAmount) return `Montant minimum : ${money(config.minAmount)}.`;
    if (Math.round(amount * 100) / 100 !== amount) return 'Deux décimales au maximum.';
    if (amount > MAX_AMOUNT) return `Montant maximum : ${money(MAX_AMOUNT)}.`;
    return '';
  }, [amount, amountText, config]);

  // donate : crée le don auprès du serveur puis ouvre la page de paiement Stripe.
  const donate = useCallback(async () => {
    const problem = validate();
    if (problem) { setError(problem); return; }
    setError(''); setNotice(''); setBusy(true);
    try {
      const { id, url } = await createDonationOrder(amount);
      rememberDonation(id);
      window.location.assign(url); // page de paiement hébergée par Stripe ; retour ici ensuite
    } catch (e) {
      if (alive.current) { setError(e.message); setBusy(false); }
    }
  }, [amount, validate]);

  if (!open) return null;
  const problem = validate();

  return (
    <div className="fen-bg" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fen-dialog" role="dialog" aria-modal="true" aria-labelledby="dons-title">
        {/* En-tête : sur-titre, titre, pastille « Mode test », fermeture. */}
        <div className="fen-head">
          <div className="fen-titles">
            <span className="fen-kicker">Soutenir le projet</span>
            <div className="dons-titleline">
              <h2 id="dons-title" className="fen-title">Dons au développeur d’Imperium Urbis</h2>
              {config?.environment === 'test' && config.enabled && <span className="dons-chip">Mode test</span>}
            </div>
          </div>
          <button type="button" className="fen-close" onClick={onClose} aria-label="Fermer">×</button>
        </div>

        <div className="fen-content">
          {/* Roue d'attente, tant que la configuration n'est pas arrivée. */}
          {!config && !loadError && <div className="dons-wait"><span className="dons-spin big" aria-label="Chargement" /></div>}
          {loadError && <div className="dons-alert error">Impossible de charger les dons : {loadError}</div>}

          {config && (
            <>
              <p className="dons-text">Imperium Urbis est gratuit et sans publicité. Les dons sont facultatifs et vont au développeur du jeu.</p>

              {thanks !== null && <div className="dons-alert success">Merci pour votre don de {money(thanks)} !</div>}
              {notice && <div className="dons-alert info">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Fermer le message">×</button></div>}
              {error && <div className="dons-alert error">{error}<button type="button" onClick={() => setError('')} aria-label="Fermer le message">×</button></div>}

              {!config.enabled ? (
                <div className="dons-alert info">Les dons ne sont pas encore ouverts.</div>
              ) : (
                <>
                  {/* Montants rapides : un clic recopie le montant dans le champ. */}
                  <div className="dons-presets" role="group" aria-label="Montant du don">
                    {PRESETS.map((v) => (
                      <button key={v} type="button" aria-pressed={amount === v} onClick={() => { setAmountText(String(v)); setError(''); }}>{money(v)}</button>
                    ))}
                  </div>
                  <label className="dons-field">
                    Autre montant (€) · minimum {money(config.minAmount)}
                    <input type="text" inputMode="decimal" value={amountText} aria-label="Montant libre en euros" aria-invalid={Boolean(amountText) && Boolean(problem)}
                      onChange={(e) => { setAmountText(e.target.value); setError(''); }} />
                  </label>

                  <button type="button" className="dons-btn" disabled={busy || Boolean(problem)} onClick={donate}>
                    {busy && <span className="dons-spin" aria-hidden="true" />}
                    {busy ? 'Ouverture du paiement…' : `Donner ${problem ? '' : `${money(amount)} `}par carte bancaire`}
                  </button>
                  <p className="dons-caption">
                    Paiement par carte bancaire sur la page sécurisée de Stripe, puis retour ici.
                    Imperium Urbis ne voit jamais vos coordonnées bancaires.
                  </p>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
