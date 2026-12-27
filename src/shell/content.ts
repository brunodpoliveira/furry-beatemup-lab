// The content of the page: the JSON files of content/, checked with the same rules as `fb content-check`.

import fighters from '../../content/fighters.json';
import moves from '../../content/moves.json';
import rules from '../../content/rules.json';
import styles from '../../content/styles.json';
import { checkContent, type ContentResult } from '../content/check.ts';

export function loadContent(): ContentResult {
  return checkContent({ rules, moves, styles, fighters });
}
