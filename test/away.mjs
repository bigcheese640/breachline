// Leaving and coming back (pause + mute in the Y8 build), with fake window/document.
import assert from 'node:assert/strict';
import { watchAway } from '../src/logic/away.js';
const win = new EventTarget(), doc = Object.assign(new EventTarget(), { hidden: false }), got = [];
watchAway(v => got.push(v), win, doc);
const fire = (t, e) => t.dispatchEvent(new Event(e)), take = () => got.splice(0);
fire(win, 'focus'); fire(win, 'keydown'); assert.deepEqual(take(), []); // already here: nothing to report
fire(win, 'blur'); assert.deepEqual(take(), [true]); // clicked outside the game
doc.hidden = true; fire(doc, 'visibilitychange'); assert.deepEqual(take(), []); // then the tab is hidden too: reported once
doc.hidden = false; fire(doc, 'visibilitychange'); assert.deepEqual(take(), []); // tab visible again but not focused: still away
fire(win, 'focus'); assert.deepEqual(take(), [false]);
doc.hidden = true; fire(doc, 'visibilitychange'); doc.hidden = false; fire(doc, 'visibilitychange'); fire(win, 'pointerdown'); assert.deepEqual(take(), [true, false]); // phone: no blur/focus, a tap brings it back
console.log('AWAY TEST OK');
