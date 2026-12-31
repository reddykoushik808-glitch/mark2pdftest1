'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { z } from 'zod';
import { FONT_OPTIONS, resolveTokens, THEME_PRESETS } from '../../themes/tokens';
import { useDocumentStore } from '../../store/document-store';
import { THEME_IDS, tokenOverridesSchema } from '../../types/document';

const key = 'mark2pdf-style-presets';
const presetsSchema = z.array(z.object({ name: z.string(), themeId: z.enum(THEME_IDS), overrides: tokenOverridesSchema }));
type SavedPreset = z.infer<typeof presetsSchema>[number];

export function ThemeSelector() {
  const doc = useDocumentStore(s => s.document);
  const setTheme = useDocumentStore(s => s.setTheme);
  const setToken = useDocumentStore(s => s.setTokenOverride);
  const applyPreset = useDocumentStore(s => s.applyPreset);
  const notify = useDocumentStore(s => s.notify);
  const [name, setName] = useState('');
  const [saved, setSaved] = useState<SavedPreset[]>(() => {
    try { return presetsSchema.parse(JSON.parse(localStorage.getItem(key) ?? '[]')); } catch { return []; }
  });
  const tokens = resolveTokens(doc.themeId, doc.overrides);
  const order = ['editorial', 'minimal', 'academic', 'developer', ...THEME_IDS.filter(id => !['editorial', 'minimal', 'academic', 'developer'].includes(id))] as const;

  function save() {
    const presetName = name.trim();
    if (!presetName) return;
    const next = [...saved.filter(item => item.name !== presetName), { name: presetName, themeId: doc.themeId, overrides: doc.overrides }];
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaved(next);
      setName('');
      notify('Theme preset saved.');
    } catch {
      notify('Could not save the theme preset.');
    }
  }
  return <div className="publishing-stack">
    <div className="theme-grid" role="group" aria-label="Document themes">{order.map(id => {
      const preset = THEME_PRESETS[id];
      const active = doc.themeId === id;
      return <button key={id} type="button" aria-pressed={active} title={preset.description} onClick={() => setTheme(id)} className="theme-sample">
        <span className="theme-sample-paper" aria-hidden="true" style={{ fontFamily: preset.tokens.fontFamily }}>
          <b>Aa</b><i/><i/><span className="mini-table"/>
        </span>
        <span>{id === 'developer' ? 'Technical' : preset.name}</span>
        {active && <Check size={14} className="template-selected"/>}
      </button>;
    })}</div>
    <div className="publishing-field-grid">
      <label>Typeface<select value={tokens.fontFamily} onChange={event => setToken('fontFamily', event.target.value)}>
        {!FONT_OPTIONS.some(font => font.value === tokens.fontFamily) && <option value={tokens.fontFamily}>{tokens.fontFamily.split(',')[0]}</option>}
        {FONT_OPTIONS.map(font => <option key={font.value} value={font.value}>{font.label}</option>)}
      </select></label>
      <label>Accent<input type="color" value={tokens.accent} onChange={event => setToken('accent', event.target.value)}/></label>
    </div>
    {saved.length > 0 && <label className="publishing-label">Saved presets
      <select value="" onChange={event => {
        const preset = saved.find(item => item.name === event.target.value);
        if (preset) applyPreset(preset.themeId, preset.overrides);
      }}>
        <option value="" disabled>Choose a preset</option>
        {saved.map(preset => <option key={preset.name}>{preset.name}</option>)}
      </select>
    </label>}
    <form className="publishing-stack" onSubmit={event => { event.preventDefault(); save(); }}>
      <input aria-label="Preset name" placeholder="Preset name" value={name} onChange={event => setName(event.target.value)}/>
      <button className="publishing-secondary" disabled={!name.trim()}>Save as preset</button>
    </form>
  </div>;
}
