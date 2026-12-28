// The sample webinar's picture (exampleWebinar.js): a simple 16:9 drawing,
// kept as text so it needs no image file. Not part of the product.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" font-family="Inter, Arial, sans-serif">
<rect width="1280" height="720" fill="#35521f"/>
<circle cx="1010" cy="330" r="420" fill="#4a6a2a"/>
<circle cx="1010" cy="330" r="290" fill="#5d8037"/>
<g transform="translate(800 190)">
<rect width="400" height="270" rx="20" fill="#fffdf6"/>
<rect x="-40" y="282" width="480" height="24" rx="12" fill="#e8dfc4"/>
<rect x="34" y="38" width="190" height="20" rx="10" fill="#4a6a2a"/>
<rect x="34" y="78" width="330" height="14" rx="7" fill="#dcd6c0"/>
<rect x="34" y="106" width="300" height="14" rx="7" fill="#dcd6c0"/>
<rect x="34" y="134" width="240" height="14" rx="7" fill="#dcd6c0"/>
<rect x="34" y="186" width="150" height="46" rx="23" fill="#f2c265"/>
<path d="M330 160l14 34 34 14-34 14-14 34-14-34-34-14 34-14z" fill="#f2c265"/>
</g>
<text x="80" y="260" font-size="40" font-weight="600" fill="#f2c265">The AI at Work Workshop</text>
<text x="76" y="355" font-size="88" font-weight="800" fill="#ffffff">Save 5</text>
<text x="76" y="450" font-size="88" font-weight="800" fill="#ffffff">hours a week</text>
<text x="80" y="535" font-size="34" font-weight="500" fill="#e6ecd8">with Meera Joshi</text>
</svg>`;

export const exampleHeroPicture = {
  src: `data:image/svg+xml,${encodeURIComponent(svg)}`,
  name: 'sample-picture.svg',
};
