/**
 * Colori di griglia, assi e tooltip dei grafici Recharts per il tema corrente.
 * Recharts disegna in SVG con attributi, che non leggono le variabili CSS:
 * i valori arrivano da CHART_THEME (allineato ai token di src/index.css).
 */
import { createElement } from 'react';
import { useResolvedTheme } from '../../theme';

/**
 * Colori dei grafici per tema: Recharts disegna in SVG con attributi, che non
 * leggono le variabili CSS, quindi i valori stanno qui (allineati a src/index.css).
 * Serie: palette categorica validata, ordine fisso, con i passi scuri dedicati.
 * brand/brandSoft: il verde della grafica per i grafici a una o due serie;
 * contrast: linea sopra le barre.
 */
const SERIES_LIGHT = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948'];
const SERIES_DARK = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'];

export const CHART_THEME = {
  light: { fg: '#14160f', muted: '#6b6d63', grid: '#e1e0d9', surface: '#ffffff', cursor: '#ecebe3', series: SERIES_LIGHT, brand: '#518a28', brandSoft: '#c5dea8', contrast: '#14160f' },
  dark: { fg: '#f1f1ea', muted: '#a3a699', grid: '#2b2e25', surface: '#181a14', cursor: '#22251c', series: SERIES_DARK, brand: '#8cc152', brandSoft: '#3b5228', contrast: '#c8f169' },
} as const;

export function useChartTheme() {
  const theme = useResolvedTheme();
  const c = CHART_THEME[theme];
  return {
    theme,
    grid: c.grid,
    surface: c.surface,
    axis: c.muted,
    series: c.series,
    brand: c.brand,
    brandSoft: c.brandSoft,
    contrast: c.contrast,
    tick: { fontSize: 11, fill: c.muted },
    tooltip: {
      contentStyle: { background: c.surface, borderColor: c.grid, borderRadius: 10, color: c.fg },
      labelStyle: { color: c.fg },
      cursor: { fill: c.cursor },
    },
    /** Testo della legenda in colore testo (il colore della serie resta sull'icona). */
    legendFormatter: (value: string) => createElement('span', { style: { color: c.muted } }, value),
  };
}
