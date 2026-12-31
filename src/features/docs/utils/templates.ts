import type { DocumentRecord } from '../types/document';

export interface Template {
  name: string;
  category: 'Work' | 'Reports' | 'Saved';
  source: string;
  images?: DocumentRecord['images'];
}

export const templates: Template[] = [
  { name: 'Client proposal', category: 'Work', source: '# {{Project title}} proposal\n\nPrepared for {{Client name}} on {{Date}}.\n\n## Scope of work\n\n- Deliverable and expected outcome\n\n## Project timeline\n\n| Phase | Due date |\n| --- | --- |\n| Kickoff | {{Date}} |\n\n## Next steps\n\nConfirm scope and schedule the kickoff.' },
  { name: 'Statement of work', category: 'Work', source: '# Statement of work\n\n**Client** {{Client name}}  \n**Project** {{Project title}}\n\n## Deliverables\n\n## Out of scope\n\n## Acceptance criteria\n\n## Sign-off\n\nEffective {{Date}}.' },
  { name: 'Project report', category: 'Reports', source: '# {{Project title}} status report\n\nReporting date {{Date}}\n\n## Summary\n\n## Progress\n\n| Milestone | Status |\n| --- | --- |\n| First milestone | In progress |\n\n## Risks and next steps\n' },
  { name: 'Blank document', category: 'Work', source: '' },
];
