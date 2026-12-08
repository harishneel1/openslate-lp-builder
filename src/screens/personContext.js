import { createContext, useContext } from 'react';
import { isMe } from '../data/directChats';

// ------------------------------------------------------------
// What lets a person's photo or name open their card (PersonCard.jsx).
// CommunityMessages.jsx provides it: { me, student, open(person, element) }.
//
// usePerson(person) → the props that make a photo or name open the card,
// or null when it's them, or there's no card here
// ------------------------------------------------------------
export const PersonContext = createContext(null);

export function usePerson(person) {
  const ctx = useContext(PersonContext);
  if (!ctx || !person || person.kind === 'team' || isMe(person, ctx.me, ctx.student)) return null;
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `${person.name}: open their card`,
    onClick: (e) => {
      e.stopPropagation();
      ctx.open(person, e.currentTarget);
    },
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      ctx.open(person, e.currentTarget);
    },
  };
}
