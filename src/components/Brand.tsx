import { BADGE_SVG, WORDMARK_SVG } from './brandSvg';

/** Logo de la console : contenu SVG statique de la charte, sans donnée externe. */
export function Brand() {
  return (
    <a className="brand" href="./" aria-label="PiWee, Picrawler Control : accueil">
      <span className="badge" dangerouslySetInnerHTML={{ __html: BADGE_SVG }} />
      <span className="wmw">
        <span dangerouslySetInnerHTML={{ __html: WORDMARK_SVG }} />
        <span className="sub">Picrawler Control</span>
      </span>
    </a>
  );
}
