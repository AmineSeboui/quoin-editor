import { coreBlocks, type AnyBlockDefinition } from 'quoin-editor';
import { bookmarkDemo } from './bookmark-demo';
import { EVERY_FEATURE } from './harness-extensions';
import { noteDemo } from './note-demo';
import { quizDemo } from './quiz-demo';
import { tickDemo } from './tick-demo';

const HOST_CALLOUT = new URLSearchParams(location.search).get('callout') === 'host';

// A host's copy of Quoin's callout with an editor of its own, which a read-only canvas draws through Quoin's callout
// preview rather than as Quoin's callout.
const hostCallout = (definition: AnyBlockDefinition): AnyBlockDefinition =>
  definition.type === 'CALLOUT' ? { ...definition, editor: () => null } : definition;

const ownTypes = EVERY_FEATURE ? coreBlocks : [...coreBlocks, bookmarkDemo, noteDemo, tickDemo, quizDemo];

export const blockTypes = HOST_CALLOUT ? ownTypes.map(hostCallout) : ownTypes;
