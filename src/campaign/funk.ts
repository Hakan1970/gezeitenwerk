import type { SpeakerId } from '../shared/types';
import type { Action } from './types';

/** Kurzform für einen Funkspruch */
export const funk = (speaker: SpeakerId, text: string): Action => ({ type: 'radio', speaker, text });
