import svelte from 'rollup-plugin-svelte';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import typescript from '@rollup/plugin-typescript';

import { terser } from 'rollup-plugin-terser';
import replace from '@rollup/plugin-replace';
import sveltePreprocess from 'svelte-preprocess';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';
import fs from 'fs';
import path from 'path';

const production = process.env.NODE_ENV === 'production';

function globalCss() {
  return {
    name: 'global-css',
    async buildEnd() {
      const input = fs.readFileSync(path.resolve('src/global.css'), 'utf-8');
      const plugins = [
        tailwindcss(path.resolve('tailwind.config.js')),
        autoprefixer,
        ...(production ? [cssnano({ preset: 'default' })] : []),
      ];
      const result = await postcss(plugins).process(input, {
        from: path.resolve('src/global.css'),
        to: path.resolve('public/build/global.css'),
      });
      if (!fs.existsSync(path.resolve('public/build'))) {
        fs.mkdirSync(path.resolve('public/build'), { recursive: true });
      }
      // Prepend flatpickr CSS
      const flatpickrCss = fs.readFileSync(
        path.resolve('node_modules/flatpickr/dist/flatpickr.min.css'),
        'utf-8'
      );
      fs.writeFileSync(path.resolve('public/build/global.css'), flatpickrCss + '\n' + result.css);
    },
  };
}

export default {
  input: 'src/main.ts',
  output: {
    sourcemap: !production,
    format: 'iife',
    name: 'app',
    file: 'public/build/bundle.js',
  },
  plugins: [
    replace({
      'process.env.NODE_ENV': JSON.stringify(production ? 'production' : 'development'),
      preventAssignment: true,
    }),
    svelte({
      preprocess: sveltePreprocess({
        postcss: {
          plugins: [
            tailwindcss(path.resolve('tailwind.config.js')),
            autoprefixer,
          ],
        },
        typescript: true,
      }),
      dev: !production,
      css: (css) => css.write('bundle.css'),
    }),
    globalCss(),
    resolve({
      browser: true,
      dedupe: ['svelte'],
    }),
    commonjs(),
    typescript({ sourceMap: !production }),
    production && terser(),
  ].filter(Boolean),
  watch: {
    clearScreen: false,
  },
};
