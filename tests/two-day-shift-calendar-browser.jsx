import React from 'react';
import { createRoot } from 'react-dom/client';
import { ShiftSystems } from '../src/pages/Admin/Register/ShiftSystems';

const RealDate = Date;
window.Date = class extends RealDate {
  constructor(...args) { super(...(args.length ? args : [2026, 11, 21, 12])); }
  static now() { return new RealDate(2026, 11, 21, 12).getTime(); }
};
localStorage.setItem('defaultShiftSystem:guest', '(2x12hrs) Day / (2x12hrs) Night / 48hrs Off]');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function assert(value, message) { if (!value) throw new Error(message); }

async function run() {
  const root = createRoot(document.getElementById('root'));
  root.render(React.createElement(ShiftSystems));
  for (let i = 0; i < 150 && !document.querySelector('[title^="Green Shift - Day"]'); i++) await wait(20);
  const expected = [
    ['Green Shift', 'Blue Shift'], ['Green Shift', 'Blue Shift'],
    ['Red Shift', 'Green Shift'], ['Red Shift', 'Green Shift'],
    ['Blue Shift', 'Red Shift'], ['Blue Shift', 'Red Shift']
  ];
  let badgeSize;
  for (let offset = 0; offset < expected.length; offset++) {
    const day = String(21 + offset);
    const cells = [...document.querySelectorAll('[data-calendar-container] [title]')];
    const findBadge = (crew, type) => cells.find(el => el.title.startsWith(`${crew} - ${type}\n`) && el.parentElement.parentElement.firstElementChild.textContent.trim() === day);
    const dayBadge = findBadge(expected[offset][0], 'Day');
    const nightBadge = findBadge(expected[offset][1], 'Night');
    assert(dayBadge && dayBadge.title.includes('07:00 - 19:00'), `Wrong day assignment on December ${day}`);
    assert(nightBadge && nightBadge.title.includes('19:00 - 07:00'), `Wrong night assignment on December ${day}`);
    assert(dayBadge.textContent === expected[offset][0] && nightBadge.textContent === expected[offset][1], `Shift labels contain a day/night suffix on December ${day}`);
    assert(dayBadge.compareDocumentPosition(nightBadge) & Node.DOCUMENT_POSITION_FOLLOWING, `Day shift does not precede night shift on December ${day}`);
    for (const badge of [dayBadge, nightBadge]) {
      assert(parseFloat(getComputedStyle(badge).fontSize) >= 14, 'Shift label font is too small');
      assert(getComputedStyle(badge.parentElement).justifyContent === 'center', 'Shift label is not centered');
      const { width, height } = badge.getBoundingClientRect();
      if (!badgeSize) badgeSize = { width, height };
      assert(Math.abs(width - badgeSize.width) < 1 && Math.abs(height - badgeSize.height) < 1, 'Shift labels have inconsistent dimensions');
    }
  }
  const selector = document.querySelector('#shift-system-select');
  const helper = document.querySelector('#shift-system-default-helper');
  const helperBox = helper.getBoundingClientRect();
  const selectorBox = selector.getBoundingClientRect();
  assert(helper.textContent === 'This shift will open by default for your account.', 'Default shift message is missing');
  assert(helperBox.left >= selectorBox.right && helperBox.top < selectorBox.bottom && helperBox.bottom > selectorBox.top, 'Default shift message is not inline with the selector');
  selector.value = '__operational__';
  selector.dispatchEvent(new Event('change', { bubbles: true }));
  await wait(250);
  assert(selector.value === '__operational__', 'Switching to operational shifts reverted to the saved default');
  root.unmount();
}
run().then(() => { document.body.dataset.result = 'pass'; }).catch(error => {
  document.body.dataset.result = 'fail';
  document.body.dataset.error = error.stack || String(error);
});
