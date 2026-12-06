// The template product's brand. The logos are in public/, served under
// /product/ (bin/use-product copies public/ to the platform's app/public/product/).
export const brand = {
    name: 'Product Template',
    title: 'Product Template',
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
