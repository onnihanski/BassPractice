// Which view a page address shows. Pure, no DOM.
// #today (or nothing), #library, #progress, #takes. Later steps add lesson links.
export const VIEWS = ['today', 'library', 'progress', 'takes'];

export function viewFor(hash) {
  const name = String(hash ?? '').replace(/^#/, '').split('/')[0];
  return { view: VIEWS.includes(name) ? name : 'today' };
}
