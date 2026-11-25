import { render } from 'preact';
import { App } from './App.tsx';
import { initializeAppearance } from './util/appearance.ts';
import { localPasskeyUrl } from './util/webauthn.ts';
import './styles.css';
import './component/system/modules.css';

initializeAppearance();

const canonicalUrl = localPasskeyUrl(window.location.href);

if (canonicalUrl) {
  window.location.replace(canonicalUrl);
} else {
  render(<App />, document.getElementById('app')!);
}
