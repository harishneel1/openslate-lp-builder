// ------------------------------------------------------------
// Posts people write in the academy's Feed. The Feed doesn't take posts
// yet; this is the shape it will save, so a customer's page
// (CustomerPage.jsx) can show what they've posted. For now only sample
// posts are here, added with sample customers (customers.js).
//
//   { id: 'post_…',
//     author: { name, email, phone },  matched to a customer by email,
//                                      else the last 10 digits of phone
//     text,                            as they wrote it
//     photo: image URL | null,         the first picture, if any
//     at (ms),                         when they posted it
//     likes, comments,                 counts
//     href: '/web/community/posts/<id>' | null  the post in the Feed
//                                      (null until the Feed has pages)
//     sample: true | undefined }
//
// postsBy({ email, phone }) → their posts, newest first
// addSamplePosts(people) → a few posts for some of people ({ name, email,
//   phone }); true if saved
// clearSamplePosts() → removes them
// onPostsChange(fn) → runs fn when posts change (here or in another tab);
//   returns the function that stops it
// ------------------------------------------------------------

const KEY = 'pagebuilder:feed-posts';
const CHANGED = 'feed-posts-changed';

const lower = (v) => String(v ?? '').trim().toLowerCase();
const last10 = (v) => String(v ?? '').replace(/\D/g, '').slice(-10);

function load() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((p) => p && typeof p.id === 'string') : [];
  } catch {
    return [];
  }
}

function saveAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return false;
  }
  window.dispatchEvent(new Event(CHANGED));
  return true;
}

export function postsBy({ email, phone }) {
  const e = lower(email);
  const p = last10(phone);
  return load()
    .filter((post) => {
      if (e && lower(post.author?.email) === e) return true;
      return p.length === 10 && last10(post.author?.phone) === p;
    })
    .sort((a, b) => b.at - a.at);
}

// ---------- Samples ----------

const SAMPLE_TEXTS = [
  ['Finished the first module today. The part on room placement finally made sense after the live session. Thank you!', null, 24, 5],
  ['Sharing my floor plan before and after the changes we discussed. The north-east corner feels so much lighter now.', null, 41, 12],
  ['Quick question for everyone: does the kitchen rule still apply in an open-plan flat?', null, 8, 9],
  ['Two weeks in and I’ve rearranged my study. Sleeping better already, which I didn’t expect.', null, 17, 3],
  ['Grateful for this group. Reading everyone’s stories has kept me going.', null, 33, 6],
];

// Priya posts most, then a couple of others
const WHO_POSTS = [
  [0, [0, 1, 2, 3, 4]],
  [2, [3]],
  [4, [2, 4]],
];

export function addSamplePosts(people, now = Date.now()) {
  const made = [];
  WHO_POSTS.forEach(([who, texts]) => {
    const person = people[who];
    if (!person) return;
    texts.forEach((t, k) => {
      const [text, photo, likes, comments] = SAMPLE_TEXTS[t];
      made.push({
        id: `post_${now.toString(36)}${who}${k}`,
        author: { name: person.name, email: person.email, phone: person.phone },
        text,
        photo,
        at: now - (k * 3 + who + 1) * 20 * 3_600_000,
        likes,
        comments,
        href: null,
        sample: true,
      });
    });
  });
  return saveAll([...load().filter((p) => !p.sample), ...made]);
}

export const clearSamplePosts = () => saveAll(load().filter((p) => !p.sample));

export function onPostsChange(fn) {
  const fromOtherTab = (e) => {
    if (e.key === KEY || e.key === null) fn();
  };
  window.addEventListener(CHANGED, fn);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGED, fn);
    window.removeEventListener('storage', fromOtherTab);
  };
}
