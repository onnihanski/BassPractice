// Which view a page address shows. Pure, no DOM.
//   #today (or nothing), #library, #progress, #takes
//   #l1/<exercise id>   one exercise in the player
export const VIEWS = ['today', 'library', 'progress', 'takes'];
export const LESSON_LINK = 'l1';

export function viewFor(hash) {
  const parts = String(hash ?? '').replace(/^#/, '').split('/');
  if (parts[0] === LESSON_LINK && /^[a-z0-9-]+$/.test(parts[1] ?? '')) return { view: 'lesson', id: parts[1] };
  return { view: VIEWS.includes(parts[0]) ? parts[0] : 'today' };
}

export const lessonHash = (id) => `#${LESSON_LINK}/${id}`;
