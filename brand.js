// The template product's brand. The logos are in public/, served under
// /product/ (bin/use-product copies public/ to the platform's app/public/product/).
export const brand = {
    name: 'OpenMetaTemplate',
    // An EXAMPLE mark: replace it with your product's own, or delete the line
    // (no mark: the name alone). It is shown before the name and the title, as
    // written (the page title reads "◆ OpenMetaTemplate"): the space at its
    // end is the gap before the name. Plain text, at most 8 characters.
    mark: '◆ ',
    title: 'OpenMetaTemplate',
    description: 'A minimal product for OpenMetaPlatform: projects with notes.',
    logo: {
        small: '/product/logo-small.svg',
        large: '/product/logo-large.svg'
    },
    headTags: [
        '<link rel="icon" type="image/svg+xml" href="/product/logo-small.svg">',
        '<meta name="theme-color" content="#2b6cb0">'
    ]
};
