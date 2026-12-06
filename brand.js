// The template product's brand. The logo and favicon are inline SVG (data
// URIs): a product has no public/ folder of its own.
const svg = function(markup) {
    return 'data:image/svg+xml,' + encodeURIComponent(markup);
};
const logoSmall = svg('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="#2b6cb0"/><text x="20" y="27" font-family="sans-serif" font-size="18" font-weight="700" fill="#fff" text-anchor="middle">PT</text></svg>');
const logoLarge = svg('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="40" viewBox="0 0 200 40"><rect width="40" height="40" rx="8" fill="#2b6cb0"/><text x="20" y="27" font-family="sans-serif" font-size="18" font-weight="700" fill="#fff" text-anchor="middle">PT</text><text x="50" y="27" font-family="sans-serif" font-size="18" fill="#2b6cb0">Product Template</text></svg>');

export const brand = {
    name: 'Product Template',
    title: 'Product Template',
    description: 'A minimal product for OpenMetaPlatform: projects with notes.',
    logo: {
        small: logoSmall,
        large: logoLarge
    },
    headTags: [
        '<link rel="icon" type="image/svg+xml" href="' + logoSmall + '">',
        '<meta name="theme-color" content="#2b6cb0">'
    ]
};
