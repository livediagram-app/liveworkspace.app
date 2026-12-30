// The words people search for a template by, beyond its title and description (docs/specs/008-canvas/canvas-and-palette.md
// "Template categories", Search): other names for it and the job it does. Pure data.
import type { TemplateKind } from './templates';

const OWN_KEYWORDS: Readonly<Record<TemplateKind, readonly string[]>> = {
  // The blanks.
  blank: ['empty', 'scratch', 'new', 'canvas', 'nothing'],
  'blank-article': [
    'empty',
    'article',
    'document',
    'doc',
    'write',
    'writing',
    'report',
    'essay',
    'word',
  ],
  'working-backwards': [
    'pr faq',
    'prfaq',
    'press release',
    'amazon',
    'six pager',
    'product proposal',
    'faq',
    'launch',
  ],
  article: ['article', 'project', 'document', 'doc', 'brief', 'report', 'writing', 'memo', 'blog'],
  // The written documents (article-templates.ts).
  'meeting-notes': [
    'minutes',
    'meeting',
    'agenda',
    'actions',
    'decisions',
    'standup',
    'notes',
    'document',
  ],
  'lesson-plan': ['lesson', 'teacher', 'teaching', 'school', 'class', 'science', 'plan'],
  'business-proposal': [
    'proposal',
    'pitch',
    'client',
    'quote',
    'quotation',
    'pricing',
    'contract',
    'bid',
    'word',
  ],
  'design-doc': [
    'design document',
    'rfc',
    'spec',
    'specification',
    'technical',
    'engineering',
    'architecture',
  ],
  'status-report': ['report', 'status', 'progress', 'update', 'project', 'rag', 'risks', 'monthly'],
  'cover-letter': ['cover letter', 'letter', 'job', 'application', 'career', 'hiring'],
  'product-one-pager': [
    'one pager',
    'product brief',
    'prd',
    'feature',
    'spec',
    'summary',
    'roadmap',
  ],
  'research-report': [
    'research',
    'study',
    'paper',
    'white paper',
    'findings',
    'footnotes',
    'references',
    'survey',
  ],
  newsletter: ['newsletter', 'bulletin', 'update', 'email', 'news', 'issue', 'digest'],
  'case-study': [
    'case study',
    'success story',
    'customer story',
    'results',
    'testimonial',
    'client',
  ],
  'onboarding-handbook': [
    'handbook',
    'onboarding',
    'new joiner',
    'new starter',
    'employee',
    'guide',
    'checklist',
  ],

  'standard-operating-procedure': [
    'sop',
    'procedure',
    'process',
    'steps',
    'how to',
    'runbook',
    'work instruction',
  ],
};

/** The words a template is searched by. */
export function templateKeywords(kind: TemplateKind): readonly string[] {
  return OWN_KEYWORDS[kind];
}
