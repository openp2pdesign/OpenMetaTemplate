// The template product's brand. The logos are in public/, served under
// /product/ (bin/use-product copies public/ to the platform's app/public/product/).
export const brand = {
    name: 'OpenMetaTemplate',
    // An EXAMPLE mark: replace it with your product's own, or delete the line
    // (no mark: the name alone). A mark is one symbol repeated three times,
    // attached to the name with no space, like OpenMetaDesign's "÷÷÷": here
    // "---" (the hyphen-minus three times), so the page title reads "---OpenMetaTemplate".
    // It is shown exactly as written. Plain text, at most 8 characters.
    mark: '---',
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
