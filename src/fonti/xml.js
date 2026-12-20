// Lettura minima dei feed RSS.

import { decodificaEntita } from '../testo.js';

export function vociRss(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, voce]) => voce);
}

export function campiXml(voce, nome) {
  const forma = new RegExp(`<${nome}[^>]*>([\\s\\S]*?)</${nome}>`, 'g');
  return [...voce.matchAll(forma)].map(([, valore]) => {
    const cdata = valore.match(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/);
    return cdata ? cdata[1] : decodificaEntita(valore.trim());
  });
}
