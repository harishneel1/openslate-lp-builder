import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import LinkedText from '../components/LinkedText';
import { Photo } from './ChatParts';
import './Mentions.css';

// ------------------------------------------------------------
// @mentions in a box someone types in (the Feed's post box, Edit, and a
// comment's Composer), and in the text once it's posted.
//
//   Thanks @Me|                 ← typing @ and a name
//   ┌──────────────────┐
//   │ (MJ) Meera Joshi │        ← who it could be; ↑ ↓, Enter or Tab,
//   │ (MI) Meera Iyer  │          or a click picks one. Escape closes it
//   └──────────────────┘
//   Thanks @Meera Joshi |       ← picked: their whole name, then a space
//
// The people come from the box (who can see the post). What's saved is
// the text and who was picked, while their @name is still in it.
//
// useMentions({ box, text, setText, people, brand, tags, picked }) →
//   { change, keyDown, pop, tags, picked, add, reset }: change(e) in place
//   of the box's onChange; keyDown(e) first in its onKeyDown, true when it
//   used the key; pop: the list, to put right after the box (inside
//   something position: relative); picked: who to save with the text;
//   add(person): names them, as a pick does (Reply); reset() after
//   sending. people: a function, asked when @ is typed (none: no
//   @mentions); picked: who's named already (Edit).
// tags: true shows each picked @name in the box as it will be posted
//   (orange, semi-bold, on a soft tint), and Backspace right after one
//   takes the whole name off. Put the returned tags right before the box,
//   in the same position: relative parent, and give the box
//   className="mn-input". An @name half typed stays plain until it's picked.
// MentionText({ text, mentions, bare }): the text, with each @name in
//   orange and semi-bold, and its links clickable (bare: google.com too)
// ------------------------------------------------------------

const SHOWN = 6;
// "@", then up to two words of a name, right before the caret
const TYPING = /(?:^|\s)@([\p{L}\p{N}.'’-]*(?: [\p{L}\p{N}.'’-]*)?)$/u;

export function useMentions({ box, text, setText, people, brand, tags = false, picked: already = [] }) {
  const [typing, setTyping] = useState(null); // { at, words } while choosing
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState(already);
  const [everyone, setEveryone] = useState([]);
  const caretTo = useRef(null); // after a pick: right after the name

  useLayoutEffect(() => {
    const el = box.current;
    if (caretTo.current === null || !el) return;
    el.focus();
    el.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  }, [text, box]);

  const found = useMemo(() => {
    if (!typing) return [];
    const words = typing.words.toLowerCase();
    return everyone
      .filter((p) => {
        const name = p.name.toLowerCase();
        return name.startsWith(words) || name.split(/\s+/).some((w) => w.startsWith(words));
      })
      .slice(0, SHOWN);
  }, [typing, everyone]);
  const open = Boolean(people) && typing !== null && found.length > 0;

  const look = (value, caret) => {
    if (!people) return;
    const m = value.slice(0, caret).match(TYPING);
    if (!m) {
      setTyping(null);
      return;
    }
    if (!typing) setEveryone(people());
    setTyping({ at: caret - m[1].length - 1, words: m[1] });
    setActive(0);
  };

  const pick = (person) => {
    const el = box.current;
    const caret = el?.selectionStart ?? text.length;
    const name = `@${person.name} `;
    const next = text.slice(0, typing.at) + name + text.slice(caret);
    setText(next);
    setPicked((list) => [...list.filter((p) => p.id !== person.id || p.kind !== person.kind), person]);
    setTyping(null);
    caretTo.current = typing.at + name.length;
  };

  const change = (e) => {
    setText(e.target.value);
    look(e.target.value, e.target.selectionStart);
  };

  // Backspace right after a picked @name: the whole name goes
  const untag = (e) => {
    const el = e.currentTarget;
    const at = el.selectionStart;
    if (at !== el.selectionEnd) return false;
    const hit = picked.find((p) => text.slice(0, at).endsWith(`@${p.name}`));
    if (!hit) return false;
    e.preventDefault();
    const from = at - hit.name.length - 1;
    setText(text.slice(0, from) + text.slice(at));
    caretTo.current = from;
    return true;
  };

  const keyDown = (e) => {
    if (tags && e.key === 'Backspace' && !e.metaKey && !e.ctrlKey && !e.altKey && untag(e)) {
      setTyping(null);
      return true;
    }
    if (!open) return false;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const d = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i + d + found.length) % found.length);
      return true;
    }
    if ((e.key === 'Enter' && !e.metaKey && !e.ctrlKey) || e.key === 'Tab') {
      e.preventDefault();
      pick(found[active] ?? found[0]);
      return true;
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setTyping(null);
      return true;
    }
    return false;
  };

  const pop = open ? (
    <ul className="mn-pop" role="listbox" aria-label="People">
      {found.map((p, i) => (
        <li key={`${p.kind}:${p.id}`} role="option" aria-selected={i === active}>
          <button
            type="button"
            className="mn-pop__row"
            tabIndex={-1}
            onPointerDown={(e) => e.preventDefault()} // keeps the box focused
            onMouseEnter={() => setActive(i)}
            onClick={() => pick(p)}
          >
            <Photo by={p} brand={brand} size={24} />
            <span className="mn-pop__name">{p.name}</span>
          </button>
        </li>
      ))}
    </ul>
  ) : null;

  const reset = () => {
    setPicked([]);
    setTyping(null);
  };

  const add = (person) => setPicked((list) => [...list.filter((p) => p.id !== person.id || p.kind !== person.kind), person]);

  const mirror = tags ? <TagMirror box={box} text={text} mentions={picked} /> : null;

  return { change, keyDown, pop, tags: mirror, picked, add, reset };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function MentionText({ text, mentions, bare = false, me = null }) {
  const named = [...new Set((mentions ?? []).map((m) => m.name))].sort((a, b) => b.length - a.length);
  // me (the chat's reader, optional): an @ of them is marked, to stand out
  const mineNames = new Set((mentions ?? []).filter((m) => me && m.kind === me.kind && m.id === me.id).map((m) => m.name));
  if (named.length === 0) return <LinkedText text={text} bare={bare} />;
  const parts = String(text).split(new RegExp(`(@(?:${named.map(escape).join('|')}))`, 'g'));
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className={`mn-name ${mineNames.has(part.slice(1)) ? 'mn-name--me' : ''}`}>
        {part}
      </span>
    ) : (
      <LinkedText key={i} text={part} bare={bare} />
    ),
  );
}

// The box's text drawn again over it, word for word, with the picked
// @names as tags. The box's own text is see-through (mn-input), so its
// caret and selection stay; this copies the box's size, spacing and
// scroll, and lets clicks through. The tags take no extra room, so the
// caret stays where the letters are.
const COPIED = [
  'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
  'textTransform', 'textIndent', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
];

function TagMirror({ box, text, mentions }) {
  const self = useRef(null);
  useLayoutEffect(() => {
    const el = box.current;
    const me = self.current;
    if (!el || !me) return undefined;
    const fit = () => {
      const style = getComputedStyle(el);
      for (const key of COPIED) me.style[key] = style[key];
      me.style.top = `${el.offsetTop}px`;
      me.style.left = `${el.offsetLeft}px`;
      me.style.width = `${el.clientWidth + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth)}px`;
      me.style.height = `${el.offsetHeight}px`;
      me.scrollTop = el.scrollTop;
    };
    fit();
    const scrolled = () => (me.scrollTop = el.scrollTop);
    el.addEventListener('scroll', scrolled);
    const sized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    sized?.observe(el);
    return () => {
      el.removeEventListener('scroll', scrolled);
      sized?.disconnect();
    };
  }, [box, text]);

  const named = [...new Set(mentions.map((m) => m.name))].filter((n) => text.includes(`@${n}`)).sort((a, b) => b.length - a.length);
  const parts = named.length ? String(text).split(new RegExp(`(@(?:${named.map(escape).join('|')}))`, 'g')) : [text];
  return (
    <div ref={self} className="mn-mirror" aria-hidden="true">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="mn-tag">
            {part}
          </span>
        ) : (
          part
        ),
      )}
      {/* a last empty line still takes its height */}
      {'\u200b'}
    </div>
  );
}
