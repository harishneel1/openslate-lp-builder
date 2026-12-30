// What's said beside a name in a meeting: '(Host, me)', '(Host)', '(me)' or ''
export const roleOf = ({ host, me }) => (host && me ? '(Host, me)' : host ? '(Host)' : me ? '(me)' : '');
