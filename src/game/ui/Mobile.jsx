// Interface smartphone du jeu : remplace la barre du haut et le panneau latéral quand l'écran est celui d'un téléphone.
//   - en haut, les quatre chiffres clés (deniers, population, vivres, emplois), la date et la vitesse ;
//   - en bas (à droite, téléphone à l'horizontale), cinq onglets au pouce : Bâtir, Cité, Objectifs, Carte, Menu ;
//   - chaque onglet ouvre un tiroir ; choisir un bâtiment le referme pour laisser la carte libre ;
//   - outil en main ou bâtiment touché : une fiche au-dessus des onglets, avec le bouton « Annuler » ;
//   - sur la carte : boutons de zoom et de rotation, pour jouer d'une seule main.
// Les blocs de gestion (impôts, Rome, objectifs…) sont ceux du panneau d'ordinateur (Panels.jsx).
import { useEffect, useState } from 'react';
import { K, DEFS, G, CATEGORIES, MONTHS } from '../engine/defs.js';
import { LangSelect } from '../../i18n/index.js';
import { TOOL_CLEAR, TOOL_NONE, OVERLAYS, areaTool } from '../constants.js';
import { fmt, toolLabel, infoText, CategoryTabs, Management, Rome, Goals, Events, Labor } from './Panels.jsx';

// Écran de téléphone : étroit (à la verticale) ou très bas (à l'horizontale).
const PHONE_QUERY = '(max-width: 760px), (max-height: 500px)';
const LANDSCAPE_QUERY = '(max-height: 500px) and (orientation: landscape)';

/** Disposition du téléphone : 'portrait', 'paysage', ou null sur un grand écran. Suit la rotation de l'appareil. */
export function usePhone() {
  const read = () => {
    if (typeof window === 'undefined' || !window.matchMedia || !window.matchMedia(PHONE_QUERY).matches) return null;
    return window.matchMedia(LANDSCAPE_QUERY).matches ? 'paysage' : 'portrait';
  };
  const [layout, setLayout] = useState(read);
  useEffect(() => {
    const on = () => setLayout(read());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on); };
  }, []);
  return layout;
}

// Pictogrammes au trait (24 × 24), dessinés ici pour ne dépendre d'aucune police d'icônes.
const PATHS = {
  build: 'M3 10 12 4l9 6M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 20h18',
  city: 'M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1M15 5v4M9 10v4M17 15v4',
  goals: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 12h.01',
  map: 'M12 3 3 8l9 5 9-5-9-5M3 12.5l9 5 9-5M3 17l9 5 9-5',
  more: 'M4 7h16M4 12h16M4 17h16',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  left: 'M4 5v5h5M4.6 10A8 8 0 1 1 6.3 17.7',
  right: 'M20 5v5h-5M19.4 10A8 8 0 1 0 17.7 17.7',
};
function Ico({ name }) {
  return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}

const TABS = [
  { id: 'build', icon: 'build', label: 'Bâtir', title: 'Construire' },
  { id: 'city', icon: 'city', label: 'Cité', title: 'Gérer la cité' },
  { id: 'goals', icon: 'goals', label: 'Objectifs', title: 'Objectifs de la province' },
  { id: 'map', icon: 'map', label: 'Carte', title: 'Carte et calques' },
  { id: 'more', icon: 'more', label: 'Menu', title: 'Partie' },
];
const SPEEDS = ['II', '▶', '▶▶', '▶▶▶', '×4'];

// Coût d'un outil, sur sa carte : « 30 dn », « 300 dn + 20 marbre ».
const costOf = (k) => (k === K.None ? '2 dn / case' : `${DEFS[k].cost} dn${DEFS[k].marble ? ` + ${DEFS[k].marble} marbre` : ''}`);

export function MobileUI({ game: g, layout, speed, setSpeed, overlay, setOverlay, actions, setModal, cat, setCat, tool, selectTool, cancel, selected, act, miniOn, setMiniOn, camera, preview }) {
  // Onglet ouvert dans le tiroir (null : tiroir fermé, carte libre).
  const [tab, setTab] = useState(null);
  // Un bâtiment touché sur la carte referme le tiroir : sa fiche s'affiche à la place.
  useEffect(() => { if (selected) setTab(null); }, [selected]);

  const net = g.LastIncome - g.LastExpend;
  const fp = g.LastProd[G.Wheat] + g.LastProd[G.Veg] + g.LastProd[G.Fish];
  const fc = g.LastCons[G.Wheat] + g.LastCons[G.Veg] + g.LastCons[G.Fish];
  // Pastille d'alerte sur l'onglet « Cité » : requête de César ou raid annoncé.
  const alert = g.Req.Active || g.RaidIn > 0;

  // Choisir un outil referme le tiroir, pour poser le bâtiment sur la carte.
  const pick = (t) => { selectTool(t); setTab(null); };
  const open = (modal) => { setTab(null); setModal(modal); };
  const toolOn = tool !== TOOL_NONE;
  const toolKind = tool === TOOL_CLEAR ? K.None : tool;
  const toolTip = toolOn ? toolLabel(toolKind, true)[1] : '';
  const toolName = toolOn ? `${tool === TOOL_CLEAR ? 'Déblayer' : DEFS[tool].name} · ${costOf(toolKind)}` : '';
  const dragHint = tool === TOOL_CLEAR || tool === K.Road || areaTool(tool) ? 'Glissez le doigt pour tracer, levez pour valider.' : 'Posez le doigt sur la carte, levez pour construire.';
  const [infoTitle, info] = selected ? infoText(g, selected, '', TOOL_NONE) : ['', []];

  return (
    <>
      {/* Chiffres clés, date et vitesse. */}
      <header className="im-hud">
        <div className="im-stats">
          <div className={g.Money < 0 ? 'neg' : ''}><small>Deniers</small><b>{fmt(g.Money)}</b><em className={net < 0 ? 'neg' : 'pos'}>{net >= 0 ? '+' : ''}{net}</em></div>
          <div><small>Pop.</small><b>{fmt(g.population())}</b></div>
          <div className={g.food() < fc ? 'warn' : ''}><small>Vivres</small><b>{fmt(g.food())}</b><em>{fp - fc >= 0 ? '+' : ''}{Math.round(fp - fc)}</em></div>
          <div className={g.Labor < g.JobsNeeded ? 'warn' : ''}><small>Emplois</small><b>{g.Employed}/{g.JobsNeeded}</b></div>
        </div>
        <div className="im-time">
          <span className="im-date">{MONTHS[g.Month % 12]} an {g.year()}</span>
          <div className="im-speed" role="group" aria-label="Vitesse du jeu">
            {SPEEDS.map((l, i) => <button type="button" key={l} className={speed === i ? 'on' : ''} aria-pressed={speed === i} aria-label={i ? `Vitesse ${i}` : 'Pause'} onClick={() => setSpeed(i)}>{l}</button>)}
          </div>
        </div>
      </header>

      {/* Caméra d'une seule main : zoom et rotation. */}
      {!tab && (
        <div className="im-cam">
          <button type="button" aria-label="Zoomer" onClick={() => camera.zoom(0.8)}><Ico name="plus" /></button>
          <button type="button" aria-label="Dézoomer" onClick={() => camera.zoom(1.25)}><Ico name="minus" /></button>
          <button type="button" aria-label="Tourner la vue à gauche" onClick={() => camera.rotate(-Math.PI / 8)}><Ico name="left" /></button>
          <button type="button" aria-label="Tourner la vue à droite" onClick={() => camera.rotate(Math.PI / 8)}><Ico name="right" /></button>
        </div>
      )}

      {/* Outil en main : nom, coût sous le doigt ou mode d'emploi, et annulation. */}
      {!tab && toolOn && (
        <div className="im-ctx">
          <div className="im-ctx-text"><b>{toolName}</b><small>{preview || dragHint}</small><small className="muted">{toolTip}</small></div>
          <button type="button" className="im-cancel" onClick={cancel}>✕ Annuler</button>
        </div>
      )}
      {/* Bâtiment touché : sa fiche. */}
      {!tab && !toolOn && selected !== 0 && (
        <div className="im-ctx info">
          <div className="im-ctx-text"><b>{infoTitle}</b>{info.map((l) => <small key={l}>{l}</small>)}</div>
          <button type="button" className="im-close" onClick={cancel} aria-label="Fermer la fiche">×</button>
        </div>
      )}

      {/* Tiroir de l'onglet ouvert. */}
      {tab && (
        <section className="im-sheet" aria-label={TABS.find((t) => t.id === tab).title}>
          <div className="im-sheet-head">
            <h3>{TABS.find((t) => t.id === tab).title}</h3>
            <button type="button" className="im-close" onClick={() => setTab(null)} aria-label="Fermer">×</button>
          </div>
          <div className="im-sheet-body">
            {tab === 'build' && (
              <>
                <CategoryTabs cat={cat} setCat={setCat} />
                <div className="im-tools">
                  {CATEGORIES[cat].kinds.map((k) => {
                    const t = k === K.None ? TOOL_CLEAR : k;
                    const locked = k !== K.None && g.locked(k);
                    return (
                      <button type="button" key={k} className={tool === t ? 'on' : ''} disabled={locked} onClick={() => pick(t)}>
                        <b>{k === K.None ? 'Déblayer' : DEFS[k].name}</b>
                        <small>{locked ? 'Indisponible ici' : costOf(k)}</small>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
            {tab === 'city' && (
              <>
                <Rome game={g} act={act} />
                <div className="im-row2">
                  <button type="button" className="iu-btn" onClick={() => open('trade')}>Commerce</button>
                  <button type="button" className="iu-btn" onClick={() => open('advisor')}>Conseillers</button>
                </div>
                <Management game={g} act={act} />
                <Events game={g} />
                <Labor game={g} />
              </>
            )}
            {tab === 'goals' && (
              <>
                <p className="im-when">{MONTHS[g.Month % 12]} an {g.year()}</p>
                <Goals game={g} />
                <Events game={g} />
                <button type="button" className="iu-btn" onClick={() => open('advisor')}>Rapport des conseillers</button>
              </>
            )}
            {tab === 'map' && (
              <>
                <button type="button" className={`iu-btn ${miniOn ? 'on' : ''}`} aria-pressed={miniOn} onClick={() => setMiniOn(!miniOn)}>Minicarte : {miniOn ? 'affichée' : 'masquée'}</button>
                <h4>Calques d’information</h4>
                <div className="im-layers">
                  {OVERLAYS.map((o, i) => <button type="button" key={o.name} className={overlay === i ? 'on' : ''} aria-pressed={overlay === i} onClick={() => { setOverlay(i); setTab(null); }}>{o.name}</button>)}
                </div>
              </>
            )}
            {tab === 'more' && (
              <>
                <div className="im-row2">
                  <button type="button" className="iu-btn" onClick={() => { actions.save(); setTab(null); }}>Sauvegarder</button>
                  <button type="button" className="iu-btn" onClick={() => { actions.exportSave(); setTab(null); }}>Exporter</button>
                  <button type="button" className="iu-btn" onClick={() => open('help')}>Aide</button>
                  <button type="button" className="iu-btn" onClick={actions.menu}>Menu principal</button>
                </div>
                <LangSelect className="iu-select im-lang" />
                <p className="muted small">La partie est aussi sauvegardée automatiquement chaque année.</p>
              </>
            )}
          </div>
        </section>
      )}

      {/* Onglets au pouce. */}
      <nav className="im-tabs" aria-label="Sections du jeu">
        {TABS.map((t) => (
          <button type="button" key={t.id} className={tab === t.id ? 'on' : ''} aria-pressed={tab === t.id} onClick={() => setTab(tab === t.id ? null : t.id)}>
            <Ico name={t.icon} /><span>{t.label}</span>
            {t.id === 'city' && alert && <i className="im-dot" aria-label="Alerte" />}
            {t.id === 'map' && overlay !== 0 && <i className="im-dot gold" />}
          </button>
        ))}
      </nav>
    </>
  );
}
