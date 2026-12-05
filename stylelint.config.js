// Stylelint >= 17 no longer ships stylistic rules and has no Less parser, so the
// .less files are parsed with postcss-less and only checked for real errors.
const path = require('path');

module.exports = {
  customSyntax: 'postcss-less',
  ignoreFiles: [path.resolve(__dirname, 'static', 'atomium.less')],
  rules: {
    'block-no-empty': true,
    'color-no-invalid-hex': true,
    'unit-no-unknown': [true, { ignoreUnits: ['x'] }] // Needed for -webkit-image-set 1x/2x units
  }
};
