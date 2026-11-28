import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortcutUrl } from '../src/shortcut.js';

test('shortcutUrl encodes', () => {
  assert.equal(shortcutUrl('Wecker stellen', '06:45'), 'shortcuts://run-shortcut?name=Wecker%20stellen&input=text&text=06%3A45');
});
